import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { makePluginRoot, makeRepo, tmp, runScript, context, scriptsDir, realPluginRoot, repoRoot } from './helpers.mjs';

const { classifyWork, WORK_TAGS } = await import(pathToFileURL(path.join(scriptsDir, 'lib', 'classify.mjs')).href);
const health = await import(pathToFileURL(path.join(scriptsDir, 'health.mjs')).href);
const onboard = await import(pathToFileURL(path.join(scriptsDir, 'onboard.mjs')).href);
const { collectFacts } = await import(pathToFileURL(path.join(scriptsDir, 'lib', 'facts.mjs')).href);

const prompt = (text) => ({ hook_event_name: 'UserPromptSubmit', session_id: 's1', prompt: text });
const setup = (repo = { enrolled: true }) => ({ pluginRoot: makePluginRoot(), dataDir: tmp('forge-data-'), project: makeRepo(repo) });
const commitAll = (dir) => {
  spawnSync('git', ['add', '-A'], { cwd: dir });
};

// ---------- routing to the working loop ----------

const WORK_HITS = [
  ['hvilken database skal vi bruke til dette?', 'decision'],
  ['which framework should we use for the app', 'decision'],
  ['legg til betaling med Vipps', 'high-stakes'],
  ['we need to launch to real customers next week', 'high-stakes'],
  ['kassasystemet må følge reglene', 'high-stakes'],
  ['bestillingen virker ikke for kunden', 'bug'],
  ['the booking page is broken', 'bug'],
  ['kan du gjennomgå endringen før vi går videre', 'review'],
  ['is this safe to release?', 'review'],
  ['lag en pull request for dette', 'pr'],
  ['open a PR', 'pr'],
  ['merge disse fem', 'merge'],
  ['hva lærte vi av dette?', 'retro'],
  ['run a retro on the last five', 'retro'],
  ['vi har mye teknisk gjeld, rydd opp', 'health'],
  ['refactor the duplicated code', 'health'],
  ['jeg forstår ikke rapporten', 'learn'],
  ['explain what locality means', 'learn'],
];

test('every working-loop prompt hits its step', () => {
  const missed = WORK_HITS.filter(([p, tag]) => !classifyWork(p).includes(tag)).map(([p, tag]) => `${tag}: ${p}`);
  assert.deepEqual(missed, []);
});

test('plain prompts hit no working-loop step', () => {
  for (const p of ['ja', 'takk', 'ok, fortsett', 'yes please', 'legg til et skjema der kunden kan endre telefonnummeret sitt']) {
    assert.deepEqual(classifyWork(p), [], p);
  }
});

test('workflow.json defines exactly the known steps', () => {
  const wf = JSON.parse(fs.readFileSync(path.join(scriptsDir, 'lib', 'workflow.json'), 'utf8'));
  assert.deepEqual(Object.keys(wf).filter((k) => !k.startsWith('_')).sort(), [...WORK_TAGS].sort());
});

test('prompt-router sends each step to a skill that exists', () => {
  const skills = fs.readdirSync(path.join(realPluginRoot, 'skills'));
  for (const [text, tag] of WORK_HITS) {
    const s = setup();
    const c = context(runScript('prompt-router.mjs', { ...s, input: prompt(text) }));
    assert.match(c, new RegExp(`Treff: .*${tag}`), text);
    const named = [...c.matchAll(/`forge:([a-z-]+)`/g)].map((m) => m[1]);
    assert.ok(named.length >= 2, `${text}: names a skill besides the model router`);
    for (const n of named) assert.ok(skills.includes(n), `${text}: skill ${n} exists`);
    assert.ok(c.length <= 1500);
  }
});

test('prompt-router: a technology question tells the agent to decide, not to ask the owner', () => {
  const s = setup();
  const c = context(runScript('prompt-router.mjs', { ...s, input: prompt('hvilken database skal vi bruke?') }));
  assert.match(c, /du bestemmer selv/);
  assert.match(c, /Spør aldri eieren om teknologi/);
});

