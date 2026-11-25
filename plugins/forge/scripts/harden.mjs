#!/usr/bin/env node
// Safe-by-default setup for AI coding agents: audit and apply the baseline in
// plugins/<name>/baseline to the user's Claude Code settings and to git repos.
//
//   node harden.mjs check [--user] [--strict] [repo ...]   show what is missing; changes nothing
//   node harden.mjs apply [--user] [--strict] [--no-ci] [repo ...]
//   node harden.mjs keys [file | -]                        audit an authorized_keys file
//
// Without repo arguments, check and apply use the current folder if it is a git repo.
// Zero dependencies. Never prints secret values. Never commits, untracks or deletes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pluginRoot, pluginName } from './lib/project.mjs';
import { scanLine, forbiddenFile } from './secret-scan.mjs';
import { endState } from './lib/harden-state.mjs';

const HOOK_MARKER = 'agent-secret-scan';
const IGNORE_SAMPLES = ['.env', '.env.local', '.claude/settings.local.json', 'server.pem', 'id_rsa'];

// ---------- small helpers ----------

const lines = [];
const say = (tag, text) => lines.push(`[${tag}] ${text}`);
const head = (text) => lines.push('', text);

function baselineDir() {
  return path.join(pluginRoot(), 'baseline');
}

function readBaseline(rel) {
  return fs.readFileSync(path.join(baselineDir(), rel), 'utf8');
}

function readBaselineJson(rel) {
  return JSON.parse(readBaseline(rel));
}

