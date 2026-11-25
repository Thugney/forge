// Linter with a ceiling (a ratchet). From the Forge checks template. Node built-ins only.
// Old code has lint findings from before the linter came. They are counted per file and rule in
// checks/lint-baseline.json, and that ceiling can only go down:
//   npm run lint                          fails when a file gets more findings of a rule than its ceiling, or findings in a new file
//   npm run lint:update                   lowers the ceiling after findings are fixed (never raises it)
//   npm run lint:update -- --confirm-drop lowers it after a large real clean-up (see the guards below)
// Works with Oxlint (type-aware, for TypeScript 7+) and ESLint. The linter is picked from the config file,
// or pass --linter=oxlint / --linter=eslint.
//
// Guards, so a broken linter cannot look green (exit code 2, never "ok"):
// - Oxlint wrote to stderr, ESLint crashed (exit code 2), or the output was not JSON.
// - All type-based findings (no-unsafe-*) vanished while the ceiling has some: type checking probably stopped working.
// - Oxlint checked no files, or ended in a way that is neither "clean" nor "findings".
// - The count fell by more than 20% in one run (ceiling of 50 findings or more), or every finding vanished
//   (ceiling of 10 or more).
// The last two can be passed only together with --update and --confirm-drop, after checking that the linter works.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ceilingsOnMain, readLocal } from './ratchet-common.mjs';

const BASELINE = 'checks/lint-baseline.json';
const DROP_GUARD_MIN = 50; // below this many findings, a large drop is normal and not a warning sign
const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const update = args.includes('--update');
const confirmDrop = args.includes('--confirm-drop');

const linter = pickLinter();
const diagnostics = runLinter(linter);

/** @type {Record<string, Record<string, number>>} */
const current = {};
for (const d of diagnostics) {
  const perFile = (current[d.file] ??= {});
  perFile[d.rule] = (perFile[d.rule] ?? 0) + 1;
}

const local = readLocal(root, BASELINE);
const onMain = ceilingsOnMain(root, BASELINE);
const baseline = onMain.reduce(lowest, local.data);

if (confirmDrop && !update) fail(2, '--confirm-drop only works together with --update.');
if (!(update && confirmDrop)) {
  if (unsafe(baseline) > 0 && unsafe(current) === 0) {
    fail(2, `The linter found no type-based findings (no-unsafe-*) against a ceiling of ${unsafe(baseline)}. Type checking in the linter has probably stopped working.\n` +
      'Check that the linter works. If every one of them was really fixed, lower the ceiling with: npm run lint:update -- --confirm-drop');
  }
  if (total(baseline) >= 10 && total(current) === 0) {
    fail(2, `Every one of ${total(baseline)} findings vanished in one run. Check that the linter works.
` +
      'If it is real, lower the ceiling with: npm run lint:update -- --confirm-drop, and say so in the pull request.');
  }
  if (total(baseline) >= DROP_GUARD_MIN && total(current) < total(baseline) * 0.8) {
    fail(2, `The number of findings fell from ${total(baseline)} to ${total(current)} in one run. That is too much to be fixed code; check that the linter works.\n` +
      'If it is real, lower the ceiling with: npm run lint:update -- --confirm-drop, and say so in the pull request.');
  }
}

const over = [];
for (const [file, rules] of Object.entries(current)) {
  for (const [rule, n] of Object.entries(rules)) {
    const max = baseline[file]?.[rule] ?? 0;
    if (n > max) over.push(`${file}  ${rule}: ${n} (ceiling ${max})`);
  }
}

if (update) {
  if (!local.exists && onMain.length > 0) {
    fail(1, `${BASELINE} is missing here but exists on main. Restore it first: git checkout origin/main -- ${BASELINE}`);
  }
  if (over.length > 0 && (local.exists || onMain.length > 0)) {
    fail(1, 'The ceiling can only go down. These are over it and must be fixed first:\n  ' + over.join('\n  '));
  }
  const sorted = {};
  for (const file of Object.keys(current).sort()) {
    sorted[file] = Object.fromEntries(Object.entries(current[file]).sort(([a], [b]) => a.localeCompare(b)));
  }
  mkdirSync(path.join(root, 'checks'), { recursive: true });
  writeFileSync(path.join(root, BASELINE), JSON.stringify(sorted, null, 2) + '\n');
  console.log(`Ceiling written: ${total(sorted)} finding(s) in ${Object.keys(sorted).length} file(s) (was ${total(baseline)}). Commit ${BASELINE}.`);
  process.exit(0);
}

if (over.length > 0) {
  console.error(`The linter found new problems (over the ceiling in ${BASELINE}):`);
  for (const d of diagnostics) {
    if ((current[d.file]?.[d.rule] ?? 0) > (baseline[d.file]?.[d.rule] ?? 0)) {
      console.error(`  ${d.file}${d.line ? `:${d.line}:${d.column}` : ''}  ${d.rule}  ${d.message}`);
    }
  }
  fail(1, '\nPer file and rule:\n  ' + over.join('\n  ') + '\n\nFix them in the code. The ceiling is never raised.');
}

const now = total(current);
const max = total(baseline);
console.log(`Lint ok (${linter}): ${now} old finding(s), ceiling ${max}.${now < max ? ' The ceiling can be lowered: npm run lint:update' : ''}`);

// ---------- helpers ----------

function fail(code, message) {
  console.error(message);
  process.exit(code);
}