test('prompt-router: payments are flagged for expert review before the model line is lost', () => {
  const controls = Array.from({ length: 80 }, (_, i) => ({ id: `ZZ-${String(i).padStart(3, '0')}`, triggers: ['always'] }));
  const s = { pluginRoot: makePluginRoot({ catalog: { controls } }), dataDir: tmp(), project: makeRepo({ enrolled: true }) };
  const c = context(runScript('prompt-router.mjs', { ...s, input: prompt('legg til betaling med kort for kunden og lag en pull request') }));
  assert.match(c, /Needs expert review/);
  assert.match(c, /forge:pr/);
  assert.ok(c.length <= 1500);
});

test('session-start: names the missing foundations, then confirms them when present', () => {
  const bare = setup({ enrolled: true, files: { 'src/a.ts': '' } });
  const c1 = context(runScript('session-start.mjs', { ...bare, input: {} }));
  assert.match(c1, /Grunnmur mangler: ordliste, beslutningsnotater, standarder\. Foreslå \/forge:onboard/);
  assert.match(c1, /Arbeidsløkka: grill, spec, build, review, pr, merge, retro/);
  const full = setup({
    enrolled: true,
    files: { 'GLOSSARY.md': '# g', 'docs/decisions/0001-database.md': '# d', 'docs/decisions/0000-template.md': '# t', 'docs/engineering/standards.md': '# s' },
  });
  const c2 = context(runScript('session-start.mjs', { ...full, input: {} }));
  assert.match(c2, /Grunnmur: ordliste, 1 beslutningsnotat\(er\) og standarder finnes/);
});

// ---------- onboard ----------

test('onboard check changes nothing and lists what is missing', () => {
  const dir = makeRepo({ files: { 'package.json': '{"scripts":{"test":"node --test"}}', 'src/a.ts': 'export const a = 1;\n' } });
  commitAll(dir);
  const before = fs.readdirSync(dir).sort();
  const r = onboard.run(['check', dir]);
  assert.equal(r.code, 0);
  assert.match(r.text, /Nothing is changed/);
  for (const f of ['forge.json', 'GLOSSARY.md', 'docs/decisions/README.md', 'docs/engineering/standards.md', '.github/pull_request_template.md', '.github/dependabot.yml']) {
    assert.match(r.text, new RegExp(`\\[fix\\] ${f.replace(/[.]/g, '\\.')} is missing`), f);
  }
  assert.deepEqual(fs.readdirSync(dir).sort(), before);
});

