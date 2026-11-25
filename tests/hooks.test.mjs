import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makePluginRoot, makeRepo, tmp, runScript, context, p95, scriptsDir, realPluginRoot } from './helpers.mjs';

const prompt = (text, extra = {}) => ({ hook_event_name: 'UserPromptSubmit', session_id: 's1', prompt: text, ...extra });

function setup(opts = {}) {
  return {
    pluginRoot: makePluginRoot(opts.plugin),
    dataDir: tmp('forge-data-'),
    project: makeRepo(opts.repo),
  };
}

// ---------- fail open ----------

for (const script of ['session-start.mjs', 'prompt-router.mjs']) {
  test(`${script}: broken JSON on stdin gives exit 0 and no stdout`, () => {
    const s = setup({ repo: { enrolled: true } });
    const r = runScript(script, { ...s, input: '{not json' });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
  });

  test(`${script}: not enrolled gives no output`, () => {
    const s = setup();
    const r = runScript(script, { ...s, input: prompt('legg til et skjema for kunden') });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
  });

  test(`${script}: not a git repo and not enrolled gives no output`, () => {
    const s = setup({ repo: { git: false } });
    const r = runScript(script, { ...s, input: prompt('legg til et skjema for kunden') });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
  });

  test(`${script}: FORGE_DISABLE=1 is a kill switch`, () => {
    const s = setup({ repo: { enrolled: true } });
    const r = runScript(script, { ...s, input: prompt('legg til et skjema'), env: { FORGE_DISABLE: '1' } });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
  });
}

test('a catalog path that is a directory is tolerated', () => {
  const s = setup({ repo: { enrolled: true } });
  // Katalogen er en mappe i stedet for en fil: lastingen skal tåles, ikke krasje.
  fs.rmSync(path.join(s.pluginRoot, 'catalog', 'controls.json'));
  fs.mkdirSync(path.join(s.pluginRoot, 'catalog', 'controls.json'));
  const r = runScript('prompt-router.mjs', { ...s, input: prompt('legg til et skjema for kunden') });
  assert.equal(r.status, 0);
  assert.match(context(r), /^\[forge\]/);
});

// ---------- session-start ----------

test('session-start: enrolled without profile in a repo with code asks for baseline', () => {
  const s = setup({ repo: { enrolled: true, files: { 'package.json': '{}' } } });
  const r = runScript('session-start.mjs', { ...s, input: { source: 'startup' } });
  assert.equal(r.status, 0);
  const c = context(r);
  assert.match(c, /meldt inn \(2026-11-18\)/);
  assert.match(c, /Profil: finnes ikke/);
  assert.match(c, /Kjør baseline før du endrer noe\. Bruk skill `forge:compliance-guard` i modus baseline\./);
});

test('session-start: enrolled without profile in an empty repo starts in Plan', () => {
  const s = setup({ repo: { enrolled: true, files: { 'README.md': '# hei' } } });
  const c = context(runScript('session-start.mjs', { ...s, input: {} }));
  assert.match(c, /Start i fase Plan, så init i fase Krav\./);
  assert.doesNotMatch(c, /baseline/);
});

test('session-start: with profile shows frameworks and no baseline nag', () => {
  const s = setup({
    repo: { enrolled: true, files: { 'src/a.ts': '' }, profile: { frameworks: { gdpr: true, hipaa: false } } },
  });
  const c = context(runScript('session-start.mjs', { ...s, input: {} }));
  assert.match(c, /Rammeverk: gdpr\./);
  assert.match(c, /Profil: finnes/);
  assert.doesNotMatch(c, /baseline/);
});

test('session-start: input cwd is used when CLAUDE_PROJECT_DIR is missing', () => {
  const project = makeRepo({ enrolled: true });
  const s = { pluginRoot: makePluginRoot(), dataDir: tmp() };
  const r = runScript('session-start.mjs', { ...s, input: { cwd: project }, env: { CLAUDE_PROJECT_DIR: '' } });
  assert.match(context(r), /meldt inn/);
});

