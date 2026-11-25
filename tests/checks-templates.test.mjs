// The checks templates copied into projects: lint and size ceilings, the pre-push hook and its installer.
// Each test builds a throwaway git repo with the templates in scripts/ and a fake linter in node_modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { realPluginRoot, tmp } from './helpers.mjs';

const T = path.join(realPluginRoot, 'templates', 'checks');
const GIT = ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath='];

function git(dir, ...args) {
  const r = spawnSync('git', [...GIT, ...args], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

function write(dir, rel, content) {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content);
}

/** A repo on branch main with the ratchet scripts copied in. */
function project() {
  const dir = tmp('forge-checks-');
  spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: dir });
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  for (const f of ['ratchet-common.mjs', 'lint-ratchet.mjs', 'size-ratchet.mjs', 'install-hooks.mjs']) {
    fs.copyFileSync(path.join(T, f), path.join(dir, 'scripts', f));
  }
  write(dir, 'scripts/hooks/pre-push', fs.readFileSync(path.join(T, 'hooks', 'pre-push'), 'utf8'));
  write(dir, '.gitignore', 'node_modules/\nfindings.json\n');
  return dir;
}

const run = (dir, script, ...args) => spawnSync(process.execPath, [path.join(dir, 'scripts', script), ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, GITHUB_BASE_REF: '' } });

// ---------- lint ceiling ----------

/** A fake Oxlint that prints findings.json (and stderr.txt, if present) the way Oxlint's JSON format does. */
function fakeOxlint(dir) {
  write(dir, '.oxlintrc.json', '{}');
  write(dir, 'node_modules/oxlint/bin/oxlint', [
    "const fs = require('fs');",
    "if (fs.existsSync('stderr.txt')) process.stderr.write(fs.readFileSync('stderr.txt', 'utf8'));",
    "process.stdout.write(JSON.stringify({ diagnostics: JSON.parse(fs.readFileSync('findings.json', 'utf8')) }));",
  ].join('\n'));
  write(dir, 'node_modules/oxlint/package.json', '{"type":"commonjs"}');
}

const finding = (filename, code) => ({ filename, code, message: `${code} found`, labels: [{ span: { line: 1, column: 1 } }] });
const findings = (dir, list) => write(dir, 'findings.json', JSON.stringify(list));
const many = (n, file, code) => Array.from({ length: n }, () => finding(file, code));

test('lint ceiling: Oxlint runs type-aware unless .oxlintrc.json says "typeAware": false', () => {
  const dir = project();
  fakeOxlint(dir);
  // A fake Oxlint that fails loudly when it is asked for --type-aware.
  write(dir, 'node_modules/oxlint/bin/oxlint', "if (process.argv.includes('--type-aware')) { process.stderr.write('type-aware'); process.exit(3); } process.stdout.write(JSON.stringify({ number_of_files: 1, diagnostics: [] }));");
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 2, 'default {} config: type-aware is passed');
  write(dir, '.oxlintrc.json', '{ "options": { "typeAware": false } }');
  const plain = run(dir, 'lint-ratchet.mjs', '--update');
  assert.equal(plain.status, 0, plain.stderr);
});

test('lint ceiling: first run writes it, new findings fail, fixed ones lower it, never raised', () => {
  const dir = project();
  fakeOxlint(dir);
  findings(dir, [finding('src/a.ts', 'typescript-eslint(no-unsafe-call)'), finding('src\\b.ts', 'eslint(eqeqeq)')]);
  const first = run(dir, 'lint-ratchet.mjs', '--update');
  assert.equal(first.status, 0, first.stderr);
  const baseline = JSON.parse(fs.readFileSync(path.join(dir, 'checks/lint-baseline.json'), 'utf8'));
  assert.deepEqual(baseline, { 'src/a.ts': { 'typescript-eslint(no-unsafe-call)': 1 }, 'src/b.ts': { 'eslint(eqeqeq)': 1 } });
  assert.equal(run(dir, 'lint-ratchet.mjs').status, 0);

  findings(dir, [finding('src/a.ts', 'typescript-eslint(no-unsafe-call)'), finding('src/b.ts', 'eslint(eqeqeq)'), finding('src/c.ts', 'eslint(eqeqeq)')]);
  const worse = run(dir, 'lint-ratchet.mjs');
  assert.equal(worse.status, 1);
  assert.match(worse.stderr, /src\/c\.ts:1:1 {2}eslint\(eqeqeq\)/);
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 1, 'update refuses to raise');

  findings(dir, [finding('src/a.ts', 'typescript-eslint(no-unsafe-call)')]);
  const better = run(dir, 'lint-ratchet.mjs');
  assert.equal(better.status, 0);
  assert.match(better.stdout, /can be lowered/);
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 0);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(dir, 'checks/lint-baseline.json'), 'utf8'))), ['src/a.ts']);
});

