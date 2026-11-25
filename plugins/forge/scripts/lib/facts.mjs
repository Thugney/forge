// Målbare fakta om et repo. Bare lesing, bare Node-innebygde moduler. Brukes av health og onboard.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readJsonSafe, pluginName, pluginRoot } from './project.mjs';
import { isUiFile } from './ui.mjs';

const CODE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.php', '.go', '.cs', '.java', '.kt', '.rb', '.rs', '.swift', '.sql', '.vue', '.svelte']);
const SKIP_DIR = /(^|\/)(node_modules|vendor|dist|build|out|coverage|\.next|\.venv|venv|__pycache__|external|third_party)\//;
const GENERATED = /(\.min\.(js|css)$|\.d\.ts$|\.generated\.|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$)/;
const TEST_FILE = /((^|\/)(tests?|__tests__|specs?|e2e)\/|(^|\/)[^/]*\.tests?\/|\.(test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$|(^|\/)tests\.py$|_test\.(go|py|rb)$|(Tests?|Spec)\.(java|kt|cs)$)/i;
const NOT_PRODUCT = /(^|\/)(fixtures?|examples?|samples?|docs?|templates?|prototypes?)\//i;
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
// Lockfiler som har sitt eget Dependabot-økosystem.
const LOCK_ECO = { 'uv.lock': 'uv', 'bun.lock': 'bun', 'bun.lockb': 'bun' };

export function gitRoot(cwd) {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' });
  if (r.error || r.status !== 0) return null;
  const p = r.stdout.trim();
  return p ? path.resolve(p) : null;
}

function trackedFiles(root) {
  const r = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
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
  const texts = configs.map((f) => read(root, f));
  if (texts.some((t) => /"strict"\s*:\s*true/.test(t))) return true;
  // Strenghet kan komme fra en delt konfigurasjon (extends). Da vet vi ikke.
  if (texts.some((t) => /"extends"\s*:/.test(t) && !/"strict"\s*:\s*false/.test(t))) return 'unknown';
  return false;
}

/** The pre-push hook: 'ours' (installed from this plugin's template, by its marker), 'other' (someone else's), or 'none'. Reads core.hooksPath too. */
function prePushState(root) {
  const cfg = spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: root, encoding: 'utf8' });
  let dir = cfg.status === 0 ? cfg.stdout.trim() : '';
  if (dir) dir = path.resolve(root, dir);
  else {
    const r = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8' });
    if (r.error || r.status !== 0) return 'none';
    dir = path.join(path.resolve(root, r.stdout.trim()), 'hooks');
  }
  let text = '';
  try {
    text = fs.readFileSync(path.join(dir, 'pre-push'), 'utf8');
  } catch {
    return 'none';
  }
  return text.includes(`${pluginName()}-pre-push`) ? 'ours' : 'other';
}

/**
 * Does a workflow start on pushes to branches (not only tags)? Reads only the top-level `on:` trigger, so
 * `push: true` in a Docker step or a release on `push: tags` does not count.
 */
