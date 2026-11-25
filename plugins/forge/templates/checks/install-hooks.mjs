// Installs the local check before push (scripts/hooks/pre-push) in the repo's shared hooks folder, so it
// covers every worktree of this repo. From the Forge checks template. Node built-ins only.
// The owner runs it: npm run hooks:install. Agents are not allowed to install git hooks, and must not try.
// It never overwrites a different pre-push hook that is already there.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const MARK = 'forge-pre-push';
// The project folder is the one above scripts/, wherever this is started from. It may be a subfolder of the repo.
const project = fileURLToPath(new URL('..', import.meta.url));
const git = (...a) => execFileSync('git', a, { cwd: project, encoding: 'utf8' }).trim();
const top = git('rev-parse', '--show-toplevel');

// With core.hooksPath set (Husky, lefthook and similar), git does not read the shared hooks folder.
const hooksPath = spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: project, encoding: 'utf8' }).stdout.trim();
if (hooksPath) {
  console.error(`This repo uses its own hooks folder (core.hooksPath = ${hooksPath}). Nothing was changed.\n` +
    `Add the line "npm run --silent check" to the pre-push hook there instead.`);
  process.exit(1);
}

// --git-common-dir is relative to the folder git runs in (cwd: project above).
const common = path.resolve(project, git('rev-parse', '--git-common-dir'));
const target = path.join(common, 'hooks', 'pre-push');
if (existsSync(target) && !readFileSync(target, 'utf8').includes(MARK)) {
  console.error(`There is already a different pre-push hook: ${target}. Nothing was changed. Merge the two by hand.`);
  process.exit(1);
}
const rel = path.relative(top, project).split(path.sep).join('/') || '.';
const hook = readFileSync(path.join(project, 'scripts', 'hooks', 'pre-push'), 'utf8')
  .replace(/\r\n/g, '\n') // sh cannot run a file with Windows line endings
  .replace(/^project_dir=".*?"/m, `project_dir="${rel}"`);
mkdirSync(path.dirname(target), { recursive: true });
writeFileSync(target, hook);
chmodSync(target, 0o755);
console.log(`Check before push installed for every worktree of this repo: ${target}`);