test('lint ceiling: the copy on main wins over a hand-raised or deleted local file', () => {
  const dir = project();
  fakeOxlint(dir);
  findings(dir, [finding('src/a.ts', 'eslint(eqeqeq)')]);
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 0);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'ceiling');
  git(dir, 'switch', '-qc', 'feature');

  findings(dir, many(3, 'src/a.ts', 'eslint(eqeqeq)'));
  write(dir, 'checks/lint-baseline.json', JSON.stringify({ 'src/a.ts': { 'eslint(eqeqeq)': 9 } }));
  const raised = run(dir, 'lint-ratchet.mjs');
  assert.equal(raised.status, 1, 'hand-raised ceiling is ignored');
  assert.match(raised.stderr, /ceiling 1/);

  findings(dir, [finding('src/a.ts', 'eslint(eqeqeq)')]);
  fs.rmSync(path.join(dir, 'checks/lint-baseline.json'));
  assert.equal(run(dir, 'lint-ratchet.mjs').status, 1, 'deleted local ceiling means no allowance');
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 1, 'and cannot be rewritten higher');
});

test('lint ceiling: a broken linter never looks green (stderr, vanished type findings, big drop)', () => {
  const dir = project();
  fakeOxlint(dir);
  findings(dir, [...many(40, 'src/a.ts', 'typescript-eslint(no-unsafe-member-access)'), ...many(20, 'src/b.ts', 'eslint(eqeqeq)')]);
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 0);

  write(dir, 'stderr.txt', 'Failed to start tsgolint');
  const noisy = run(dir, 'lint-ratchet.mjs');
  assert.equal(noisy.status, 2);
  assert.match(noisy.stderr, /cannot be trusted/);
  fs.rmSync(path.join(dir, 'stderr.txt'));

  findings(dir, many(20, 'src/b.ts', 'eslint(eqeqeq)'));
  const typeless = run(dir, 'lint-ratchet.mjs');
  assert.equal(typeless.status, 2);
  assert.match(typeless.stderr, /no type-based findings/);
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 2, 'update is guarded too');

  findings(dir, [...many(30, 'src/a.ts', 'typescript-eslint(no-unsafe-member-access)'), ...many(10, 'src/b.ts', 'eslint(eqeqeq)')]);
  const drop = run(dir, 'lint-ratchet.mjs');
  assert.equal(drop.status, 2);
  assert.match(drop.stderr, /fell from 60 to 40/);
  assert.equal(run(dir, 'lint-ratchet.mjs', '--confirm-drop').status, 2, '--confirm-drop alone does nothing');
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update', '--confirm-drop').status, 0, 'a confirmed real clean-up lowers it');
  assert.equal(run(dir, 'lint-ratchet.mjs').status, 0);
});

test('lint ceiling: the copy on main applies when the project lives in a subfolder of the repo', () => {
  const repo = tmp('forge-mono-');
  spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: repo });
  const dir = path.join(repo, 'web');
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  for (const f of ['ratchet-common.mjs', 'lint-ratchet.mjs', 'size-ratchet.mjs']) fs.copyFileSync(path.join(T, f), path.join(dir, 'scripts', f));
  write(repo, '.gitignore', 'node_modules/\nfindings.json\n');
  fakeOxlint(dir);
  findings(dir, [finding('src/a.ts', 'eslint(eqeqeq)')]);
  write(dir, 'src/big.ts', linesOf(600));
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 0);
  assert.equal(run(dir, 'size-ratchet.mjs', '--update').status, 0);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'ceilings');
  git(repo, 'switch', '-qc', 'feature');

  findings(dir, many(3, 'src/a.ts', 'eslint(eqeqeq)'));
  write(dir, 'checks/lint-baseline.json', JSON.stringify({ 'src/a.ts': { 'eslint(eqeqeq)': 9 } }));
  assert.equal(run(dir, 'lint-ratchet.mjs').status, 1, 'hand-raised lint ceiling in a subfolder is ignored');
  write(dir, 'src/big.ts', linesOf(700));
  write(dir, 'checks/size-baseline.json', JSON.stringify({ 'src/big.ts': 800 }));
  assert.equal(run(dir, 'size-ratchet.mjs').status, 1, 'hand-raised size ceiling in a subfolder is ignored');
});

