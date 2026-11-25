// Big files must not grow. From the Forge checks template. Node built-ins only.
// A code file over LIMIT lines slows agents down and hides duplicated code. Files that were already over the
// limit stand with their line count in checks/size-baseline.json, and that ceiling can only go down:
//   npm run check:size                 fails when a listed file gets longer, or a new file goes over LIMIT lines
//   npm run check:size -- --update     lowers the numbers after a file is split up (never raises them)
// The ceiling stored on main applies as well, so editing or deleting the local file cannot raise it.
// Renaming or moving a big file makes it a new file: it must then be under LIMIT lines (split it while moving).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ceilingsOnMain, readLocal } from './ratchet-common.mjs';

// ---- Settings for this project. Changing them is a decision: say why in the pull request. ----
const LIMIT = 500;
const CODE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|vue|svelte|astro|py|php|go|rb|cs|java|kt|rs|swift)$/i;
// Language resources (texts) grow with every new text, generated and vendored code is not written by hand,
// and migrations are history that must not be split. Add the project's own text files here.
const EXEMPT = [
  /(^|\/)(node_modules|vendor|dist|build|out|coverage|\.next)\//,
  /(^|\/)(i18n|locales?|lang|translations|messages)\//i,
  /(^|\/)i18n[^/]*\.[a-z]+$/i,
  /(^|\/)migrations?\//i,
  /\.d\.ts$/,
  /\.min\.js$/,
  /\.generated\./,
];
// ------------------------------------------------------------------------------------------------

const BASELINE = 'checks/size-baseline.json';
const root = fileURLToPath(new URL('..', import.meta.url));
const update = process.argv.includes('--update');

// quotePath=false and -z: names with spaces or non-ASCII letters (æ, ø, å) come out as they are.
const files = execFileSync('git', ['-c', 'core.quotePath=false', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
  .split('\0')
  .filter((f) => f && CODE.test(f) && !EXEMPT.some((r) => r.test(f)))
  .filter((f) => {
    const full = path.join(root, f);
    return existsSync(full) && statSync(full).isFile();
  });

/** Lines the way an editor counts them: a trailing newline does not add a line. */
function lines(f) {
  const text = readFileSync(path.join(root, f), 'utf8');
  if (text === '') return 0;
  const n = text.split('\n').length;
  return text.endsWith('\n') ? n - 1 : n;
}

const local = readLocal(root, BASELINE);
const onMain = ceilingsOnMain(root, BASELINE);
// A file listed on main but not locally gets LIMIT, so deleting a line from the local file cannot raise it.
const baseline = Object.fromEntries(
  Object.entries(local.data).map(([f, n]) => [f, Math.min(n, ...onMain.map((m) => m[f] ?? LIMIT))]),
);

const problems = [];
const next = {};
for (const f of files.sort()) {
  const n = lines(f);
  const max = baseline[f] ?? LIMIT;
  if (n > max) problems.push(`${f}: ${n} lines (ceiling ${max})`);
  if (n > LIMIT) next[f] = Math.min(n, baseline[f] ?? n);
}

if (update) {
  if (!local.exists && onMain.length > 0) {
    console.error(`${BASELINE} is missing here but exists on main. Restore it first: git checkout origin/main -- ${BASELINE}`);
    process.exit(1);
  }
  if (problems.length > 0 && (local.exists || onMain.length > 0)) {
    console.error('The ceiling can only go down. These files are too long:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  mkdirSync(path.join(root, 'checks'), { recursive: true });
  writeFileSync(path.join(root, BASELINE), JSON.stringify(next, null, 2) + '\n');
  console.log(`Ceiling written for ${Object.keys(next).length} file(s) over ${LIMIT} lines. Commit ${BASELINE}.`);
  process.exit(0);
}

if (problems.length > 0) {
  console.error(`Files that are too long (limit ${LIMIT} lines, or the ceiling in ${BASELINE}):`);
  for (const p of problems) console.error('  ' + p);
  console.error('\nSplit the file, or move the new code to a file of its own. The ceiling is never raised.');
  process.exit(1);
}
console.log(`File size ok: ${Object.keys(baseline).length} old big file(s), none has grown.`);
