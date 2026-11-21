// Målbare fakta om et repo. Bare lesing, bare Node-innebygde moduler. Brukes av health og onboard.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readJsonSafe, pluginName, pluginRoot } from './project.mjs';

const CODE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.php', '.go', '.cs', '.java', '.kt', '.rb', '.rs', '.swift', '.sql', '.vue', '.svelte']);
const SKIP_DIR = /(^|\/)(node_modules|vendor|dist|build|out|coverage|\.next|\.venv|venv|__pycache__|external|third_party)\//;
const GENERATED = /(\.min\.(js|css)$|\.d\.ts$|\.generated\.|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$)/;
const TEST_FILE = /((^|\/)(tests?|__tests__|spec|e2e)\/|\.(test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$|_test\.(go|py)$)/i;
const MAX_FILES = 6000;
const MAX_BYTES = 1024 * 1024;
export const BIG_FILE_LINES = 500;

const ECOSYSTEMS = [
  { file: 'package.json', eco: 'npm' },
  { file: 'pyproject.toml', eco: 'pip' },
  { file: 'requirements.txt', eco: 'pip' },
  { file: 'composer.json', eco: 'composer' },
  { file: 'go.mod', eco: 'gomod' },
  { file: 'Cargo.toml', eco: 'cargo' },
  { file: 'Gemfile', eco: 'bundler' },
  { file: 'Dockerfile', eco: 'docker' },
];

export function gitRoot(cwd) {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' });
  if (r.error || r.status !== 0) return null;
  const p = r.stdout.trim();
  return p ? path.resolve(p) : null;
}

function trackedFiles(root) {
  const r = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error || r.status !== 0) return [];
  return r.stdout.split('\0').filter(Boolean);
}

const exists = (root, rel) => fs.existsSync(path.join(root, rel));
const read = (root, rel) => {
  try {
    return fs.readFileSync(path.join(root, rel), 'utf8');
  } catch {
    return '';
  }
};

/** tsconfig kan ha kommentarer; vi leter bare etter "strict": true. */
function tsStrict(root, files) {
  const configs = files.filter((f) => /(^|\/)tsconfig(\.[a-z]+)?\.json$/.test(f) && !SKIP_DIR.test(f));
  if (!configs.length) return null;
  return configs.some((f) => /"strict"\s*:\s*true/.test(read(root, f)));
}

function rulesState(root) {
  const name = pluginName();
  const start = `<!-- ${name}:agent-rules:start -->`;
  const end = `<!-- ${name}:agent-rules:end -->`;
  let current = '';
  try {
    current = fs.readFileSync(path.join(pluginRoot(), 'baseline', 'agent-rules.md'), 'utf8').trim();
  } catch {
    current = '';
  }
  for (const rel of ['AGENTS.md', 'CLAUDE.md', path.join('.claude', 'CLAUDE.md')]) {
    const text = read(root, rel);
    const a = text.indexOf(start);
    const b = text.indexOf(end);
    if (a === -1 || b === -1 || b < a) continue;
    const body = text.slice(a + start.length, b).trim();
    return { file: rel.split(path.sep).join('/'), current: Boolean(current) && body === current };
  }
  return { file: null, current: false };
}