test('lint ceiling: Oxlint that checks no files, ends abnormally, or loses every finding is not ok', () => {
  const dir = project();
  fakeOxlint(dir);
  findings(dir, []);
  write(dir, 'node_modules/oxlint/bin/oxlint', "process.stdout.write(JSON.stringify({ diagnostics: [], number_of_files: 0 }));");
  const none = run(dir, 'lint-ratchet.mjs');
  assert.equal(none.status, 2);
  assert.match(none.stderr, /checked no files/);
  write(dir, 'node_modules/oxlint/bin/oxlint', "process.stdout.write(JSON.stringify({ diagnostics: [] })); process.exit(3);");
  assert.equal(run(dir, 'lint-ratchet.mjs').status, 2);

  fakeOxlint(dir);
  findings(dir, many(12, 'src/a.ts', 'eslint(eqeqeq)'));
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 0);
  findings(dir, []);
  const gone = run(dir, 'lint-ratchet.mjs');
  assert.equal(gone.status, 2);
  assert.match(gone.stderr, /Every one of 12 findings vanished/);
});

test('lint ceiling: a small project may fix most of its findings without the drop guard', () => {
  const dir = project();
  fakeOxlint(dir);
  findings(dir, many(4, 'src/a.ts', 'eslint(eqeqeq)'));
  assert.equal(run(dir, 'lint-ratchet.mjs', '--update').status, 0);
  findings(dir, many(1, 'src/a.ts', 'eslint(eqeqeq)'));
  assert.equal(run(dir, 'lint-ratchet.mjs').status, 0);
});

test('lint ceiling: reads ESLint output too, and stops when ESLint crashes', () => {
  const dir = project();
  write(dir, 'eslint.config.mjs', 'export default [];');
  write(dir, 'node_modules/eslint/package.json', '{"type":"commonjs"}');
  write(dir, 'node_modules/eslint/bin/eslint.js', [
    "const fs = require('fs'); const path = require('path');",
    "if (fs.existsSync('crash.txt')) { console.error('Oops! Something went wrong!'); process.exit(2); }",
    "const list = JSON.parse(fs.readFileSync('findings.json', 'utf8'));",
    "process.stdout.write(JSON.stringify(list.map((f) => ({ filePath: path.resolve(f.file), messages: f.messages }))));",
    'process.exit(list.some((f) => f.messages.length) ? 1 : 0);',
  ].join('\n'));
  write(dir, 'findings.json', JSON.stringify([{ file: 'src/a.ts', messages: [{ ruleId: '@typescript-eslint/no-explicit-any', message: 'any', line: 2, column: 3 }, { ruleId: null, message: 'Unused eslint-disable directive', line: 4, column: 1 }] }]));
  const first = run(dir, 'lint-ratchet.mjs', '--update');
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'checks/lint-baseline.json'), 'utf8')), { 'src/a.ts': { '@typescript-eslint/no-explicit-any': 1, 'unused-disable-directive': 1 } });
  assert.match(run(dir, 'lint-ratchet.mjs').stdout, /Lint ok \(eslint\)/);
  write(dir, 'crash.txt', '');
  assert.equal(run(dir, 'lint-ratchet.mjs').status, 2);
});

test('lint ceiling: no linter configured or installed is an error, not a pass', () => {
  const dir = project();
  assert.equal(run(dir, 'lint-ratchet.mjs').status, 2);
  write(dir, '.oxlintrc.json', '{}');
  const missing = run(dir, 'lint-ratchet.mjs');
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /not installed/);
});