function pickLinter() {
  const flag = args.find((a) => a.startsWith('--linter='));
  if (flag) return flag.slice('--linter='.length);
  const has = (re) => spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
    .stdout.split('\n').some((f) => re.test(f.trim()));
  if (existsSync(path.join(root, '.oxlintrc.json')) || has(/^oxlint\.config\.[cm]?[jt]s$/)) return 'oxlint';
  if (has(/^(eslint\.config\.[cm]?[jt]s|\.eslintrc(\.[a-z]+)?)$/)) return 'eslint';
  fail(2, 'No linter configuration found (.oxlintrc.json or eslint.config.*). Set one up with the Forge checks skill.');
}

/** Runs the linter and returns one entry per finding: file (relative, forward slashes), rule, message, line, column. */
function runLinter(name) {
  const rel = (f) => (path.isAbsolute(f) ? path.relative(root, f) : f).replaceAll('\\', '/');
  if (name === 'oxlint') {
    const bin = path.join(root, 'node_modules', 'oxlint', 'bin', 'oxlint');
    if (!existsSync(bin)) fail(2, 'Oxlint is not installed here. Run npm ci first.');
    // Type-aware unless .oxlintrc.json says "typeAware": false (a plain JavaScript project without oxlint-tsgolint).
    // Read as JSON first. Oxlint also allows comments in the file; then fall back to the setting as text.
    let typeAware = true;
    const cfgFile = path.join(root, '.oxlintrc.json');
    if (existsSync(cfgFile)) {
      const text = readFileSync(cfgFile, 'utf8');
      try {
        typeAware = JSON.parse(text)?.options?.typeAware !== false;
      } catch {
        typeAware = !/"typeAware"\s*:\s*false/.test(text);
      }
    }
    const r = spawnSync(process.execPath, [bin, ...(typeAware ? ['--type-aware'] : []), '--report-unused-disable-directives', '-f', 'json'], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    if (r.error) throw r.error;
    // Oxlint: 0 = clean, 1 = findings. Anything else (or a kill signal) means it did not finish.
    if (r.signal || (r.status !== 0 && r.status !== 1)) fail(2, `Oxlint did not finish (exit ${r.status ?? r.signal}), so the result cannot be trusted:
` + r.stderr.slice(0, 2000));
    if (r.stderr.trim() !== '') fail(2, 'Oxlint wrote errors, so the result cannot be trusted:\n' + r.stderr.slice(0, 2000));
    let parsed;
    try {
      parsed = JSON.parse(r.stdout);
    } catch {
      fail(2, 'Oxlint did not return JSON. Output:\n' + r.stdout.slice(0, 2000));
    }
    if (!parsed || !Array.isArray(parsed.diagnostics)) fail(2, 'Oxlint returned JSON without a diagnostics list; the output format may have changed.');
    if (parsed.number_of_files === 0) fail(2, 'Oxlint checked no files. Check ignorePatterns in .oxlintrc.json and that the code is in this folder.');
    return parsed.diagnostics.map((d) => ({
      file: rel(d.filename),
      rule: d.code ?? 'unused-disable-directive',
      message: d.message,
      line: d.labels?.[0]?.span?.line,
      column: d.labels?.[0]?.span?.column,
    }));
  }
  if (name === 'eslint') {
    const bin = path.join(root, 'node_modules', 'eslint', 'bin', 'eslint.js');
    if (!existsSync(bin)) fail(2, 'ESLint is not installed here. Run npm ci first.');
    const r = spawnSync(process.execPath, [bin, '.', '-f', 'json'], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    if (r.error) throw r.error;
    // ESLint: 0 = clean, 1 = findings, 2 = crashed or bad configuration.
    if (r.status !== 0 && r.status !== 1) fail(2, 'ESLint crashed, so the result cannot be trusted:\n' + (r.stderr || r.stdout).slice(0, 2000));
    let parsed;
    try {
      parsed = JSON.parse(r.stdout);
    } catch {
      fail(2, 'ESLint did not return JSON. Output:\n' + r.stdout.slice(0, 2000));
    }
    if (!Array.isArray(parsed)) fail(2, 'ESLint returned JSON that is not a list of files; the output format may have changed.');
    return parsed.flatMap((f) => (f.messages ?? []).map((m) => ({
      file: rel(f.filePath),
      rule: m.ruleId ?? (m.fatal ? 'parse-error' : 'unused-disable-directive'),
      message: m.message,
      line: m.line,
      column: m.column,
    })));
  }
  fail(2, `Unknown linter "${name}". Use --linter=oxlint or --linter=eslint.`);
}

function total(c) {
  return Object.values(c).reduce((s, r) => s + Object.values(r).reduce((a, b) => a + b, 0), 0);
}

function unsafe(c) {
  return Object.values(c).reduce((s, r) => s + Object.entries(r).reduce((a, [k, v]) => a + (k.includes('no-unsafe-') ? v : 0), 0), 0);
}

/** Per file and rule, the lower of the two ceilings. A rule missing on one side counts as 0. */
function lowest(a, b) {
  const out = {};
  for (const [file, rules] of Object.entries(a)) {
    for (const [rule, n] of Object.entries(rules)) {
      const m = Math.min(n, b[file]?.[rule] ?? 0);
      if (m > 0) (out[file] ??= {})[rule] = m;
    }
  }
  return out;
}
