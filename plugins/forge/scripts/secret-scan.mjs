#!/usr/bin/env node
// Secret scan for git pre-commit. Self-contained (Node built-ins only), so it can be
// copied into .git/hooks next to the pre-commit hook. Never prints a secret value.
//
//   node secret-scan.mjs --staged        scan lines added in the staged changes
//   node secret-scan.mjs <file> [...]    scan whole files
//
// Exit 0: nothing found. Exit 1: findings (commit stopped). A line that contains
// "secret-scan:allow" is skipped, for test fixtures and documentation.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const RULES = [
  { id: 'private-key', re: /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/ },
  { id: 'aws-access-key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: 'github-token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/ },
  { id: 'anthropic-key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}/ },
  { id: 'openai-key', re: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}/ },
  { id: 'slack-token', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { id: 'stripe-live-key', re: /\b[rs]k_live_[A-Za-z0-9]{20,}/ },
  { id: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: 'jwt', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { id: 'bearer-token', re: /\bBearer\s+[A-Za-z0-9._~+/-]{24,}=*/ },
  {
    id: 'password-in-url',
    re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:@/'"]+:([^\s@/'"]{6,})@([^\s/:'"]+)/i,
    // Local development databases and placeholders are not secrets.
    ok: (m) => /^(localhost|127\.0\.0\.1|0\.0\.0\.0|db|postgres|host\.docker\.internal)$/i.test(m[2])
      || isPlaceholder(m[1]),
  },
  {
    id: 'secret-assignment',
    re: /\b(?:api[_-]?key|apikey|secret|client[_-]?secret|access[_-]?key|auth[_-]?token|token|passw(?:or)?d|pwd)["']?\s*[:=]\s*["']([^"'\s]{12,})["']/i,
    ok: (m) => isPlaceholder(m[1]),
  },
];

/** Files that should never be committed, whatever they contain. */
export const FORBIDDEN_FILES = [
  { id: 'env-file', re: /(^|\/)\.env(\.[^/]*)?$/, except: /(^|\/)\.env\.(example|sample|template)$/ },
  { id: 'claude-local-settings', re: /(^|\/)\.claude\/settings\.local\.json$/ },
  { id: 'private-key-file', re: /(^|\/)(id_rsa|id_ed25519|id_ecdsa|id_dsa)$/ },
  { id: 'key-file', re: /\.(pem|key|pfx|p12)$/ },
];

