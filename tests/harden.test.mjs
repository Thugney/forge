import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { makeRepo, tmp, realPluginRoot } from './helpers.mjs';
import {
  run, exitCode, mergeSettings, settingsRisks, upsertBlock, parseAuthorizedKeys,
} from '../plugins/forge/scripts/harden.mjs';

const baseline = (rel) => JSON.parse(fs.readFileSync(path.join(realPluginRoot, 'baseline', rel), 'utf8'));
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
// Every run() gets a temp cwd, so a test can never fall back to this repo.
const iso = () => ({ cwd: tmp('forge-cwd-') });
const fakeToken = () => ['gh', 'p_', 'Q'.repeat(36)].join('');

test('baseline settings files are valid JSON and use documented keys only', () => {
  const user = baseline('claude/user-settings.json');
  const strict = baseline('claude/user-settings.strict.json');
  const project = baseline('claude/project-settings.json');
  assert.equal(user.permissions.disableBypassPermissionsMode, 'disable');
  assert.equal(strict.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC, '1');
  for (const rule of [...user.permissions.deny, ...project.permissions.deny]) {
    assert.match(rule, /^(Read|Bash)\(.+\)$/, rule);
  }
  // Read deny rules with "//" would be absolute paths; the baseline must stay portable.
  for (const rule of user.permissions.deny) assert.ok(!rule.includes('//'), rule);
});

test('mergeSettings unions arrays, keeps the user value on conflicts, and is idempotent', () => {
  const existing = { model: 'opus', cleanupPeriodDays: 60, permissions: { allow: ['Bash(npm test)'], deny: ['Read(.env)'] } };
  const base = { cleanupPeriodDays: 14, permissions: { deny: ['Read(.env)', 'Read(*.pem)'] }, env: { A: '1' } };
  const once = mergeSettings(existing, base);
  assert.equal(once.result.cleanupPeriodDays, 60);
  assert.equal(once.result.model, 'opus');
  assert.deepEqual(once.result.permissions.allow, ['Bash(npm test)']);
  assert.deepEqual(once.result.permissions.deny, ['Read(.env)', 'Read(*.pem)']);
  assert.equal(once.result.env.A, '1');
  assert.equal(once.conflicts.length, 1);
  assert.deepEqual(mergeSettings(once.result, base).added, []);
});

test('settingsRisks finds bypass mode, wide shell access and secrets in allow rules without echoing them', () => {
  const token = fakeToken();
  const risks = settingsRisks({
    permissions: { defaultMode: 'bypassPermissions', allow: ['Bash', `Bash(curl -H "Authorization: token ${token}" https://api.github.com)`] },
    enableAllProjectMcpServers: true,
  }, 'x');
  assert.equal(risks.length, 4);
  assert.ok(risks.every((r) => !r.includes(token)));
});