// ---------- prompt-router ----------

test('prompt-router: enrolled repo gets [forge] text in the spec style', () => {
  const s = setup({ repo: { enrolled: true, frameworks: ['gdpr', 'iso27001'], profile: { datastore: { rls: { required: true } } } } });
  const r = runScript('prompt-router.mjs', { ...s, input: prompt('legg til et skjema der kunden kan endre telefonnummeret sitt') });
  assert.equal(r.status, 0);
  const c = context(r);
  assert.match(c, /^\[forge\] Treff: ui, feature, personal-data\./);
  assert.match(c, /1\. Spec først: ingen kode før eieren har godkjent omfanget\. Avklar med skill `forge:grill`/);
  assert.match(c, /2\. Krav: last skill `forge:compliance-guard` i modus gate FØR/);
  assert.match(c, /Aktive kontroller: DP-01, DP-02, GEN-01\./);
  assert.match(c, /3\. UI \(regel 20\): skill `forge:ui` FØR du skriver UI-kode, og `forge:site` for utseendet/);
  assert.match(c, /Les DESIGN\.md og PRODUCT\.md/);
  assert.match(c, /4\. Modell: følg `forge:model-router`/);
  assert.ok(c.length <= 1500);
});

test('prompt-router: framework and profile conditions shape the control list', () => {
  const withRls = setup({ repo: { enrolled: true, frameworks: ['gdpr'], profile: { datastore: { rls: { required: true } } } } });
  assert.match(context(runScript('prompt-router.mjs', { ...withRls, input: prompt('ny tabell') })), /AC-03/);
  const noRls = setup({ repo: { enrolled: true, frameworks: ['gdpr'], profile: { datastore: { rls: { required: false } } } } });
  assert.doesNotMatch(context(runScript('prompt-router.mjs', { ...noRls, input: prompt('ny tabell') })), /AC-03/);
  const hipaa = setup({ repo: { enrolled: true, frameworks: ['hipaa'] } });
  assert.match(context(runScript('prompt-router.mjs', { ...hipaa, input: prompt('vis pasienten') })), /HP-01/);
});

test('prompt-router: short reply without hits gives only the model line', () => {
  const s = setup({ repo: { enrolled: true } });
  const c = context(runScript('prompt-router.mjs', { ...s, input: prompt('ja') }));
  assert.match(c, /^\[forge\]/);
  assert.match(c, /Modell: følg `forge:model-router`/);
  assert.doesNotMatch(c, /compliance-guard|forge:ui|Spec først/);
});

test('prompt-router: slash commands are skipped', () => {
  const s = setup({ repo: { enrolled: true } });
  const r = runScript('prompt-router.mjs', { ...s, input: prompt('/forge:enroll') });
  assert.equal(r.stdout, '');
});

test('prompt-router: output stays under 1500 characters with a huge catalog', () => {
  const controls = Array.from({ length: 80 }, (_, i) => ({ id: `ZZ-${String(i).padStart(3, '0')}`, triggers: ['always'] }));
  const s = setup({ plugin: { catalog: { controls } }, repo: { enrolled: true } });
  const c = context(runScript('prompt-router.mjs', { ...s, input: prompt('legg til et skjema for kunden med innlogging') }));
  assert.ok(c.length <= 1500, `length ${c.length}`);
});

test('prompt-router: missing or invalid catalog still routes, with no control ids', () => {
  for (const catalog of [null, '{broken']) {
    const s = setup({ plugin: { catalog }, repo: { enrolled: true, frameworks: ['gdpr'] } });
    const r = runScript('prompt-router.mjs', { ...s, input: prompt('legg til et skjema for kunden') });
    assert.equal(r.status, 0);
    const c = context(r);
    assert.match(c, /compliance-guard/);
    assert.doesNotMatch(c, /Aktive kontroller/);
  }
});

