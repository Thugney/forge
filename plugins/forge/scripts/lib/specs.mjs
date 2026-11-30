// Spec-køen: hvilke specer som er utkast, godkjent, bygget eller ferdig, og i hvilken rekkefølge
// en bygge-runde tar de godkjente. Filene i repoet er sannheten, ikke samtalen.
import fs from 'node:fs';
import path from 'node:path';

/** Mappene der specer ligger, i den rekkefølgen de letes i. */
export const SPEC_DIRS = ['specs', path.join('docs', 'specs')];

/** Statusord på engelsk og norsk. Det første ordet som står i statuslinja, vinner. */
const STATUS_WORDS = [
  ['done', /\b(done|ferdig|flettet|merged|completed|fullført|deployed|shipped|released)\b/],
  ['built', /\b(built|bygget|bygd|implemented|implementert|levert)\b/],
  ['active', /\b(in progress|pågår|wip|under arbeid)\b/],
  ['blocked', /\b(blocked|stoppet|blokkert|parkert|parked|rejected|avvist|on hold)\b/],
  ['approved', /\b(approved|godkjent)\b/],
  ['draft', /\b(draft|utkast|til godkjenning)\b/],
];

/**
 * Det som står etter «Før det:» er historikk og teller ikke. Eierens ord i «sitat» teller ikke.
 * «Ikke bygd» er ikke bygd. Parenteser og kode teller: der står ofte «bygget» eller «flettet».
 */
function cleanStatus(text) {
  return String(text || '').toLowerCase()
    .split(/\b(?:før det|before that|tidligere|earlier)\s*:/)[0]
    .replace(/«[^»]*»|"[^"]*"|“[^”]*”/g, ' ')
    .replace(/\b(?:ikke|not|never|aldri|not yet|ikke ennå)\s+(?:\w+\s+)?(?:bygd|bygget|built|godkjent|approved|flettet|merged|ferdig|done|implemented|implementert)\b/g, ' ')
    .replace(/[*_`]/g, ' ');
}

function firstStatus(text) {
  const t = cleanStatus(text);
  let best = { status: 'unknown', at: Infinity };
  for (const [status, re] of STATUS_WORDS) {
    const m = re.exec(t);
    if (m && m.index < best.at) best = { status, at: m.index };
  }
  const lead = t.search(/[\p{L}\p{N}]/u);
  return { ...best, atStart: best.at === lead };
}

/** Statusen i en statuslinje. Ukjent tekst er `unknown`, aldri godkjent. */
export function parseStatus(text) {
  return firstStatus(text).status;
}

/** Alle statusord i linja. Mer enn ett betyr at linja er historikk i prosa og bør ryddes. */
export function statusKinds(text) {
  const t = cleanStatus(text);
  return STATUS_WORDS.filter(([, re]) => re.test(t)).map(([k]) => k);
}

const DATE = String.raw`(?:\d{4}-\d{2}-\d{2}|\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}|\d{1,2}\.\s?[a-zæøå]+\s\d{4})`;

/**
 * En godkjent spec bygges, så linja må være ren: statusordet, «by owner» eller «av eieren», en dato,
 * og eierens ord i «sitat». All annen tekst kan skjule at noe alt er bygget, og må ryddes først.
 */
export function cleanApproval(text) {
  const t = cleanStatus(text)
    .replace(new RegExp(DATE, 'gu'), ' datox ')
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/[.,;:—–-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return /^(?:approved|godkjent)(?: (?:by|av) (?:the )?(?:owner|eieren))?(?: (?:on |den )?datox)?$/u.test(t);
}

/** Nøkkel for å sammenligne nummer: `001`, `1` og `01` er samme spec; `KA-04` og `ka-04` også. */
export function idKey(id) {
  const s = String(id).trim().toLowerCase().replace(/^#/, '');
  return /^\d+$/.test(s) ? String(Number(s)) : s;
}

/**
 * «002, 004», «#3», «003/004», «spec 4 og KA-04» blir en liste med nummer. Kan ikke hele linja
 * leses (fritekst, parenteser), er `ok` false: specen må ryddes før den bygges, så ingen avhengighet blir borte.
 */
export function parseDepends(text) {
  const t = String(text || '').replace(/[*_`]/g, ' ').trim();
  if (/^(none|ingen|nothing|ingenting|-|—)?\.?$/i.test(t)) return { ids: [], ok: true };
  const ids = [];
  const rest = t.replace(/#?\b([a-z]{0,8}-?\d+[a-z0-9-]*)\b/gi, (m, id) => {
    ids.push(id);
    return ' ';
  });
  const ok = ids.length > 0 && /^(?:[\s,;/+&]|\b(?:and|og|spec|specs)\b)*$/i.test(rest);
  return { ids: [...new Set(ids)], ok };
}