// ---------- size ceiling ----------

const linesOf = (n) => Array.from({ length: n }, (_, i) => `const x${i} = ${i};`).join('\n') + '\n';

test('size ceiling: big files cannot grow, new files cannot pass the limit, texts are exempt', () => {
  const dir = project();
  write(dir, 'src/big.ts', linesOf(600));
  write(dir, 'src/ok.ts', linesOf(500)); // 500 lines with a trailing newline is not over the limit
  write(dir, 'web/locales/nb.ts', linesOf(900));
  write(dir, 'src/æøå fil.ts', linesOf(10));
  const first = run(dir, 'size-ratchet.mjs', '--update');
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'checks/size-baseline.json'), 'utf8')), { 'src/big.ts': 600 });
  assert.equal(run(dir, 'size-ratchet.mjs').status, 0);

  write(dir, 'src/big.ts', linesOf(601));
  const grown = run(dir, 'size-ratchet.mjs');
  assert.equal(grown.status, 1);
  assert.match(grown.stderr, /src\/big\.ts: 601 lines \(ceiling 600\)/);
  write(dir, 'src/big.ts', linesOf(600));
  write(dir, 'src/new.ts', linesOf(501));
  assert.equal(run(dir, 'size-ratchet.mjs').status, 1);
  assert.equal(run(dir, 'size-ratchet.mjs', '--update').status, 1, 'update refuses to add a new big file');
  fs.rmSync(path.join(dir, 'src/new.ts'));

  write(dir, 'src/big.ts', linesOf(550));
  assert.equal(run(dir, 'size-ratchet.mjs', '--update').status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'checks/size-baseline.json'), 'utf8')), { 'src/big.ts': 550 });
});

test('size ceiling: the copy on main wins over a hand-raised or trimmed local file', () => {
  const dir = project();
  write(dir, 'src/big.ts', linesOf(600));
  assert.equal(run(dir, 'size-ratchet.mjs', '--update').status, 0);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'ceiling');
  git(dir, 'switch', '-qc', 'feature');
  write(dir, 'src/big.ts', linesOf(700));
  write(dir, 'checks/size-baseline.json', JSON.stringify({ 'src/big.ts': 800 }));
  assert.equal(run(dir, 'size-ratchet.mjs').status, 1);
  write(dir, 'checks/size-baseline.json', '{}');
  write(dir, 'src/big.ts', linesOf(600));
  assert.equal(run(dir, 'size-ratchet.mjs').status, 1, 'a file removed from the local list falls back to the limit');
});

// ---------- pre-push hook and installer ----------

test('install-hooks puts the hook in the shared folder for every worktree, and never overwrites a foreign hook', () => {
  const dir = project();
  write(dir, 'README.md', 'x');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'init');
  const wt = path.join(tmp('forge-wt-'), 'wt');
  git(dir, 'worktree', 'add', '-q', wt);

  const r = run(wt, 'install-hooks.mjs');
  assert.equal(r.status, 0, r.stderr);
  const hook = path.join(dir, '.git', 'hooks', 'pre-push');
  assert.match(fs.readFileSync(hook, 'utf8'), /forge-pre-push/);
  assert.equal(run(dir, 'install-hooks.mjs').status, 0, 'reinstalling its own hook is fine');

  fs.writeFileSync(hook, '#!/bin/sh\necho mine\n');
  const foreign = run(dir, 'install-hooks.mjs');
  assert.equal(foreign.status, 1);
  assert.match(foreign.stderr, /different pre-push hook/);
  assert.equal(fs.readFileSync(hook, 'utf8'), '#!/bin/sh\necho mine\n');
});

test('install-hooks works from any folder, for a project in a subfolder, and writes Unix line endings', () => {
  const repo = tmp('forge-mono-');
  spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: repo });
  const dir = path.join(repo, 'apps', 'web');
  fs.mkdirSync(path.join(dir, 'scripts', 'hooks'), { recursive: true });
  fs.copyFileSync(path.join(T, 'install-hooks.mjs'), path.join(dir, 'scripts', 'install-hooks.mjs'));
  write(dir, 'scripts/hooks/pre-push', fs.readFileSync(path.join(T, 'hooks', 'pre-push'), 'utf8').replace(/\n/g, '\r\n'));
  const r = spawnSync(process.execPath, ['install-hooks.mjs'], { cwd: path.join(dir, 'scripts'), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const hook = fs.readFileSync(path.join(repo, '.git', 'hooks', 'pre-push'), 'utf8');
  assert.ok(!hook.includes('\r'), 'no Windows line endings');
  assert.match(hook, /^project_dir="apps\/web"/m);
  assert.equal(fs.existsSync(path.join(dir, 'scripts', '.git')), false);
});

