// Installs the local check before push (scripts/hooks/pre-push) in the repo's shared hooks folder, so it
// covers every worktree of this repo. From the Forge checks template. Node built-ins only.
// The owner runs it: npm run hooks:install. Agents are not allowed to install git hooks, and must not try.
// It never overwrites a different pre-push hook that is already there.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const MARK = 'forge-pre-push';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const top = git('rev-parse', '--show-toplevel');

// With core.hooksPath set (Husky, lefthook and similar), git does not read the shared hooks folder.
const hooksPath = spawnSync('git', ['config', '--get', 'core.hooksPath'], { encoding: 'utf8' }).stdout.trim();
if (hooksPath) {
  console.error(`This repo uses its own hooks folder (core.hooksPath = ${hooksPath}). Nothing was changed.\n` +
    `Add the line "npm run --silent check" to the pre-push hook there instead.`);
  process.exit(1);
}

const common = path.resolve(top, git('rev-parse', '--git-common-dir'));
const target = path.join(common, 'hooks', 'pre-push');
if (existsSync(target) && !readFileSync(target, 'utf8').includes(MARK)) {
  console.error(`There is already a different pre-push hook: ${target}. Nothing was changed. Merge the two by hand.`);
  process.exit(1);
}
mkdirSync(path.dirname(target), { recursive: true });
copyFileSync(path.join(top, 'scripts', 'hooks', 'pre-push'), target);
chmodSync(target, 0o755);
console.log(`Check before push installed for every worktree of this repo: ${target}`);