function headerValue(lines, labels) {
  const re = new RegExp(`^\\s*[-*]?\\s*\\**(?:${labels.join('|')})\\**\\s*:\\s*\\**\\s*(.*)$`, 'i');
  for (const line of lines) {
    const m = re.exec(line);
    if (m) return m[1].trim();
  }
  return null;
}

/** Nummeret til en spec ut fra mappe- eller filnavnet: `004-checks` gir `004`. */
function specId(rel) {
  const parts = rel.split(/[\\/]/);
  const base = parts[parts.length - 1] === 'spec.md' ? parts[parts.length - 2] : parts[parts.length - 1].replace(/\.md$/i, '');
  const m = /^(\d+)/.exec(base);
  const loose = base.replace(/^spec[-_ .]/i, '');
  return { id: m ? m[1] : loose, name: base };
}

/** Leser én spec. Bare toppen av fila (før første `## `) gjelder for status, avhengighet og dør. */
export function readSpec(root, rel) {
  let text;
  try {
    text = fs.readFileSync(path.join(root, rel), 'utf8').replace(/^﻿/, '');
  } catch {
    return null;
  }
  const all = text.split(/\r?\n/);
  const end = all.findIndex((l, i) => i > 0 && /^##\s/.test(l));
  // Uten `## ` gjelder bare de første linjene, så en «Door:» lenger ned i teksten ikke leses som toppen.
  const head = end === -1 ? all.slice(0, 12) : all.slice(0, Math.min(end, 40));
  const statusText = headerValue(head, ['status']);
  if (statusText === null) return null;
  const title = (all.find((l) => /^#\s/.test(l)) || '').replace(/^#\s+/, '').trim();
  const depLine = headerValue(head, ['depends on', 'avhenger av']);
  const deps = parseDepends(depLine || '');
  const dependsOn = deps.ids;
  const doorText = (headerValue(head, ['door', 'dør']) || '').toLowerCase();
  const oneWay = /one-way|enveis/.test(doorText);
  const { id, name } = specId(rel);
  const first = firstStatus(statusText);
  const status = first.status;
  // Hva som må ryddes før køen kan stole på fila.
  const tidy = [];
  if (status === 'unknown') tidy.push('the status line has no status word');
  else if (!first.atStart) tidy.push(`the status line does not start with its status word; the queue reads it as ${status}`);
  else if (statusKinds(statusText).length > 1) tidy.push(`the status line mixes ${statusKinds(statusText).join(' and ')}; the queue reads it as ${status}`);
  if (status === 'approved' && !tidy.length && !cleanApproval(statusText)) tidy.push('the approved line has more than the status, the owner, a date and the owner\'s «words»; extra notes can hide that it is built');
  if ((status === 'draft' || status === 'approved') && depLine === null) tidy.push('no "Depends on:" line');
  else if (depLine !== null && !deps.ok) tidy.push(`the "Depends on:" line cannot be read safely (${depLine.slice(0, 60)}); write only spec numbers, or none`);
  if ((status === 'draft' || status === 'approved') && headerValue(head, ['door', 'dør']) === null) tidy.push('no "Door:" line');
  return { id, name, file: rel.split(path.sep).join('/'), title, status, statusText, dependsOn, oneWay, tidy };
}

/** En spec som ligger løst i `docs/` eller rotmappa, kjennes på navnet: `SPEC-KA-04.md`, `spec_login.md`. */
const LOOSE_SPEC = /^spec[-_ .].*\.md$/i;
const LOOSE_DIRS = ['.', 'docs'];

/** Dokumenter som aldri er specer. */
const NOT_SPECS = new Set(['readme.md', 'agents.md', 'claude.md', 'changelog.md', 'glossary.md', 'design.md', 'product.md', 'security.md', 'contributing.md', 'license.md', 'handoff.md', 'code_of_conduct.md']);

/**
 * Finner alle specer: `specs/NNN-navn/spec.md`, `specs/*.md`, det samme under `docs/specs/`,
 * og løse `SPEC-*.md` i `docs/` og rotmappa (der de allerede ligger i eldre prosjekter).
 */
export function listSpecs(root) {
  const found = [];
  for (const dir of LOOSE_DIRS) {
    let entries;
    try {
      entries = fs.readdirSync(path.join(root, dir), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (!e.isFile() || !LOOSE_SPEC.test(e.name)) continue;
      const spec = readSpec(root, path.join(dir, e.name));
      if (spec) found.push(spec);
    }
  }
  for (const dir of SPEC_DIRS) {
    let entries;
    try {
      entries = fs.readdirSync(path.join(root, dir), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      let rel = null;
      if (e.isDirectory() && fs.existsSync(path.join(root, dir, e.name, 'spec.md'))) rel = path.join(dir, e.name, 'spec.md');
      else if (e.isFile() && /\.md$/i.test(e.name) && !/^readme\.md$/i.test(e.name)) rel = path.join(dir, e.name);
      const spec = rel && readSpec(root, rel);
      if (spec) found.push(spec);
    }
  }
  // To specer med samme nummer: avhengigheter kan peke på feil fil. Begge må ryddes.
  const seen = new Map();
  for (const sp of found) seen.set(idKey(sp.id), (seen.get(idKey(sp.id)) || 0) + 1);
  for (const sp of found) if (seen.get(idKey(sp.id)) > 1) sp.tidy.push(`another spec has the same number ${sp.id}`);
  return found.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }) || a.file.localeCompare(b.file));
}

const MAX_PARALLEL = 3;

/**
 * Køen for én bygge-runde. De godkjente specene deles i bølger: alt i en bølge kan bygges samtidig,
 * fordi det den avhenger av er bygget før eller ligger i en tidligere bølge. En enveisdør bygges alene.
 * En spec som venter på et utkast, en stoppet spec eller en som mangler, er med under `waiting` med grunnen.
 */
export function buildQueue(specs) {
  const byId = new Map(specs.map((s) => [idKey(s.id), s]));
  const approved = specs.filter((s) => s.status === 'approved');
  const waiting = [];
  const placed = new Map();
  const blockedReason = (s) => {
    for (const d of s.dependsOn) {
      const dep = byId.get(idKey(d));
      if (!dep) return `depends on ${d}, which does not exist`;
      // Godkjent: bygges før i samme runde, på samme gren. Ferdig: ligger på main.
      // Bygget men ikke flettet: venter, ellers bygges denne på kode som ikke er på main ennå, og flettingen krasjer.
      if (dep.status === 'approved' || dep.status === 'done') continue;
      if (dep.status === 'built') return `depends on ${d}, which is built but not merged into main yet; merge ${d} first`;
      return `depends on ${d}, which is ${dep.status}`;
    }
    return null;
  };
  let open = [];
  for (const s of approved) {
    // En rotete topp kan skjule at specen alt er bygget. Den bygges ikke før den er ryddet.
    const why = s.tidy && s.tidy.length ? 'needs tidying first (skill spec, "tidy")' : blockedReason(s);
    if (why) waiting.push({ ...s, reason: why });
    else open.push(s);
  }
  // Det som venter på en spec som venter, venter også.
  for (let changed = true; changed;) {
    changed = false;
    for (const s of open) {
      const dep = s.dependsOn.find((d) => waiting.some((w) => idKey(w.id) === idKey(d)));
      if (dep) {
        waiting.push({ ...s, reason: `depends on ${dep}, which is waiting` });
        open = open.filter((x) => x !== s);
        changed = true;
        break;
      }
    }
  }
  const waves = [];
  while (open.length) {
    const ready = open.filter((s) => s.dependsOn.every((d) => placed.has(idKey(d)) || byId.get(idKey(d))?.status !== 'approved'));
    if (!ready.length) {
      for (const s of open) waiting.push({ ...s, reason: 'depends on itself through other specs (a loop)' });
      break;
    }
    // Toveisdører først, høyst tre om gangen, i nummerrekkefølge. En enveisdør går alene, til slutt.
    const twoWay = ready.filter((s) => !s.oneWay);
    const wave = twoWay.length ? twoWay.slice(0, MAX_PARALLEL) : [ready[0]];
    for (const s of wave) placed.set(idKey(s.id), waves.length);
    waves.push(wave);
    open = open.filter((s) => !wave.includes(s));
  }
  return { waves, waiting, counts: countByStatus(specs) };
}

function countByStatus(specs) {
  const counts = { draft: 0, approved: 0, active: 0, built: 0, done: 0, blocked: 0, unknown: 0 };
  for (const s of specs) counts[s.status] += 1;
  return counts;
}

/** Kort tekst for mennesker og for skill `build`. */
export function formatQueue(specs, queue, candidates = []) {
  const lines = [];
  if (!specs.length && !candidates.length) return 'No specs found in specs/, docs/specs/ or as SPEC-*.md (a spec needs a "Status:" line).';
  lines.push('All specs:');
  for (const s of specs) lines.push(`  ${s.id.padEnd(5)} ${s.status.padEnd(8)} ${s.title || s.name}  (${s.file})`);
  lines.push('');
  if (!queue.waves.length) lines.push('Build round: nothing approved is ready to build.');
  else {
    lines.push('Build round (each wave can run at the same time; the next wave starts when the one before is built):');
    queue.waves.forEach((w, i) => {
      lines.push(`  Wave ${i + 1}: ${w.map((s) => `${s.id}${s.oneWay ? ' (one-way door, alone, needs the owner\'s yes before merge)' : ''}`).join(', ')}`);
    });
  }
  for (const s of queue.waiting) lines.push(`  Not in this round: ${s.id}, ${s.reason}.`);
  const messy = specs.filter((s) => s.tidy.length);
  if (messy.length) {
    lines.push('');
    lines.push(`Needs tidying (${messy.length}): check each against the code and git, then give it a clean header with skill spec, "tidy":`);
    for (const s of messy) lines.push(`  ${s.id}: ${s.tidy.join('; ')}.`);
  }
  if (candidates.length) {
    lines.push('');
    lines.push(`Outside the queue, maybe specs (${candidates.length}): check each; a spec gets a clean header, anything else stays as it is:`);
    for (const c of candidates) lines.push(`  ${c.file}: ${c.why}.`);
  }
  return lines.join('\n');
}

/**
 * Dokumenter som kan være specer, men som køen ikke leser: Markdown i rotmappa og `docs/`
 * med «spec», «design» eller «plan» i navnet, eller med en statuslinje øverst. Bare forslag:
 * agenten sjekker hver fil, og eieren sier ja før noe flyttes eller får ny topp.
 */
export function findCandidates(root, specs = listSpecs(root)) {
  const inQueue = new Set(specs.map((s) => s.file));
  const out = [];
  for (const dir of LOOSE_DIRS) {
    let entries;
    try {
      entries = fs.readdirSync(path.join(root, dir), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (!e.isFile() || !/\.md$/i.test(e.name) || NOT_SPECS.has(e.name.toLowerCase())) continue;
      const rel = path.join(dir, e.name).split(path.sep).join('/').replace(/^\.\//, '');
      if (inQueue.has(rel)) continue;
      const byName = /spec|design|plan/i.test(e.name);
      const read = readSpec(root, rel);
      if (!byName && !read) continue;
      out.push({ file: rel, why: read ? `has a status line (${read.status})` : 'the name says spec, design or plan', status: read ? read.status : 'unknown' });
    }
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}