test('onboard apply creates the foundations, never overwrites, and is idempotent', () => {
  const dir = makeRepo({ files: { 'package.json': '{}', 'web/package.json': '{}', 'src/a.ts': '', 'GLOSSARY.md': 'MINE\n', '.github/workflows/ci.yml': 'on: push\n' } });
  commitAll(dir);
  const r1 = onboard.run(['apply', dir]);
  assert.equal(r1.code, 0);
  assert.equal(fs.readFileSync(path.join(dir, 'GLOSSARY.md'), 'utf8'), 'MINE\n');
  const enrolled = JSON.parse(fs.readFileSync(path.join(dir, 'forge.json'), 'utf8'));
  assert.match(enrolled.enrolled, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(fs.readFileSync(path.join(dir, 'docs/decisions/0000-template.md'), 'utf8'), /In plain words/);
  assert.match(fs.readFileSync(path.join(dir, 'docs/engineering/standards.md'), 'utf8'), /Rules this project has learned/);
  assert.match(fs.readFileSync(path.join(dir, '.github/pull_request_template.md'), 'utf8'), /Merge risk/);
  const dep = fs.readFileSync(path.join(dir, '.github/dependabot.yml'), 'utf8');
  assert.match(dep, /^version: 2$/m);
  assert.match(dep, /package-ecosystem: "npm"\n\s+directory: "\/"/);
  assert.match(dep, /package-ecosystem: "npm"\n\s+directory: "\/web"/);
  assert.match(dep, /package-ecosystem: "github-actions"/);
  assert.match(r1.text, /Project type: existing/);
  assert.match(r1.text, /Nothing was committed/);

  const snapshot = (d) => spawnSync('git', ['status', '--porcelain', '-uall'], { cwd: d, encoding: 'utf8' }).stdout;
  const before = snapshot(dir);
  fs.writeFileSync(path.join(dir, 'docs/engineering/standards.md'), 'EDITED\n');
  const r2 = onboard.run(['apply', dir]);
  assert.match(r2.text, /All onboarding files are already here/);
  assert.equal(fs.readFileSync(path.join(dir, 'docs/engineering/standards.md'), 'utf8'), 'EDITED\n');
  assert.equal(snapshot(dir), before);
});

test('onboard respects an existing pull request template and Renovate, and calls an empty repo new', () => {
  const dir = makeRepo({ files: { '.github/PULL_REQUEST_TEMPLATE/default.md': 'x', 'renovate.json': '{}', 'README.md': '# hi' } });
  commitAll(dir);
  const r = onboard.run(['apply', dir]);
  assert.ok(!fs.existsSync(path.join(dir, '.github/pull_request_template.md')));
  assert.ok(!fs.existsSync(path.join(dir, '.github/dependabot.yml')));
  assert.match(r.text, /Project type: new/);
});

test('onboard and health refuse outside a git repo', () => {
  const dir = makeRepo({ git: false });
  const env = process.env.GIT_CEILING_DIRECTORIES;
  process.env.GIT_CEILING_DIRECTORIES = path.dirname(dir);
  try {
    assert.equal(onboard.run(['apply', dir]).code, 1);
    assert.equal(health.run([dir]).code, 1);
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally {
    if (env === undefined) delete process.env.GIT_CEILING_DIRECTORIES;
    else process.env.GIT_CEILING_DIRECTORIES = env;
  }
});

// ---------- health ----------

test('health reports measurable gaps and changes nothing', () => {
  const big = `${Array.from({ length: 620 }, (_, i) => `export const v${i} = ${i}; // TODO`).join('\n')}\n`;
  const dir = makeRepo({
    files: {
      'package.json': '{"scripts":{"build":"tsc"}}',
      'tsconfig.json': '{ "compilerOptions": { "strict": false } }',
      'src/big.ts': big,
      'node_modules/x/huge.js': big,
      '.github/workflows/ci.yml': 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@v4\n      - run: echo hi\n',
    },
  });
  commitAll(dir);
  const before = spawnSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' }).stdout;
  const r = health.run([dir]);
  assert.equal(r.code, 0);
  assert.match(r.text, /\[fix\] No GLOSSARY\.md/);
  assert.match(r.text, /\[fix\] No decision records/);
  assert.match(r.text, /\[fix\] CI does not seem to run any tests/);
  assert.match(r.text, /\[fix\] 1 CI action\(s\) are not pinned/);
  assert.match(r.text, /\[fix\] TypeScript is used without "strict": true/);
  assert.match(r.text, /\[fix\] 1 file\(s\) over 500 lines/);
  assert.match(r.text, /src\/big\.ts \(621 lines\)/);
  assert.doesNotMatch(r.text, /node_modules/);
  assert.match(r.text, /Nothing was changed/);
  assert.equal(spawnSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' }).stdout, before);
  const facts = JSON.parse(health.run([dir, '--json']).text);
  assert.equal(facts.size.todos, 620);
  assert.equal(facts.tsStrict, false);
});

test('health is clean for a well-kept repo, and sees stale agent rules', () => {
  const rules = fs.readFileSync(path.join(realPluginRoot, 'baseline', 'agent-rules.md'), 'utf8').trim();
  const block = (body) => `<!-- forge:agent-rules:start -->\n${body}\n<!-- forge:agent-rules:end -->\n`;
  const files = {
    'AGENTS.md': block(rules),
    'forge.json': '{}',
    'GLOSSARY.md': '# g',
    'docs/decisions/0001-db.md': '# d',
    'docs/engineering/standards.md': '# s',
    '.github/pull_request_template.md': '# p',
    '.github/dependabot.yml': 'version: 2',
    '.github/workflows/ci.yml': `steps:\n  - uses: actions/checkout@${'a'.repeat(40)}\n  - run: npm test\n  - run: gitleaks detect\n`,
    'package.json': '{"scripts":{"test":"node --test","lint":"eslint ."}}',
    'package-lock.json': '{}',
    'tsconfig.json': '{ "compilerOptions": { "strict": true } }',
    '.env.example': 'A=1',
    'src/a.ts': 'export const a = 1;\n',
    'tests/a.test.ts': 'import "../src/a";\n',
  };
  const dir = makeRepo({ files });
  commitAll(dir);
  const r = health.run([dir]);
  assert.doesNotMatch(r.text, /\[fix\]/, r.text);
  assert.match(r.text, /Agent rules are current \(AGENTS\.md\)/);

  fs.writeFileSync(path.join(dir, 'AGENTS.md'), block('1. old rule'));
  assert.match(health.run([dir]).text, /\[fix\] Agent rules in AGENTS\.md are an older version/);
  assert.equal(collectFacts(dir).rules.current, false);
});

// ---------- the pieces fit together ----------

const frontmatter = (file) => {
  const m = fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, `${file} has frontmatter`);
  return Object.fromEntries(m[1].split('\n').filter((l) => /^[a-z-]+:/.test(l)).map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
};

test('every skill has a name matching its folder and a description that says when to use it', () => {
  const dir = path.join(realPluginRoot, 'skills');
  const names = fs.readdirSync(dir);
  for (const expected of ['start', 'onboard', 'grill', 'spec', 'build', 'review', 'pr', 'merge', 'retro', 'health', 'teach', 'triage', 'harden', 'enroll', 'senior-engineer']) {
    assert.ok(names.includes(expected), `skill ${expected}`);
  }
  for (const n of names) {
    const fm = frontmatter(path.join(dir, n, 'SKILL.md'));
    assert.equal(fm.name, n);
    assert.ok(fm.description && fm.description.length >= 60 && fm.description.length <= 1024, `${n} description length`);
  }
});

test('agents declare a known model, and the reviewer cannot edit', () => {
  const dir = path.join(realPluginRoot, 'agents');
  for (const f of fs.readdirSync(dir)) {
    const fm = frontmatter(path.join(dir, f));
    assert.equal(`${fm.name}.md`, f);
    assert.match(fm.model, /^(fable|opus|sonnet|haiku)$/);
  }
  const reviewer = frontmatter(path.join(dir, 'reviewer.md'));
  assert.equal(reviewer.effort, 'high');
  assert.doesNotMatch(reviewer.tools, /Edit|Write/);
});

test('every file a skill points to inside the plugin exists', () => {
  const missing = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.md')) {
        for (const m of fs.readFileSync(p, 'utf8').matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([A-Za-z0-9_./-]+)/g)) {
          if (!fs.existsSync(path.join(realPluginRoot, m[1]))) missing.push(`${path.relative(realPluginRoot, p)} -> ${m[1]}`);
        }
      }
    }
  };
  walk(path.join(realPluginRoot, 'skills'));
  walk(path.join(realPluginRoot, 'agents'));
  assert.deepEqual(missing, []);
});