/** Samler fakta. Kaster aldri; mangler noe, blir verdien tom eller null. */
export function collectFacts(root) {
  const all = trackedFiles(root);
  const files = all.filter((f) => !SKIP_DIR.test(`${f}`));
  const lower = new Set(all.map((f) => f.toLowerCase()));
  const has = (rel) => lower.has(rel.toLowerCase()) || exists(root, rel);

  const ecosystems = [];
  for (const f of files) {
    const base = path.posix.basename(f);
    const hit = ECOSYSTEMS.find((e) => e.file === base);
    if (!hit) continue;
    if (f.split('/').length > 3) continue; // høyst to mapper ned
    const dir = `/${path.posix.dirname(f) === '.' ? '' : path.posix.dirname(f)}`;
    if (!ecosystems.some((e) => e.eco === hit.eco && e.dir === dir)) ecosystems.push({ eco: hit.eco, dir });
  }

  const workflows = files.filter((f) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(f));
  const workflowText = workflows.map((f) => read(root, f)).join('\n');
  if (workflows.length) ecosystems.push({ eco: 'github-actions', dir: '/' });

  const pkg = readJsonSafe(path.join(root, 'package.json')) || {};
  const scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
  const scriptNames = Object.keys(scripts);
  const hasScript = (re) => scriptNames.some((n) => re.test(n));

  const decisions = files.filter((f) => /^docs\/decisions\/\d{4}-[^/]+\.md$/.test(f) && !/^docs\/decisions\/0000-/.test(f));
  const onDisk = (() => {
    try {
      return fs.readdirSync(path.join(root, 'docs', 'decisions')).filter((f) => /^\d{4}-.+\.md$/.test(f) && !f.startsWith('0000-'));
    } catch {
      return [];
    }
  })();

  // Størrelse og form
  const code = files.filter((f) => CODE_EXT.has(path.posix.extname(f).toLowerCase()) && !GENERATED.test(f)).slice(0, MAX_FILES);
  let lines = 0;
  let todos = 0;
  const sizes = [];
  let testFiles = 0;
  for (const f of code) {
    if (TEST_FILE.test(f)) testFiles++;
    let text;
    try {
      const st = fs.statSync(path.join(root, f));
      if (!st.isFile() || st.size > MAX_BYTES) continue;
      text = fs.readFileSync(path.join(root, f), 'utf8');
    } catch {
      continue;
    }
    const n = text.split('\n').length;
    lines += n;
    todos += (text.match(/\b(TODO|FIXME|HACK|XXX)\b/g) || []).length;
    // Migrasjoner er historikk som ikke skal endres; de teller ikke som «store filer».
    if (!TEST_FILE.test(f) && !/(^|\/)migrations?\//i.test(f)) sizes.push({ file: f, lines: n });
  }
  sizes.sort((a, b) => b.lines - a.lines);

  const prTemplate = ['.github/pull_request_template.md', 'pull_request_template.md', 'docs/pull_request_template.md']
    .some((p) => has(p)) || files.some((f) => /^\.github\/PULL_REQUEST_TEMPLATE\//i.test(f));

  return {
    root,
    enrolled: exists(root, 'forge.json'),
    rules: rulesState(root),
    glossary: has('GLOSSARY.md'),
    decisions: Math.max(decisions.length, onDisk.length),
    decisionsFolder: exists(root, path.join('docs', 'decisions')),
    standards: has('docs/engineering/standards.md'),
    prTemplate,
    readme: has('README.md'),
    envExample: files.some((f) => /(^|\/)\.env\.example$/.test(f)),
    ecosystems,
    ci: {
      workflows: workflows.length,
      secretScan: /gitleaks|trufflehog|secret-scanning/i.test(workflowText),
      runsTests: /\b(npm (run )?test|npm run test|pnpm (run )?test|yarn test|pytest|go test|phpunit|node --test|vitest|playwright)\b/i.test(workflowText),
      unpinnedActions: (workflowText.match(/uses:\s*[^\s#@]+@(?![0-9a-f]{40}\b)[^\s#]+/g) || []).filter((u) => !/uses:\s*\.\//.test(u)).length,
    },
    dependencyUpdates: has('.github/dependabot.yml') || has('.github/dependabot.yaml') || has('renovate.json') || has('.github/renovate.json') || has('.renovaterc.json'),
    lockfile: ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'poetry.lock', 'uv.lock', 'composer.lock', 'go.sum', 'Cargo.lock']
      .filter((l) => files.some((f) => path.posix.basename(f) === l)),
    node: exists(root, 'package.json')
      ? { test: hasScript(/^test/), lint: hasScript(/lint/), typecheck: hasScript(/type-?check|^tsc$/) || /tsc\b/.test(Object.values(scripts).join(' ')) }
      : null,
    tsStrict: tsStrict(root, files),
    size: {
      codeFiles: code.length,
      capped: code.length >= MAX_FILES,
      lines,
      testFiles,
      todos,
      bigFiles: sizes.filter((s) => s.lines > BIG_FILE_LINES).length,
      largest: sizes.slice(0, 5),
    },
  };
}