export function onPushToBranches(yaml) {
  const lines = yaml.replace(/\r\n/g, '\n').split('\n').filter((l) => !/^\s*#/.test(l));
  const i = lines.findIndex((l) => /^["']?on["']?\s*:/.test(l));
  if (i === -1) return false;
  const inline = lines[i].replace(/^["']?on["']?\s*:/, '').trim();
  if (inline) return /(^|[\s[,])push([\s\],]|$)/.test(inline);
  // The block under `on:` ends at the next line that is not indented.
  const block = [];
  for (const l of lines.slice(i + 1)) {
    if (l.trim() === '') continue;
    if (!/^\s/.test(l)) break;
    block.push(l);
  }
  const at = block.findIndex((l) => /^\s+push\s*:/.test(l));
  if (at === -1) return false;
  const indent = block[at].match(/^\s*/)[0].length;
  const keys = [];
  for (const l of block.slice(at + 1)) {
    const n = l.match(/^\s*/)[0].length;
    if (n <= indent) break;
    const k = l.trim().match(/^([a-z-]+)\s*:/);
    if (k) keys.push(k[1]);
  }
  // `push:` alone means every push; with only tags filters it is a release workflow.
  return !(keys.length > 0 && keys.every((k) => k === 'tags' || k === 'tags-ignore'));
}

/** Which linter is configured, by its config file. */
function linterName(root, files, pkg) {
  const any = (re) => files.some((f) => re.test(f));
  if (any(/(^|\/)(\.oxlintrc\.json|oxlint\.config\.[cm]?[jt]s)$/)) return 'oxlint';
  if (any(/(^|\/)(eslint\.config\.[cm]?[jt]s|\.eslintrc(\.[a-z]+)?)$/) || Boolean(pkg.eslintConfig)) return 'eslint';
  if (any(/(^|\/)biome\.jsonc?$/)) return 'biome';
  if (any(/(^|\/)\.?ruff\.toml$/) || /\[tool\.ruff/.test(read(root, 'pyproject.toml'))) return 'ruff';
  if (any(/(^|\/)phpstan\.neon(\.dist)?$/)) return 'phpstan';
  if (any(/(^|\/)\.golangci\.ya?ml$/)) return 'golangci-lint';
  return null;
}

function rulesState(root) {
  const name = pluginName();
  const start = `<!-- ${name}:agent-rules:start -->`;
  const end = `<!-- ${name}:agent-rules:end -->`;
  let current = '';
  try {
    current = fs.readFileSync(path.join(pluginRoot(), 'baseline', 'agent-rules.md'), 'utf8').replace(/\r\n/g, '\n').trim();
  } catch {
    current = '';
  }
  for (const rel of ['AGENTS.md', 'CLAUDE.md', path.join('.claude', 'CLAUDE.md')]) {
    const text = read(root, rel).replace(/\r\n/g, '\n');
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

  const fileSet = new Set(files);
  const ecosystems = [];
  for (const f of files) {
    const base = path.posix.basename(f);
    const hit = ECOSYSTEMS.find((e) => e.file === base);
    if (!hit) continue;
    if (f.split('/').length > 3) continue; // høyst to mapper ned
    if (TEST_FILE.test(f) || NOT_PRODUCT.test(f)) continue; // testdata og eksempler er ikke produktet
    const folder = path.posix.dirname(f) === '.' ? '' : path.posix.dirname(f);
    const dir = `/${folder}`;
    const lock = Object.keys(LOCK_ECO).find((l) => fileSet.has(folder ? `${folder}/${l}` : l));
    const eco = lock && ['npm', 'pip'].includes(hit.eco) ? LOCK_ECO[lock] : hit.eco;
    if (!ecosystems.some((e) => e.eco === eco && e.dir === dir)) ecosystems.push({ eco, dir });
  }

  const workflows = files.filter((f) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(f));
  // Kommentarlinjer teller ikke (en utkommentert «# uses:» er ikke i bruk).
  const workflowText = workflows.map((f) => read(root, f)).join('\n').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  if (workflows.length) ecosystems.push({ eco: 'github-actions', dir: '/' });

  const pkg = readJsonSafe(path.join(root, 'package.json')) || {};
  const scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
  const scriptNames = Object.keys(scripts);
  const hasScript = (re) => scriptNames.some((n) => re.test(n));

  const linter = linterName(root, files, pkg);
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
  let escapes = 0;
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
    escapes += (text.match(/(:\s*any\b|\bas\s+any\b|@ts-(ignore|nocheck)\b|eslint-disable|#\s*type:\s*ignore|\b(describe|it|test)\.skip\s*\()/g) || []).length;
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
    ui: { files: files.filter((f) => isUiFile(f) && !NOT_PRODUCT.test(f)).length, design: has('DESIGN.md'), product: has('PRODUCT.md') },
    prTemplate,
    readme: has('README.md'),
    envExample: files.some((f) => /(^|\/)\.env\.example$/.test(f)),
    ecosystems,
    ci: {
      workflows: workflows.length,
      secretScan: /gitleaks|trufflehog|secret-scanning/i.test(workflowText),
      runsTests: /\b(npm (run )?test|pnpm (run )?test|yarn (run )?test|bun (run )?test|deno test|pytest|tox|go test|cargo test|dotnet test|mvn |gradlew? |phpunit|rspec|jest|node --test|vitest|playwright|make test)/i.test(workflowText),
      // Runs on every push, not only on pull requests: spends Actions minutes on a private repo.
      onPush: workflows.some((f) => onPushToBranches(read(root, f))),
      unpinnedActions: (workflowText.match(/uses:\s*[^\s#@]+@(?![0-9a-f]{40}\b)[^\s#]+/g) || []).filter((u) => !/uses:\s*(\.\/|docker:\/\/)/.test(u)).length,
    },
    dependencyUpdates: ['.github/dependabot.yml', '.github/dependabot.yaml', 'renovate.json', 'renovate.json5', '.renovaterc', '.renovaterc.json', '.renovaterc.json5', '.github/renovate.json', '.github/renovate.json5', '.gitlab/renovate.json']
      .some((p) => has(p)) || Boolean(pkg.renovate),
    lockfile: ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb', 'poetry.lock', 'uv.lock', 'Pipfile.lock', 'requirements.txt', 'composer.lock', 'go.sum', 'Cargo.lock', 'Gemfile.lock']
      .filter((l) => files.some((f) => path.posix.basename(f) === l)),
    node: exists(root, 'package.json')
      ? { test: hasScript(/^test/), lint: hasScript(/lint/), typecheck: hasScript(/type-?check|^tsc$/) || /tsc\b/.test(Object.values(scripts).join(' ')) }
      : null,
    linter,
    lintConfig: linter !== null,
    checks: {
      script: hasScript(/^check$/),
      lintBaseline: has('checks/lint-baseline.json'),
      sizeBaseline: has('checks/size-baseline.json'),
      prePush: prePushState(root),
      installer: has('scripts/install-hooks.mjs'),
    },
    tsStrict: tsStrict(root, files),
    size: {
      codeFiles: code.length,
      capped: code.length >= MAX_FILES,
      lines,
      testFiles,
      todos,
      escapes,
      bigFiles: sizes.filter((s) => s.lines > BIG_FILE_LINES).length,
      largest: sizes.slice(0, 5),
    },
  };
}