test('prompt-router: the plugin name comes from plugin.json', () => {
  const s = setup({ plugin: { name: 'acme' }, repo: { enrolled: true } });
  const c = context(runScript('prompt-router.mjs', { ...s, input: prompt('legg til et skjema') }));
  assert.match(c, /^\[acme\]/);
  assert.match(c, /acme:compliance-guard/);
  assert.doesNotMatch(c, /forge:/);
});

test('prompt-router: new project suggests enroll once per session', () => {
  const s = setup();
  const first = runScript('prompt-router.mjs', { ...s, input: prompt('jeg vil starte et nytt prosjekt') });
  assert.match(context(first), /\/forge:start/);
  const second = runScript('prompt-router.mjs', { ...s, input: prompt('new project for bookings') });
  assert.equal(second.stdout, '');
  const otherSession = runScript('prompt-router.mjs', { ...s, input: prompt('new project', { session_id: 's2' }) });
  assert.match(context(otherSession), /\/forge:onboard/);
});

test('prompt-router: ordinary prompts in a non-enrolled repo stay silent', () => {
  const s = setup();
  assert.equal(runScript('prompt-router.mjs', { ...s, input: prompt('hvorfor feiler testen') }).stdout, '');
});

test('prompt-router: new project suggestion works when the state dir is missing', () => {
  const s = setup();
  s.dataDir = path.join(tmp(), 'does', 'not', 'exist');
  assert.match(context(runScript('prompt-router.mjs', { ...s, input: prompt('start et prosjekt') })), /onboard/);
});

// ---------- catalog-query ----------

test('catalog-query prints matching controls as JSON', () => {
  const s = setup();
  const r = runScript('catalog-query.mjs', { ...s, args: ['--tags', 'personal-data', '--frameworks', 'gdpr,iso27001'] });
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout).map((c) => c.id), ['DP-01', 'DP-02', 'GEN-01']);
});

test('catalog-query with a missing catalog prints []', () => {
  const s = setup({ plugin: { catalog: null } });
  const r = runScript('catalog-query.mjs', { ...s, args: ['--tags', 'ui'] });
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout), []);
});

// ---------- enroll ----------

test('enroll creates forge.json at the git root and is idempotent', () => {
  const s = setup();
  const sub = path.join(s.project, 'sub');
  fs.mkdirSync(sub);
  const r1 = runScript('enroll.mjs', { ...s, project: sub });
  assert.equal(r1.status, 0);
  const file = fs.realpathSync(s.project) === s.project ? path.join(s.project, 'forge.json') : null;
  const found = fs.existsSync(path.join(s.project, 'forge.json'));
  assert.ok(found || file, 'forge.json at git root');
  const data = JSON.parse(fs.readFileSync(path.join(s.project, 'forge.json'), 'utf8'));
  assert.match(data.enrolled, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(data.forgeVersion, '9.9.9');
  assert.deepEqual(data.frameworks, []);
  assert.ok(!fs.existsSync(path.join(sub, 'forge.json')));

  const before = fs.readFileSync(path.join(s.project, 'forge.json'), 'utf8');
  const r2 = runScript('enroll.mjs', { ...s });
  assert.equal(r2.status, 0);
  assert.match(r2.stdout, /allerede meldt inn/);
  assert.equal(fs.readFileSync(path.join(s.project, 'forge.json'), 'utf8'), before);
});

test('enroll refuses outside a git repo and writes nothing', () => {
  const s = setup({ repo: { git: false } });
  const r = runScript('enroll.mjs', { ...s, env: { GIT_CEILING_DIRECTORIES: path.dirname(s.project) } });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /ikke et git-repo/);
  assert.ok(!fs.existsSync(path.join(s.project, 'forge.json')));
});

test('after enroll, the hooks become active', () => {
  const s = setup();
  assert.equal(runScript('session-start.mjs', { ...s, input: {} }).stdout, '');
  runScript('enroll.mjs', { ...s });
  assert.match(context(runScript('session-start.mjs', { ...s, input: {} })), /meldt inn/);
});