test('install-hooks refuses when the repo uses its own hooks folder', () => {
  const dir = project();
  spawnSync('git', ['config', 'core.hooksPath', '.husky'], { cwd: dir });
  const r = run(dir, 'install-hooks.mjs');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /core\.hooksPath/);
  assert.equal(fs.existsSync(path.join(dir, '.git', 'hooks', 'pre-push')), false);
});

test('the pre-push hook carries the marker, checks for dependencies and runs npm run check', () => {
  const hook = fs.readFileSync(path.join(T, 'hooks', 'pre-push'), 'utf8');
  assert.match(hook, /^#!\/bin\/sh\n# forge-pre-push/);
  assert.match(hook, /node_modules/);
  assert.match(hook, /npm run --silent check/);
  assert.ok(!hook.includes('\r'), 'LF line endings');
});

test('the CI template runs on pull requests and by hand, not on every push, and sees the ceiling on main', () => {
  const ci = fs.readFileSync(path.join(T, 'ci-node.yml'), 'utf8');
  const on = ci.slice(ci.indexOf('\non:'), ci.indexOf('\npermissions:'));
  assert.match(on, /pull_request:/);
  assert.match(on, /workflow_dispatch:/);
  assert.doesNotMatch(on, /push:/);
  for (const step of ['cancel-in-progress: true', 'fetch-depth: 0', 'docs.github.com/en/billing']) assert.ok(ci.includes(step), step);
});

test('the CI template runs the ceiling scripts from the base branch, directly, so a pull request cannot weaken them', () => {
  const ci = fs.readFileSync(path.join(T, 'ci-node.yml'), 'utf8');
  const restore = ci.indexOf('Use the ceiling scripts from the base branch');
  assert.ok(restore > 0 && restore < ci.indexOf('node scripts/lint-ratchet.mjs'), 'restored before the linter runs');
  for (const f of ['ratchet-common.mjs', 'lint-ratchet.mjs', 'size-ratchet.mjs']) assert.ok(ci.includes(f), f);
  assert.match(ci, /git show "origin\/\$BASE_REF:\.\/scripts\/\$f" > "scripts\/\$f"/);
  assert.match(ci, /BASE_REF: \$\{\{ github\.base_ref \}\}/, 'the base ref goes through env, never straight into the script');
  // Called directly: a changed "lint" or "check:size" in package.json cannot replace them.
  assert.ok(ci.includes('run: node scripts/lint-ratchet.mjs') && ci.includes('run: node scripts/size-ratchet.mjs'));
  assert.doesNotMatch(ci, /npm run (lint|check:size)\b/);
  // The ceilings run before any of the pull request's own scripts (type check, tests), right after the restore.
  const at = (s) => ci.indexOf(s);
  assert.ok(at('node scripts/size-ratchet.mjs') < at('npm run typecheck') && at('npm run typecheck') < at('run: npm test'), 'ceilings before type check and tests');
});

test('the checks-changed template runs from the base branch, never runs pull request code, and lists every guarded path', () => {
  const wf = fs.readFileSync(path.join(T, 'checks-changed.yml'), 'utf8');
  const on = wf.slice(wf.indexOf('\non:'), wf.indexOf('\npermissions:'));
  assert.match(on, /pull_request_target:/);
  assert.doesNotMatch(on, /(^|\s)pull_request:/);
  assert.doesNotMatch(wf, /actions\/checkout|npm |node |run: \.\//, 'nothing from the pull request is checked out or run');
  assert.match(wf, /\npermissions:\n {2}pull-requests: read\n\n/, 'read-only token');
  assert.doesNotMatch(wf, /\$\{\{ github\.event\.pull_request\.(title|body|head)/, 'no pull request text in the script');
  const guarded = new RegExp(/guarded='([^']+)'/.exec(wf)[1]);
  for (const f of ['scripts/lint-ratchet.mjs', 'scripts/size-ratchet.mjs', 'scripts/ratchet-common.mjs', 'scripts/install-hooks.mjs', 'scripts/hooks/pre-push',
    '.github/workflows/checks.yml', 'checks/lint-baseline.json', 'package.json', 'package-lock.json', '.oxlintrc.json', 'eslint.config.mjs', '.eslintrc.json',
    'tsconfig.json', 'tsconfig.build.json', 'web/package.json', 'web/scripts/lint-ratchet.mjs', '.npmrc', '.github/actions/setup/action.yml']) assert.ok(guarded.test(f), f);
  assert.match(wf, /--jq '\.\[\] \| \.filename, \(\.previous_filename \/\/ empty\)'/, 'a renamed file counts by its old name too');
  for (const f of ['src/app.ts', 'README.md', 'scripts/seed.mjs', 'docs/checks.md']) assert.ok(!guarded.test(f), f);
  assert.match(wf, /sed 's#\[\^A-Za-z0-9\._\/@\+-\]#\?#g'/, 'file names are cleaned before they are printed as workflow commands');
  for (const m of wf.matchAll(/uses:\s*([^\s#]+)/g)) assert.match(m[1], /@[0-9a-f]{40}$/, m[1]);
});

test('the Oxlint template is type-aware and carries the Forge rules', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(T, 'oxlintrc.json'), 'utf8'));
  assert.equal(cfg.options.typeAware, true);
  for (const rule of ['typescript/no-explicit-any', 'typescript/no-floating-promises', 'typescript/no-misused-promises', 'typescript/no-unsafe-assignment', 'typescript/ban-ts-comment', 'eqeqeq']) {
    assert.ok(cfg.rules[rule], rule);
  }
  // The Forge scripts themselves would fill a new project's ceiling with untyped-JavaScript findings.
  const eslint = fs.readFileSync(path.join(T, 'eslint.config.mjs'), 'utf8');
  for (const f of ['lint-ratchet.mjs', 'size-ratchet.mjs', 'ratchet-common.mjs', 'install-hooks.mjs']) {
    assert.ok(cfg.ignorePatterns.includes(`scripts/${f}`), `oxlint ignores ${f}`);
    assert.ok(eslint.includes(`'scripts/${f}'`), `eslint ignores ${f}`);
  }
});

// ---------- Forge runs its own checks ----------

test('Forge runs its own checks: same ceiling scripts as the template, check script, ceilings and CI', () => {
  const repoRoot = path.resolve(T, '..', '..', '..', '..');
  for (const f of ['ratchet-common.mjs', 'lint-ratchet.mjs', 'size-ratchet.mjs']) {
    assert.equal(fs.readFileSync(path.join(repoRoot, 'scripts', f), 'utf8'), fs.readFileSync(path.join(T, f), 'utf8'), `scripts/${f} matches the template`);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.lint, 'node scripts/lint-ratchet.mjs');
  assert.equal(pkg.scripts['check:size'], 'node scripts/size-ratchet.mjs');
  assert.match(pkg.scripts.check, /npm run lint && npm run check:size/);
  assert.match(pkg.devDependencies.oxlint, /^\d+\.\d+\.\d+$/, 'oxlint pinned to an exact version');
  for (const f of ['checks/lint-baseline.json', 'checks/size-baseline.json', 'package-lock.json', '.oxlintrc.json']) assert.ok(fs.existsSync(path.join(repoRoot, f)), f);
  const ci = fs.readFileSync(path.join(repoRoot, '.github/workflows/ci.yml'), 'utf8');
  for (const step of ['npm ci', 'fetch-depth: 0', 'Use the ceiling scripts from the base branch', 'run: node scripts/lint-ratchet.mjs', 'run: node scripts/size-ratchet.mjs', 'npm test']) assert.ok(ci.includes(step), step);
  assert.equal(fs.readFileSync(path.join(repoRoot, '.github/workflows/checks-changed.yml'), 'utf8'), fs.readFileSync(path.join(T, 'checks-changed.yml'), 'utf8'));
});