test('agent rules are numbered 1 to 19 without gaps, and this repo carries the current copy', () => {
  const rules = fs.readFileSync(path.join(realPluginRoot, 'baseline', 'agent-rules.md'), 'utf8');
  const numbers = [...rules.matchAll(/^(\d+)\. \*\*/gm)].map((m) => Number(m[1]));
  assert.deepEqual(numbers, Array.from({ length: 19 }, (_, i) => i + 1));
  assert.ok(fs.readFileSync(path.join(repoRoot, 'CLAUDE.md'), 'utf8').includes(rules.trim()));
});

test('the standard list and standards cite a source on every row, and never recommend the strict profile', () => {
  for (const rel of ['skills/senior-engineer/reference/standard-list.md', 'templates/standards.md']) {
    const text = fs.readFileSync(path.join(realPluginRoot, rel), 'utf8');
    const rows = text.split('\n').filter((l) => /^\| (\d+|[STPD]\d+) \|/.test(l));
    assert.ok(rows.length >= 10, rel);
    for (const row of rows) assert.ok(/\]\(https:\/\/[^)]+\)|Agent rule|\*[A-Z]/.test(row), `${rel}: no source in: ${row.slice(0, 60)}`);
  }
  const harden = fs.readFileSync(path.join(realPluginRoot, 'skills/harden/SKILL.md'), 'utf8');
  assert.match(harden, /Do not suggest the strict profile/);
});

test('plugin, package and marketplace agree on the version', () => {
  const j = (p) => JSON.parse(fs.readFileSync(path.join(repoRoot, p), 'utf8'));
  assert.equal(j('plugins/forge/.claude-plugin/plugin.json').version, j('package.json').version);
});