test('upsertBlock appends once and replaces in place', () => {
  const a = upsertBlock('# Repo\n', 'rule one', 'p');
  assert.match(a, /# Repo\n\n<!-- p:agent-rules:start -->\nrule one\n<!-- p:agent-rules:end -->\n$/);
  const b = upsertBlock(`${a}more\n`, 'rule two', 'p');
  assert.ok(b.includes('rule two') && !b.includes('rule one') && b.endsWith('more\n'));
  assert.equal(upsertBlock(b, 'rule two', 'p'), b);
});

test('check changes nothing; apply fixes a repo and the user folder, and a second apply is a no-op', () => {
  const home = tmp('forge-home-');
  fs.mkdirSync(path.join(home, '.claude'));
  fs.writeFileSync(path.join(home, '.claude', 'settings.json'), JSON.stringify({ model: 'opus', permissions: { allow: ['Bash(npm test)'] } }));
  const repo = makeRepo({ files: { 'AGENTS.md': '# Rules\n', '.gitignore': 'node_modules/\n' } });
  const snapshot = () => spawnSync('git', ['status', '--porcelain', '--ignored'], { cwd: repo, encoding: 'utf8' }).stdout;

  const before = snapshot();
  const check = run(['check', '--home', home, repo], iso());
  assert.match(check, /\[fix\] \.gitignore does not cover/);
  assert.match(check, /\[fix\] No pre-commit secret scan/);
  assert.equal(snapshot(), before);
  assert.deepEqual(readJson(path.join(home, '.claude', 'settings.json')).permissions.allow, ['Bash(npm test)']);

  const applied = run(['apply', '--user', '--home', home, repo], iso());
  assert.match(applied, /\[done\] settings\.json/);
  const user = readJson(path.join(home, '.claude', 'settings.json'));
  assert.equal(user.model, 'opus');
  assert.ok(user.permissions.deny.includes('Read(~/.ssh/**)'));
  assert.equal(user.env.DISABLE_ERROR_REPORTING, '1');
  assert.equal(user.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC, undefined);
  assert.ok(fs.readdirSync(path.join(home, '.claude')).some((f) => f.startsWith('settings.json.bak-')));
  assert.match(fs.readFileSync(path.join(home, '.claude', 'CLAUDE.md'), 'utf8'), /agent-rules:start/);

  assert.match(fs.readFileSync(path.join(repo, 'AGENTS.md'), 'utf8'), /^# Rules\n\n<!-- .*agent-rules:start -->/);
  assert.ok(fs.existsSync(path.join(repo, '.git', 'hooks', 'pre-commit')));
  assert.ok(fs.existsSync(path.join(repo, '.git', 'hooks', 'agent-secret-scan.mjs')));
  assert.ok(fs.existsSync(path.join(repo, '.github', 'workflows', 'secret-scan.yml')));
  assert.ok(readJson(path.join(repo, '.claude', 'settings.json')).permissions.deny.includes('Bash(git push --force *)'));
  for (const p of ['.env', '.claude/settings.local.json', 'id_rsa']) {
    assert.equal(spawnSync('git', ['check-ignore', '-q', '--no-index', p], { cwd: repo }).status, 0, p);
  }

  const again = run(['apply', '--user', '--home', home, repo], iso());
  assert.ok(!again.includes('[done]'), again);
  const recheck = run(['check', '--home', home, repo], iso());
  assert.ok(!recheck.includes('[fix]'), recheck);
});

test('apply --strict adds the nonessential-traffic switch', () => {
  const home = tmp('forge-home-');
  run(['apply', '--user', '--strict', '--home', home], iso());
  const user = readJson(path.join(home, '.claude', 'settings.json'));
  assert.equal(user.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC, '1');
  assert.ok(user.permissions.ask.includes('Bash(curl *)'));
});

test('the installed pre-commit hook stops a commit with a secret', () => {
  const repo = makeRepo({ files: { 'README.md': 'x\n' } });
  run(['apply', '--no-ci', '--home', tmp('forge-home-'), repo], iso());
  fs.writeFileSync(path.join(repo, 'leak.js'), `const t = "${fakeToken()}";\n`);
  spawnSync('git', ['add', 'leak.js'], { cwd: repo });
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-qm', 'x'], { cwd: repo, encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /possible secrets/);
  assert.ok(!r.stderr.includes(fakeToken()));
});

test('apply leaves a foreign pre-commit hook alone and never untracks files', () => {
  const repo = makeRepo({ files: { '.env': 'A=1\n' } });
  spawnSync('git', ['add', '-A'], { cwd: repo });
  fs.writeFileSync(path.join(repo, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\nnpx lint-staged\n');
  const out = run(['apply', '--no-ci', '--home', tmp('forge-home-'), repo], iso());
  assert.match(out, /\[risk\] \.env is tracked/);
  assert.match(out, /different pre-commit hook/);
  assert.equal(fs.readFileSync(path.join(repo, '.git', 'hooks', 'pre-commit'), 'utf8'), '#!/bin/sh\nnpx lint-staged\n');
  assert.match(spawnSync('git', ['ls-files'], { cwd: repo, encoding: 'utf8' }).stdout, /\.env/);
});

test('apply refuses to touch settings that are not valid JSON', () => {
  const home = tmp('forge-home-');
  fs.mkdirSync(path.join(home, '.claude'));
  fs.writeFileSync(path.join(home, '.claude', 'settings.json'), '{ broken');
  const out = run(['apply', '--user', '--home', home], iso());
  assert.match(out, /not valid JSON/);
  assert.equal(fs.readFileSync(path.join(home, '.claude', 'settings.json'), 'utf8'), '{ broken');
});

test('authorized_keys audit: fingerprints, comments, weak and duplicate keys', () => {
  const { publicKey } = crypto.generateKeyPairSync('ed25519');
  const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
  const str = (b) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(b.length);
    return Buffer.concat([len, b]);
  };
  const blob = Buffer.concat([str(Buffer.from('ssh-ed25519')), str(raw)]).toString('base64');
  const expected = `SHA256:${crypto.createHash('sha256').update(Buffer.from(blob, 'base64')).digest('base64').replace(/=+$/, '')}`;
  const text = [
    '# deploy keys',
    `ssh-ed25519 ${blob} laptop`,
    `from="10.0.0.1" ssh-ed25519 ${blob}`,
    'not a key',
  ].join('\n');
  const entries = parseAuthorizedKeys(text);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].fingerprint, expected);
  assert.equal(entries[0].comment, 'laptop');
  assert.equal(entries[1].options, 'from="10.0.0.1"');
  assert.ok(entries[2].invalid);
  const out = run(['keys', '-'], { ...iso(), stdin: text });
  assert.match(out, /same key as line 2/);
  assert.match(out, /no comment/);
  assert.match(out, /not a valid key line/);
});

test('apply --user also writes the global Codex rules when Codex is installed', () => {
  const home = tmp('forge-home-');
  fs.mkdirSync(path.join(home, '.codex'));
  assert.match(run(['check', '--home', home], iso()), /\[fix\] Global Codex AGENTS\.md/);
  run(['apply', '--user', '--home', home], iso());
  assert.match(fs.readFileSync(path.join(home, '.codex', 'AGENTS.md'), 'utf8'), /agent-rules:start/);
  const noCodex = tmp('forge-home-');
  run(['apply', '--user', '--home', noCodex], iso());
  assert.ok(!fs.existsSync(path.join(noCodex, '.codex')));
});

const harden = path.join(realPluginRoot, 'scripts', 'harden.mjs');
const lastLine = (out) => out.trim().split('\n').at(-1);

test('end state: HARDENED after a clean apply, PARTIAL with every kept conflict listed, FAILED when nothing could be applied', () => {
  // HARDENED: a fresh repo and home take the whole baseline, and it is read back.
  const home = tmp('forge-home-');
  const repo = makeRepo({ files: { 'README.md': 'x\n' } });
  const ok = run(['apply', '--user', '--home', home, repo], iso());
  assert.match(lastLine(ok), /^Result: HARDENED: the baseline is in place and was read back/, ok);
  assert.equal(exitCode(), 0);

  // PARTIAL: the user's conflicting value is kept (on purpose), and it is listed; so is a foreign hook.
  const home2 = tmp('forge-home-');
  fs.mkdirSync(path.join(home2, '.claude'));
  fs.writeFileSync(path.join(home2, '.claude', 'settings.json'), JSON.stringify({ permissions: { disableBypassPermissionsMode: 'mine' } }));
  const repo2 = makeRepo({ files: { 'README.md': 'x\n' } });
  fs.writeFileSync(path.join(repo2, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\nexit 0\n');
  const partial = run(['apply', '--user', '--home', home2, repo2], iso());
  assert.match(partial, /\[conflict\] permissions\.disableBypassPermissionsMode is "mine".*Kept yours\./);
  assert.match(partial, /\[left\] A different pre-commit hook exists/);
  assert.match(lastLine(partial), /^Result: PARTIAL: 2 item\(s\) are not as the baseline wants/);
  assert.equal(exitCode(), 3);
  assert.equal(readJson(path.join(home2, '.claude', 'settings.json')).permissions.disableBypassPermissionsMode, 'mine');

  // A conflict in the repo's .claude/settings.json is listed too (it was silent before).
  const repo3 = makeRepo({ files: { '.claude/settings.json': JSON.stringify({ enableAllProjectMcpServers: true }) } });
  const out3 = run(['apply', '--no-ci', '--home', tmp('forge-home-'), repo3], iso());
  assert.match(out3, /\[conflict\] \.claude\/settings\.json: enableAllProjectMcpServers is true .*Kept yours\./);
  assert.equal(exitCode(), 3);

  // FAILED: settings that are not valid JSON cannot be applied.
  const home3 = tmp('forge-home-');
  fs.mkdirSync(path.join(home3, '.claude'));
  fs.writeFileSync(path.join(home3, '.claude', 'settings.json'), '{ broken');
  const failed = run(['apply', '--user', '--home', home3], iso());
  assert.match(failed, /\[fail\] .*not valid JSON/);
  assert.match(lastLine(failed), /^Result: FAILED:/);
  assert.equal(exitCode(), 1);

  // FAILED, never HARDENED, when apply checked nothing at all: not a git repo and no --user.
  const nothing = run(['apply', '--home', tmp('forge-home-')], iso());
  assert.match(nothing, /\[fail\] Nothing was checked/);
  assert.match(lastLine(nothing), /^Result: FAILED:/);
  assert.equal(exitCode(), 1);
});

test('end state: the command line exits 3, 0 or 1, and check reports the state without changing anything', () => {
  const home = tmp('forge-home-');
  const repo = makeRepo({ files: { 'README.md': 'x\n' } });
  const cli = (...args) => spawnSync(process.execPath, [harden, ...args, '--home', home], { cwd: tmp('forge-cwd-'), encoding: 'utf8' });
  const before = cli('check', repo);
  assert.equal(before.status, 3, before.stdout);
  assert.match(lastLine(before.stdout), /^Result: PARTIAL/);
  assert.equal(cli('apply', '--user', repo).status, 0);
  const after = cli('check', repo);
  assert.equal(after.status, 0, after.stdout);
  assert.match(lastLine(after.stdout), /^Result: HARDENED: the baseline is in place\.$/);
  assert.equal(cli('check', tmp('forge-not-a-repo-')).status, 1);
});

