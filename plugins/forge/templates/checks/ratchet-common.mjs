// Shared by lint-ratchet.mjs and size-ratchet.mjs. From the Forge checks template. Node built-ins only.
// The ceiling stored on main always applies as well as the local file, so editing or deleting the local
// file cannot raise it. Every main-like ref that exists is read, and the lowest number wins.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** Refs that hold the agreed ceiling: the pull request's base in CI, origin's default branch, main and master. */
export function mainRefs(root) {
  const refs = [];
  if (process.env.GITHUB_BASE_REF) refs.push(`origin/${process.env.GITHUB_BASE_REF}`);
  const head = spawnSync('git', ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'], { cwd: root, encoding: 'utf8' });
  if (head.status === 0 && head.stdout.trim()) refs.push(head.stdout.trim());
  refs.push('origin/main', 'main', 'origin/master', 'master');
  return [...new Set(refs)];
}

/** The ceiling file as stored on each main-like ref that has it. Empty list the first time. */
export function ceilingsOnMain(root, rel) {
  const out = [];
  for (const ref of mainRefs(root)) {
    // './' makes git read the path from the project folder, so a project in a subfolder of the repo works too.
    const r = spawnSync('git', ['show', `${ref}:./${rel}`], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0 || r.stdout.trim() === '') continue;
    try {
      out.push(JSON.parse(r.stdout));
    } catch {
      console.error(`The ceiling ${rel} on ${ref} is not valid JSON, so it cannot be checked. Fix it on ${ref}.`);
      process.exit(2);
    }
  }
  return out;
}

export function readLocal(root, rel) {
  const file = path.join(root, rel);
  if (!existsSync(file)) return { exists: false, data: {} };
  return { exists: true, data: JSON.parse(readFileSync(file, 'utf8')) };
}
