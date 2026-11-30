// Viser spec-køen: alle specer med status, og hvilke godkjente specer neste bygge-runde tar, i bølger.
// Bare leser. Brukes av skill `spec` og `build`, og eieren kan kjøre den selv.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitRoot } from './lib/facts.mjs';
import { listSpecs, buildQueue, formatQueue, findCandidates } from './lib/specs.mjs';

export function run(argv, { cwd = process.cwd() } = {}) {
  const json = argv.includes('--json');
  const target = argv.find((a) => !a.startsWith('--'));
  const start = path.resolve(cwd, target || process.env.CLAUDE_PROJECT_DIR || '.');
  const root = gitRoot(start) || start;
  const specs = listSpecs(root);
  const queue = buildQueue(specs);
  const candidates = findCandidates(root, specs);
  if (json) {
    const slim = (s) => ({ id: s.id, file: s.file, title: s.title, status: s.status, dependsOn: s.dependsOn, oneWay: s.oneWay, tidy: s.tidy });
    return {
      code: 0,
      text: JSON.stringify({
        root,
        specs: specs.map(slim),
        waves: queue.waves.map((w) => w.map(slim)),
        waiting: queue.waiting.map((s) => ({ ...slim(s), reason: s.reason })),
        counts: queue.counts,
        candidates,
      }, null, 2),
    };
  }
  return { code: 0, text: `Spec queue in ${root}\n\n${formatQueue(specs, queue, candidates)}` };
}

function startedDirectly() {
  try {
    const norm = (p) => (process.platform === 'win32' ? fs.realpathSync(p).toLowerCase() : fs.realpathSync(p));
    return Boolean(process.argv[1]) && norm(process.argv[1]) === norm(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedDirectly()) {
  try {
    const r = run(process.argv.slice(2));
    process.stdout.write(`${r.text}\n`);
    process.exit(r.code);
  } catch (err) {
    process.stderr.write(`spec-queue failed: ${err && err.message ? err.message : err}\n`);
    process.exit(1);
  }
}