// ---------- timing ----------

test('p95 wall time under 300 ms over 20 runs of each hook', () => {
  const s = setup({ repo: { enrolled: true, frameworks: ['gdpr'], files: { 'package.json': '{}' } } });
  const cases = {
    'session-start.mjs': { ...s, input: { source: 'startup' } },
    'prompt-router.mjs': { ...s, input: prompt('legg til et skjema der kunden kan endre telefonnummeret sitt') },
    // Runs on every Bash call of every agent, so it must be fast too.
    'reviewer-guard.mjs': { ...s, input: { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'git diff main...HEAD && npm test' }, agent_type: 'forge:reviewer' } },
  };
  const report = [];
  for (const [script, opts] of Object.entries(cases)) {
    runScript(script, opts); // oppvarming
    const times = Array.from({ length: 20 }, () => runScript(script, opts).ms);
    const v = p95(times);
    report.push(`${script}: p95 ${v.toFixed(0)} ms, median ${[...times].sort((a, b) => a - b)[10].toFixed(0)} ms, max ${Math.max(...times).toFixed(0)} ms`);
    assert.ok(v < 300, `${script} p95 ${v}`);
  }
  console.log(report.join('\n'));
});

// ---------- name ----------

test('no script hard-codes the plugin name (except reading plugin.json)', () => {
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.mjs')) files.push(p);
    }
  };
  walk(scriptsDir);
  assert.ok(files.length >= 6);
  // Tillatt: filnavnet forge.json (innmeldingsfilen), FORGE_*-miljøvariabelen og forgeVersion-feltet.
  const allowed = /forge\.json|FORGE_[A-Z_]+|forgeVersion/g;
  const offenders = [];
  for (const f of files) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (/forge/i.test(line.replace(allowed, ''))) offenders.push(`${path.relative(realPluginRoot, f)}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(offenders, []);
});

// ---------- reviewer guard ----------

const bash = (command, agentType) => ({
  hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command }, ...(agentType ? { agent_type: agentType } : {}),
});
const decision = (r) => (r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : null);

test('reviewer-guard: the reviewer may read and run the checks', () => {
  for (const cmd of ['git diff main...HEAD', 'git --no-pager log --oneline -5', 'git status --porcelain', 'git show HEAD:README.md',
    'npm test', 'npm run typecheck', 'npm run check', 'npm run check:size', 'npm run test:web', 'node --test "tests/**/*.test.mjs"',
    'git diff --stat && npm test', 'git log -p | grep -n secret | head -20', 'cat package.json', 'grep -rn "TODO" src', 'wc -l src/a.ts',
    'git log --format="%h %s" -n5 HEAD~3..HEAD', 'git diff --name-only origin/main...HEAD -- src', "grep -E 'a|b' src/a.ts", 'node --test tests/a.test.mjs',
    'git status --porcelain || git rev-parse HEAD', 'git status --porcelain=v2', 'git diff --word-diff --stat=200', 'git log -S foo --follow -- src/a.ts',
    'head -n 5 -- src/a.ts', 'git log --format="%h %an %s" HEAD~1', 'cat .env.example']) {
    const r = runScript('reviewer-guard.mjs', { input: bash(cmd, 'forge:reviewer'), pluginRoot: realPluginRoot });
    assert.equal(r.status, 0);
    assert.equal(decision(r), null, `should allow: ${cmd}`);
  }
});

test('reviewer-guard: the reviewer may not write, commit, push or run anything else', () => {
  for (const cmd of ['git commit -am x', 'git push', 'git checkout -- src/a.ts', 'git branch -D main', 'git -c core.pager=sh log',
    'git diff --output=x.patch', 'echo x > src/a.ts', 'cat a >> b', 'rm -rf src', 'sed -i s/a/b/ f', 'npm install left-pad',
    'npm run lint:update', 'npm run build', 'node -e "require(\'fs\').writeFileSync(\'x\',\'y\')"', 'npx prettier --write .',
    'git status; rm x', 'git status && curl https://example.com', 'git log $(touch x)', 'git log `touch x`', 'find . -delete',
    'find . -exec rm {} ;', 'FOO=1 npm test', 'npm test &', 'git status\nrm x', 'python3 -c "print(1)"', '',
    // Found by the independent review: read-only commands with options that write files or run programs.
    "git grep -O'rm' -l pattern", 'git grep --open-files-in-pager=node -l x', 'git -C ../hidden-repo log', 'git diff --textconv',
    'rg --pre rm x .', 'sort -o src/a.ts /dev/null', 'uniq a.txt src/a.ts', 'node --test --import=data:text/javascript,1',
    'node --test --test-reporter-destination=src/a.ts', 'npm test --node-options=--import=x', 'npm test --prefix=../other',
    'npm run lint -- --update', 'npm run check:size -- --update', 'npx tsc --noEmit --generateTrace out', 'find src -name "*.ts"',
    // Found by the second review: glued and shortened options, escapes, braces and ANSI-C quotes the shell expands.
    "git grep -lO'touch PWNED1 #' hello", "git grep -l --open='touch PWNED2 #' hello", "git grep -\\O'touch PWNED3 #' -l hello",
    "node --test \\--import='data:text/javascript,1' a.test.mjs", 'node --test {--import=x,a.test.js}', 'git log {-Ocalc,-p} x',
    "node --test $'\\x2d-import=x'", 'git diff \\--output=x', 'git diff --out\\put=x', 'git diff --ext\\-diff', 'git diff --outp=x',
    'node --test seed.mjs', 'npm run test:update', 'cat ~/.ssh/id_rsa', 'cat *', 'git log -p "$(touch x)"', 'git show --output=x',
    'git diff --ext-diff', 'wc --files0-from=x', 'grep -r x src > out.txt', "git log '--output=x'",
    // Found by the third review: non-test scripts through a tests/ folder, format codes that start gpg, secrets and paths outside.
    'node --test tests/../scripts/writer.mjs', "node --test 'tests/../scripts/*.mjs'", 'node --test /tmp/tests/x.mjs',
    'node --test node_modules/pkg/test/cli.js', 'node --test tests/fixtures/evil.mjs', "git log --format='%G? %(describe)'", 'git log --pretty=%GS',
    'cat .env', 'cat config/.env.local', 'grep -r KEY /c/Users', 'cat C:/Users/x/.ssh/id_rsa', 'git show HEAD:.env', 'cat certs/server.pem',
    'git log a=~/x', 'cat ../other/secret.txt']) {
    const r = runScript('reviewer-guard.mjs', { input: bash(cmd, 'forge:reviewer'), pluginRoot: realPluginRoot });
    assert.equal(r.status, 0);
    const d = decision(r);
    assert.equal(d && d.permissionDecision, 'deny', `should deny: ${JSON.stringify(cmd)}`);
    assert.match(d.permissionDecisionReason, /reviewer only reads/);
  }
});

test('reviewer-guard: other agents and the main session are never touched, and broken input passes', () => {
  // A bare `reviewer` is someone else's agent (a project's own), not this plugin's: left alone.
  for (const agent of [undefined, 'forge:builder', 'Explore', 'other-plugin:reviewer', 'reviewer']) {
    const r = runScript('reviewer-guard.mjs', { input: bash('git push --force', agent), pluginRoot: realPluginRoot });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '', `agent ${agent}`);
  }
  assert.equal(runScript('reviewer-guard.mjs', { input: '{not json', pluginRoot: realPluginRoot }).stdout, '');
  const off = runScript('reviewer-guard.mjs', { input: bash('git push', 'forge:reviewer'), pluginRoot: realPluginRoot, env: { FORGE_DISABLE: '1' } });
  assert.equal(off.stdout, '');
});