/** { exists, value, invalid } without throwing. */
function readJsonFile(file) {
  if (!fs.existsSync(file)) return { exists: false, value: null, invalid: false };
  try {
    return { exists: true, value: JSON.parse(fs.readFileSync(file, 'utf8')), invalid: false };
  } catch {
    return { exists: true, value: null, invalid: true };
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

/** After apply: read the file back and check that the baseline is really there. */
function readBack(file, baseline, label) {
  const back = readJsonFile(file);
  if (back.invalid || !back.exists || mergeSettings(back.value || {}, baseline).added.length) {
    say('fail', `${label} was written, but the baseline is not there when read back.`);
  }
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function git(cwd, args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { ok: !r.error && r.status === 0, out: r.stdout || '', status: r.status };
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/**
 * Merges baseline into existing. Arrays are unioned, objects merged, and for
 * plain values the existing value wins (reported as a conflict).
 */
export function mergeSettings(existing, baseline, prefix = '') {
  const result = isObj(existing) ? { ...existing } : {};
  const added = [];
  const conflicts = [];
  for (const [k, bv] of Object.entries(baseline)) {
    const key = prefix ? `${prefix}.${k}` : k;
    const ev = result[k];
    if (Array.isArray(bv)) {
      const cur = Array.isArray(ev) ? [...ev] : [];
      for (const item of bv) {
        if (!cur.includes(item)) {
          cur.push(item);
          added.push(`${key}: ${item}`);
        }
      }
      result[k] = cur;
    } else if (isObj(bv)) {
      const sub = mergeSettings(isObj(ev) ? ev : {}, bv, key);
      result[k] = sub.result;
      added.push(...sub.added);
      conflicts.push(...sub.conflicts);
    } else if (ev === undefined) {
      result[k] = bv;
      if (k !== '$schema') added.push(`${key} = ${JSON.stringify(bv)}`);
    } else if (ev !== bv) {
      conflicts.push(`${key} is ${JSON.stringify(ev)} (baseline: ${JSON.stringify(bv)}). Kept yours.`);
    }
  }
  return { result, added, conflicts };
}

/** Risky values in one settings object. Never includes the rule text of a secret. */
export function settingsRisks(settings, label) {
  const risks = [];
  if (!isObj(settings)) return risks;
  const perms = isObj(settings.permissions) ? settings.permissions : {};
  if (perms.defaultMode === 'bypassPermissions') {
    risks.push(`${label}: default mode is bypassPermissions (agent acts without asking).`);
  }
  if (settings.skipDangerousModePermissionPrompt === true) {
    risks.push(`${label}: the warning before bypass mode is switched off.`);
  }
  if (settings.enableAllProjectMcpServers === true) {
    risks.push(`${label}: every MCP server a repo lists is approved automatically.`);
  }
  const allow = Array.isArray(perms.allow) ? perms.allow : [];
  for (const rule of allow) {
    if (typeof rule !== 'string') continue;
    if (['Bash', 'Bash(*)', 'Bash(:*)', 'PowerShell', 'PowerShell(*)'].includes(rule.trim())) {
      risks.push(`${label}: "${rule}" allows every shell command without asking.`);
    }
  }
  allow.forEach((rule, i) => {
    if (typeof rule !== 'string') return;
    const hits = scanLine(rule);
    if (hits.length) {
      risks.push(`${label}: allow rule #${i + 1} looks like it contains a secret (${hits.join(', ')}). Remove that rule and rotate the secret.`);
    }
  });
  return risks;
}

/** Inserts or replaces a marked block. */
export function upsertBlock(original, body, name) {
  // Windows checkouts often use CRLF. Compare and build with LF, then write back in the file's own line ending.
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  const text = original.replace(/\r\n/g, '\n');
  const start = `<!-- ${name}:agent-rules:start -->`;
  const end = `<!-- ${name}:agent-rules:end -->`;
  const block = `${start}\n${body.replace(/\r\n/g, '\n').trim()}\n${end}`;
  const i = text.indexOf(start);
  const j = text.indexOf(end);
  let next;
  if (i !== -1 && j > i) next = text.slice(0, i) + block + text.slice(j + end.length);
  else {
    const sep = text.length === 0 ? '' : text.endsWith('\n\n') ? '' : text.endsWith('\n') ? '\n' : '\n\n';
    next = `${text}${sep}${block}\n`;
  }
  if (next === text) return original;
  return eol === '\n' ? next : next.replace(/\n/g, '\r\n');
}

/** Groups "key: item" entries so long rule lists show as one line with a count. */
export function summarize(added) {
  const groups = new Map();
  const out = [];
  for (const a of added) {
    const m = /^([^:=]+): (.*)$/.exec(a);
    if (!m) {
      out.push(a);
      continue;
    }
    if (!groups.has(m[1])) {
      groups.set(m[1], []);
      out.push({ key: m[1] });
    }
    groups.get(m[1]).push(m[2]);
  }
  return out.map((o) => {
    if (typeof o === 'string') return o;
    const items = groups.get(o.key);
    const shown = items.slice(0, 3).join(', ');
    return `${o.key}: ${items.length} rule(s): ${shown}${items.length > 3 ? ', ...' : ''}`;
  });
}

function hasBlock(text, name) {
  return text.includes(`<!-- ${name}:agent-rules:start -->`);
}

function userBaseline(strict) {
  const base = readBaselineJson('claude/user-settings.json');
  return strict ? mergeSettings(base, readBaselineJson('claude/user-settings.strict.json')).result : base;
}

// ---------- user level ----------

function sshKeyInfo(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  if (!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)) return null;
  if (/ENCRYPTED/.test(text)) return { encrypted: true };
  const m = /-----BEGIN OPENSSH PRIVATE KEY-----([\s\S]*?)-----END/.exec(text); // secret-scan:allow (pattern, not a key)
  if (m) {
    try {
      const buf = Buffer.from(m[1].replace(/\s+/g, ''), 'base64');
      const magic = 'openssh-key-v1\0';
      if (buf.subarray(0, magic.length).toString('latin1') === magic) {
        const len = buf.readUInt32BE(magic.length);
        const cipher = buf.subarray(magic.length + 4, magic.length + 4 + len).toString('latin1');
        return { encrypted: cipher !== 'none' };
      }
    } catch {
      // fall through
    }
  }
  return { encrypted: false };
}

function auditUser(home, strict, apply) {
  const name = pluginName();
  head(`User settings (${path.join(home, '.claude')})`);
  const settingsFile = path.join(home, '.claude', 'settings.json');
  const cur = readJsonFile(settingsFile);
  if (cur.invalid) {
    say('fail', `${settingsFile} is not valid JSON. Fix it by hand first; nothing was changed.`);
  } else {
    const { result, added, conflicts } = mergeSettings(cur.value || {}, userBaseline(strict));
    for (const r of settingsRisks(cur.value, 'settings.json')) say('risk', r);
    for (const c of conflicts) say('conflict', c);
    if (!added.length) {
      say('ok', 'settings.json has the baseline.');
    } else if (apply) {
      if (cur.exists) {
        const bak = `${settingsFile}.bak-${stamp()}`;
        fs.copyFileSync(settingsFile, bak);
        say('info', `Backup: ${bak}`);
      }
      writeJson(settingsFile, result);
      say('done', `settings.json: added ${added.length} setting(s).`);
      readBack(settingsFile, userBaseline(strict), 'settings.json');
    } else {
      say('fix', `settings.json is missing ${added.length} baseline setting(s):`);
      for (const a of summarize(added)) lines.push(`         ${a}`);
    }
  }

  // Global rule files: Claude Code always; Codex only when it is installed (~/.codex exists).
  const ruleFiles = [{ file: path.join(home, '.claude', 'CLAUDE.md'), label: 'Global CLAUDE.md (~/.claude/CLAUDE.md)', tool: 'Claude Code' }];
  if (fs.existsSync(path.join(home, '.codex'))) {
    ruleFiles.push({ file: path.join(home, '.codex', 'AGENTS.md'), label: 'Global Codex AGENTS.md (~/.codex/AGENTS.md)', tool: 'Codex' });
  }
  for (const { file: mdFile, label, tool } of ruleFiles) {
    const md = fs.existsSync(mdFile) ? fs.readFileSync(mdFile, 'utf8') : '';
    if (apply) {
      fs.mkdirSync(path.dirname(mdFile), { recursive: true });
      const next = upsertBlock(md, readBaseline('agent-rules.md'), name);
      if (next !== md) {
        fs.writeFileSync(mdFile, next);
        say('done', `${label}: agent safety rules added or updated.`);
      } else say('ok', `${label} has the current agent safety rules.`);
    } else if (hasBlock(md, name)) {
      if (upsertBlock(md, readBaseline('agent-rules.md'), name) === md) say('ok', `${label} has the current agent rules.`);
      else say('fix', `${label} has an older version of the agent rules. apply --user updates them in place.`);
    } else {
      say('fix', `${label} has no agent safety rules. Every ${tool} session reads this file.`);
    }
  }

  // Third-party extensions: plugins and MCP servers. Names only, never env values.
  const plugins = isObj(cur.value?.enabledPlugins)
    ? Object.entries(cur.value.enabledPlugins).filter(([, v]) => v).map(([k]) => k) : [];
  say('info', plugins.length ? `Enabled plugins: ${plugins.join(', ')}. Keep only ones you trust.` : 'No plugins enabled in settings.json.');
  const cj = readJsonFile(path.join(home, '.claude.json'));
  if (cj.value) {
    const servers = [];
    let secretLooking = 0;
    const collect = (obj, where) => {
      if (!isObj(obj)) return;
      for (const [n, cfg] of Object.entries(obj)) {
        const kind = isObj(cfg) && cfg.url ? 'url' : 'command';
        servers.push(`${n} (${kind}${where ? `, ${where}` : ''})`);
        if (isObj(cfg) && isObj(cfg.env)) {
          for (const v of Object.values(cfg.env)) if (typeof v === 'string' && v.length >= 16 && !v.startsWith('$')) secretLooking++;
        }
      }
    };
    collect(cj.value.mcpServers, '');
    if (isObj(cj.value.projects)) {
      for (const [p, pc] of Object.entries(cj.value.projects)) collect(pc && pc.mcpServers, path.basename(p));
    }
    say('info', servers.length ? `MCP servers: ${servers.join(', ')}. Each one can see what you send it.` : 'No MCP servers in ~/.claude.json.');
    if (secretLooking) {
      say('info', `${secretLooking} MCP setting(s) hold a literal key in ~/.claude.json. That is normal on your own PC, but never copy this file into a repo or share it.`);
    }
  }

  // SSH keys on this machine.
  const sshDir = path.join(home, '.ssh');
  if (fs.existsSync(sshDir)) {
    const before = lines.length;
    head(`SSH keys (${sshDir})`);
    const mark = lines.length;
    for (const f of fs.readdirSync(sshDir)) {
      const full = path.join(sshDir, f);
      if (f.endsWith('.pub') || !fs.statSync(full).isFile()) continue;
      const info = sshKeyInfo(full);
      if (!info) continue;
      if (info.encrypted) say('ok', `${f}: private key with a passphrase.`);
      else say('info', `${f}: private key without a passphrase. Anyone who copies this file can use it. Consider ssh-keygen -p -f "${full}".`);
    }
    if (lines.length === mark) lines.length = before;
    const ak = path.join(sshDir, 'authorized_keys');
    if (fs.existsSync(ak)) auditKeys(fs.readFileSync(ak, 'utf8'), ak);
  }
}

// ---------- repo level ----------

function hookIsCurrent(hooksDir) {
  const same = (a, b) => fs.existsSync(a) && fs.readFileSync(a, 'utf8') === fs.readFileSync(b, 'utf8');
  return same(path.join(hooksDir, 'pre-commit'), path.join(baselineDir(), 'git-hooks', 'pre-commit'))
    && same(path.join(hooksDir, `${HOOK_MARKER}.mjs`), path.join(pluginRoot(), 'scripts', 'secret-scan.mjs'));
}

function auditRepo(repoArg, apply, noCi) {
  const name = pluginName();
  const top = git(repoArg, ['rev-parse', '--show-toplevel']);
  if (!top.ok) {
    head(`Repo ${repoArg}`);
    say('fail', 'Not a git repo. Skipped.');
    return;
  }
  const root = path.resolve(top.out.trim());
  head(`Repo ${root}`);

  // Files that must never be tracked.
  const tracked = git(root, ['ls-files', '-z']).out.split('\0').filter(Boolean);
  let trackedBad = 0;
  for (const f of tracked) {
    const id = forbiddenFile(f);
    if (!id) continue;
    trackedBad++;
    say('risk', `${f} is tracked by git (${id}). Untrack it with: git rm --cached "${f}". If it ever held a real secret, rotate that secret; it stays in git history.`);
  }
  if (!trackedBad) say('ok', 'No .env files, keys or settings.local.json tracked by git.');

  // Settings files in the repo.
  const localSettings = path.join(root, '.claude', 'settings.local.json');
  const local = readJsonFile(localSettings);
  if (local.invalid) say('risk', '.claude/settings.local.json is not valid JSON.');
  for (const r of settingsRisks(local.value, '.claude/settings.local.json')) say('risk', r);

  const projFile = path.join(root, '.claude', 'settings.json');
  const proj = readJsonFile(projFile);
  if (proj.invalid) {
    say('fail', '.claude/settings.json is not valid JSON. Nothing was changed.');
  } else {
    for (const r of settingsRisks(proj.value, '.claude/settings.json')) say('risk', r);
    const { result, added, conflicts } = mergeSettings(proj.value || {}, readBaselineJson('claude/project-settings.json'));
    for (const c of conflicts) say('conflict', `.claude/settings.json: ${c}`);
    if (!added.length) say('ok', '.claude/settings.json has the baseline.');
    else if (apply) {
      writeJson(projFile, result);
      say('done', `.claude/settings.json: added ${added.length} rule(s).`);
      readBack(projFile, readBaselineJson('claude/project-settings.json'), '.claude/settings.json');
    } else say('fix', `.claude/settings.json is missing ${added.length} baseline rule(s) (secret files and force-push).`);
  }

  // .gitignore
  const notIgnored = IGNORE_SAMPLES.filter((p) => git(root, ['check-ignore', '-q', '--no-index', p]).status !== 0);
  if (!notIgnored.length) say('ok', '.gitignore covers secrets and settings.local.json.');
  else if (apply) {
    const gi = path.join(root, '.gitignore');
    const text = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
    const sep = text === '' || text.endsWith('\n') ? '' : '\n';
    fs.writeFileSync(gi, `${text}${sep}${text ? '\n' : ''}${readBaseline('gitignore.txt')}`);
    say('done', `.gitignore: added the secrets block (was missing ${notIgnored.join(', ')}).`);
  } else say('fix', `.gitignore does not cover: ${notIgnored.join(', ')}.`);

  // pre-commit secret scan
  const hooksPath = git(root, ['config', '--get', 'core.hooksPath']);
  if (hooksPath.ok && hooksPath.out.trim()) {
    say('left', `This repo uses its own hooks folder (${hooksPath.out.trim()}). Add the secret scan there by hand.`);
  } else {
    const hooksDir = path.resolve(root, git(root, ['rev-parse', '--git-path', 'hooks']).out.trim());
    const pre = path.join(hooksDir, 'pre-commit');
    const existing = fs.existsSync(pre) ? fs.readFileSync(pre, 'utf8') : null;
    if (existing !== null && !existing.includes(HOOK_MARKER)) {
      say('left', 'A different pre-commit hook exists. Left it alone; secret scan not installed.');
    } else if (apply && hookIsCurrent(hooksDir)) {
      say('ok', 'pre-commit secret scan is installed and current.');
    } else if (apply) {
      fs.mkdirSync(hooksDir, { recursive: true });
      fs.copyFileSync(path.join(baselineDir(), 'git-hooks', 'pre-commit'), pre);
      fs.copyFileSync(path.join(pluginRoot(), 'scripts', 'secret-scan.mjs'), path.join(hooksDir, `${HOOK_MARKER}.mjs`));
      try {
        fs.chmodSync(pre, 0o755);
      } catch {
        // Windows: Git for Windows runs hooks without the executable bit
      }
      if (hookIsCurrent(hooksDir)) say('done', existing ? 'pre-commit secret scan updated.' : 'pre-commit secret scan installed.');
      else say('fail', 'The pre-commit secret scan was copied but does not match when read back.');
    } else if (existing) say('ok', 'pre-commit secret scan is installed.');
    else say('fix', 'No pre-commit secret scan. Commits with secrets are not stopped on this machine.');
  }

  // Agent rules in AGENTS.md or CLAUDE.md
  const candidates = ['AGENTS.md', 'CLAUDE.md', path.join('.claude', 'CLAUDE.md')];
  const withBlock = candidates.find((c) => {
    const f = path.join(root, c);
    return fs.existsSync(f) && hasBlock(fs.readFileSync(f, 'utf8'), name);
  });
  const target = withBlock || (fs.existsSync(path.join(root, 'AGENTS.md')) ? 'AGENTS.md' : 'CLAUDE.md');
  if (apply) {
    const f = path.join(root, target);
    const text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    const next = upsertBlock(text, readBaseline('agent-rules.md'), name);
    if (next !== text) {
      fs.writeFileSync(f, next);
      say('done', `${target}: agent safety rules added or updated.`);
    } else say('ok', `${target} has the current agent safety rules.`);
  } else if (withBlock) {
    const text = fs.readFileSync(path.join(root, withBlock), 'utf8');
    if (upsertBlock(text, readBaseline('agent-rules.md'), name) === text) say('ok', `${withBlock} has the current agent rules.`);
    else say('fix', `${withBlock} has an older version of the agent rules. apply updates them in place.`);
  } else say('fix', `No agent safety rules in AGENTS.md or CLAUDE.md (would go in ${target}).`);

  // CI secret scan
  const wfDir = path.join(root, '.github', 'workflows');
  const wfs = fs.existsSync(wfDir) ? fs.readdirSync(wfDir).filter((f) => /\.ya?ml$/.test(f)) : [];
  const hasCi = wfs.some((f) => /gitleaks/i.test(fs.readFileSync(path.join(wfDir, f), 'utf8')));
  if (hasCi) say('ok', 'CI runs gitleaks.');
  else if (noCi) say('info', 'CI secret scan skipped (--no-ci).');
  else if (apply) {
    fs.mkdirSync(wfDir, { recursive: true });
    fs.copyFileSync(path.join(baselineDir(), 'github', 'secret-scan.yml'), path.join(wfDir, 'secret-scan.yml'));
    say('done', '.github/workflows/secret-scan.yml added (gitleaks on every push and PR).');
  } else say('fix', 'CI does not scan for secrets (no gitleaks workflow).');

  if (apply) say('info', 'Nothing was committed. Review with "git status" and "git diff", then commit on a branch.');
}

// ---------- authorized_keys ----------

const KEY_LINE = /^(?:(.*?)\s+)?((?:sk-)?(?:ssh-(?:rsa|dss|ed25519)|ecdsa-sha2-nistp\d+)(?:@openssh\.com)?)\s+([A-Za-z0-9+/]+={0,3})(?:\s+(.*))?$/;

function rsaBits(blob) {
  try {
    let o = 0;
    const next = () => {
      const len = blob.readUInt32BE(o);
      const v = blob.subarray(o + 4, o + 4 + len);
      o += 4 + len;
      return v;
    };
    next(); // type
    next(); // e
    let n = next();
    while (n.length && n[0] === 0) n = n.subarray(1);
    return n.length * 8 - Math.clz32(n[0]) + 24;
  } catch {
    return null;
  }
}

/** Parses authorized_keys text into entries. Exported for tests. */
export function parseAuthorizedKeys(text) {
  const out = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const m = KEY_LINE.exec(line);
    if (!m) {
      out.push({ line: i + 1, invalid: true });
      return;
    }
    const blob = Buffer.from(m[3], 'base64');
    const fingerprint = `SHA256:${crypto.createHash('sha256').update(blob).digest('base64').replace(/=+$/, '')}`;
    out.push({
      line: i + 1,
      options: m[1] || '',
      type: m[2],
      comment: (m[4] || '').trim(),
      fingerprint,
      bits: m[2] === 'ssh-rsa' ? rsaBits(blob) : null,
    });
  });
  return out;
}

function auditKeys(text, label) {
  head(`Authorized keys (${label})`);
  const entries = parseAuthorizedKeys(text);
  if (!entries.length) {
    say('ok', 'No keys. Nobody can log in with a key.');
    return;
  }
  const seen = new Map();
  for (const e of entries) {
    if (e.invalid) {
      say('risk', `line ${e.line}: not a valid key line.`);
      continue;
    }
    const bits = e.bits ? ` ${e.bits} bit` : '';
    lines.push(`  line ${e.line}: ${e.type}${bits}  ${e.fingerprint}  ${e.comment || '(no comment)'}`);
    if (e.type === 'ssh-dss') say('risk', `line ${e.line}: DSA keys are obsolete. Remove it.`);
    if (e.bits && e.bits < 2048) say('risk', `line ${e.line}: RSA key under 2048 bit is weak. Remove it.`);
    if (!e.comment) say('info', `line ${e.line}: no comment, so it is hard to tell whose key it is.`);
    if (e.options) say('info', `line ${e.line}: has options (${e.options.slice(0, 60)}).`);
    if (seen.has(e.fingerprint)) say('info', `line ${e.line}: same key as line ${seen.get(e.fingerprint)}.`);
    else seen.set(e.fingerprint, e.line);
  }
  say('info', `${entries.length} key(s). Remove every key you do not recognize or no longer use, for example keys made for an old tool or agent. Each line is a door into this account.`);
}

// ---------- main ----------

export function run(argv, { home = os.homedir(), cwd = process.cwd(), stdin = null } = {}) {
  lines.length = 0;
  lastCode = 0;
  const args = [...argv];
  const cmd = ['check', 'apply', 'keys'].includes(args[0]) ? args.shift() : 'check';
  const flags = new Set(args.filter((a) => a.startsWith('--')));
  const homeIdx = args.indexOf('--home');
  if (homeIdx !== -1) {
    home = path.resolve(args[homeIdx + 1]);
    args.splice(homeIdx, 2);
  }
  const positional = args.filter((a) => !a.startsWith('--'));

  if (cmd === 'keys') {
    const src = positional[0] || path.join(home, '.ssh', 'authorized_keys');
    let text;
    if (src === '-') text = stdin ?? fs.readFileSync(0, 'utf8');
    else if (fs.existsSync(src)) text = fs.readFileSync(src, 'utf8');
    else {
      say('info', `${src} not found. On a server, run: ssh user@host "cat ~/.ssh/authorized_keys" | node harden.mjs keys -`);
      return lines.join('\n').trim();
    }
    auditKeys(text, src === '-' ? 'stdin' : src);
    return lines.join('\n').trim();
  }

  const apply = cmd === 'apply';
  const strict = flags.has('--strict');
  lines.push(apply ? 'Applying the agent safety baseline.' : 'Checking the agent safety baseline. Nothing is changed.');
  if (!apply || flags.has('--user')) auditUser(home, strict, apply && flags.has('--user'));
  let repos = positional;
  if (!repos.length && git(cwd, ['rev-parse', '--show-toplevel']).ok) repos = [cwd];
  for (const r of repos) auditRepo(path.resolve(cwd, r), apply, flags.has('--no-ci'));
  if (!apply && lines.some((l) => l.startsWith('[fix]'))) {
    lines.push('', 'To fix those: node harden.mjs apply --user <repo>. Add --strict for the strict privacy profile.');
  }
  const end = endState(lines, { apply });
  lines.push('', end.line);
  lastCode = end.code;
  return lines.join('\n').trim();
}

/** Exit code of the last check or apply: 0 HARDENED, 3 PARTIAL, 1 FAILED (see lib/harden-state.mjs). keys always 0. */
let lastCode = 0;
export const exitCode = () => lastCode;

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
  try {
    process.stdout.write(`${run(process.argv.slice(2))}\n`);
    process.exitCode = exitCode();
  } catch (err) {
    process.stderr.write(`harden failed: ${err && err.message ? err.message : err}\n`);
    process.exit(1);
  }
}