// A placeholder is judged on the WHOLE value, never on a word inside it: a real key that happens to
// contain "test" or "example" is still a key. Clear markers (an environment reference, <...>, %NAME%,
// {{...}}) count wherever they are, because a real secret does not contain them.
const MARKER = /(\$\{|\$\(|\{\{|process\.env|import\.meta\.env|os\.environ|getenv\(|<[^<>]+>|%[A-Za-z_][A-Za-z0-9_]*%)/;
const PLACEHOLDER_WORDS = new Set([
  'your', 'my', 'the', 'a', 'an', 'here', 'goes', 'go', 'value', 'replace', 'with', 'insert', 'put', 'set', 'me', 'this', 'not', 'real', 'todo', 'tbd',
  'placeholder', 'example', 'sample', 'test', 'testing', 'fake', 'dummy', 'mock', 'demo', 'changeme', 'change', 'redacted', 'secret', 'secrets',
  'api', 'key', 'keys', 'token', 'tokens', 'password', 'passwd', 'pass', 'pwd', 'client', 'access', 'auth', 'private', 'public', 'app', 'id',
  'local', 'dev', 'development', 'foo', 'bar', 'baz', 'xxx', 'none', 'null', 'empty', 'default', 'dont', 'use', 'in', 'prod', 'production', 'only', 'please',
]);

export function isPlaceholder(value) {
  if (MARKER.test(value) || /^\$[A-Z_]/.test(value)) return true;
  // Only filler characters: xxxx, ****, ...., ----.
  if (/^[xX*.\-_#]+$/.test(value)) return true;
  // Only placeholder words, separators and short numbers: your-api-key-here, CHANGE_ME, test_token_1, yourApiKeyHere.
  // And at least one word that only a placeholder uses: "Password2024!" or "production2024" are made of
  // ordinary words too, but they can be real passwords.
  const words = value.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+|(?<=[a-z])(?=[0-9])|(?<=[0-9])(?=[a-z])/).filter(Boolean);
  const clear = words.some((w) => CLEAR_WORDS.has(w) || /^x{3,}$/.test(w)) || /change_?me/i.test(value);
  return clear && words.every((w) => PLACEHOLDER_WORDS.has(w) || /^x{3,}$/.test(w) || /^[0-9]{1,4}$/.test(w));
}

const CLEAR_WORDS = new Set(['your', 'example', 'sample', 'placeholder', 'changeme', 'replace', 'insert', 'dummy', 'fake', 'test', 'testing',
  'mock', 'redacted', 'here', 'todo', 'tbd', 'demo']);

/** Returns rule ids that match a line. Never returns the matched value. */
export function scanLine(line) {
  if (line.includes('secret-scan:allow')) return [];
  const hits = [];
  for (const rule of RULES) {
    const m = rule.re.exec(line);
    if (m && !(rule.ok && rule.ok(m))) hits.push(rule.id);
  }
  return hits;
}

export function forbiddenFile(file) {
  const f = file.replace(/\\/g, '/');
  for (const r of FORBIDDEN_FILES) {
    if (r.re.test(f) && !(r.except && r.except.test(f))) return r.id;
  }
  return null;
}

/** Parses `git diff -U0` output into { file, line, text } for added lines. */
export function addedLines(diff) {
  const out = [];
  let file = null;
  let lineNo = 0;
  for (const raw of diff.split('\n')) {
    if (raw.startsWith('+++ ')) {
      const p = raw.slice(4).trim();
      file = p === '/dev/null' ? null : p.replace(/^b\//, '');
      continue;
    }
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw);
    if (h) {
      lineNo = Number(h[1]);
      continue;
    }
    if (file && raw.startsWith('+')) {
      out.push({ file, line: lineNo, text: raw.slice(1) });
      lineNo++;
    }
  }
  return out;
}

function git(args) {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error || r.status !== 0) throw new Error(`git ${args.join(' ')} failed`);
  return r.stdout;
}

export function scanStaged() {
  const findings = [];
  const names = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']).split('\0').filter(Boolean);
  for (const n of names) {
    const id = forbiddenFile(n);
    if (id) findings.push({ file: n, line: 0, rule: id });
  }
  const diff = git(['diff', '--cached', '--no-color', '--no-ext-diff', '-U0', '--diff-filter=ACMR']);
  for (const a of addedLines(diff)) {
    for (const rule of scanLine(a.text)) findings.push({ file: a.file, line: a.line, rule });
  }
  return findings;
}

export function scanFiles(files) {
  const findings = [];
  for (const f of files) {
    let text;
    try {
      text = fs.readFileSync(f, 'utf8');
    } catch {
      continue;
    }
    text.split(/\r?\n/).forEach((t, i) => {
      for (const rule of scanLine(t)) findings.push({ file: f, line: i + 1, rule });
    });
  }
  return findings;
}

function main(argv) {
  let findings;
  try {
    findings = argv.includes('--staged') ? scanStaged() : scanFiles(argv.filter((a) => !a.startsWith('--')));
  } catch (err) {
    process.stderr.write(`secret scan could not run (${err.message}). Commit allowed; CI will scan again.\n`);
    return 0;
  }
  if (!findings.length) return 0;
  process.stderr.write('Commit stopped: possible secrets found. The values are not shown.\n');
  for (const f of findings) {
    process.stderr.write(`  ${f.file}${f.line ? `:${f.line}` : ''}  ${f.rule}\n`);
  }
  process.stderr.write(
    'Move the value to an environment variable or .env (which git ignores), then stage again.\n'
    + 'If a real secret was ever committed or pushed, rotate it. A false alarm on one line can be\n'
    + 'marked with the comment "secret-scan:allow".\n',
  );
  return 1;
}

/** True when this file was started directly. Real paths, so symlinks, junctions and drive-letter case do not matter. */
function startedDirectly() {
  try {
    const norm = (p) => (process.platform === 'win32' ? fs.realpathSync(p).toLowerCase() : fs.realpathSync(p));
    return Boolean(process.argv[1]) && norm(process.argv[1]) === norm(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedDirectly()) {
  process.exit(main(process.argv.slice(2)));
}
