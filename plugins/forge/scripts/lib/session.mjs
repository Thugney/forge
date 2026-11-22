// Felles for hooks som husker noe om økten: tilstandsfil per økt, og overleveringsfila.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dataDir } from './io.mjs';
import { pluginName, readJsonSafe } from './project.mjs';

export const HANDOFF_FILE = 'HANDOFF.md';
export const DEFAULT_LIMITS = { maxPrompts: 30, maxHours: 3, repeatEvery: 15 };

export function statePath(sessionId, suffix) {
  const safe = String(sessionId).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80);
  const base = dataDir() || path.join(os.tmpdir(), `${pluginName()}-data`);
  return path.join(base, 'state', `${safe}.${suffix}`);
}

export function readState(file) {
  try {
    const v = JSON.parse(fs.readFileSync(file, 'utf8'));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/** Returnerer false når vi ikke kan lagre. Da skal kalleren tie heller enn å mase. */
export function writeState(file, state) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Grensene kan settes per prosjekt i forge.json: { "session": { "maxPrompts": 40, "maxHours": 4 } }. */
export function sessionLimits(root) {
  const cfg = (readJsonSafe(path.join(root, 'forge.json')) || {}).session;
  const pick = (v, d, min, max) => (Number.isFinite(v) && v >= min && v <= max ? v : d);
  const c = cfg && typeof cfg === 'object' ? cfg : {};
  return {
    maxPrompts: pick(c.maxPrompts, DEFAULT_LIMITS.maxPrompts, 5, 500),
    maxHours: pick(c.maxHours, DEFAULT_LIMITS.maxHours, 0.5, 48),
    repeatEvery: pick(c.repeatEvery, DEFAULT_LIMITS.repeatEvery, 5, 500),
  };
}

/**
 * Finnes overleveringsfila? Innholdet leses ikke her. Filtiden brukes ikke: etter en utsjekking
 * eller kloning er den tiden for utsjekkingen, ikke for når overleveringen ble skrevet.
 */
export function handoffExists(root) {
  try {
    return fs.statSync(path.join(root, HANDOFF_FILE)).isFile();
  } catch {
    return false;
  }
}

export const FEEDBACK_FILE = 'docs/engineering/feedback-log.md';
export const FEEDBACK_REVIEW_DAYS = 30;

/**
 * Tilbakemeldingsloggen: hvor mange notater er skrevet etter siste gjennomgang, og hvor gammelt er det eldste.
 * Datoene leses fra teksten (overskrifter "## YYYY-MM-DD" og linjer "Reviewed: YYYY-MM-DD"), ikke fra filtiden.
 * Eksempler inne i kodeblokker telles ikke.
 */
export function feedbackStatus(root, now = Date.now()) {
  let text;
  try {
    text = fs.readFileSync(path.join(root, FEEDBACK_FILE), 'utf8');
  } catch {
    return { exists: false, open: 0, oldestDays: 0, due: false };
  }
  // Bare ekte datoer: 2026-02-30 avvises i stedet for å rulle over til mars.
  const day = (s) => {
    const t = Date.parse(`${s}T00:00:00Z`);
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s ? t : null;
  };
  let inFence = false;
  let open = [];
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (/^\s*```/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    // Tåler små avvik fra malen, for notater skrevet for hånd eller av et verktøy uten malen.
    const note = /^#{2,4}\s+(\d{4}-\d{2}-\d{2})\b/.exec(line);
    const reviewed = /^[\s>*_-]*Reviewed:?\**\s*(\d{4}-\d{2}-\d{2})\b/i.exec(line);
    if (note && day(note[1]) !== null) open.push(day(note[1]));
    else if (reviewed && day(reviewed[1]) !== null) open = [];
  }
  const oldestDays = open.length ? Math.max(0, Math.floor((now - Math.min(...open)) / 86400000)) : 0;
  return { exists: true, open: open.length, oldestDays, due: open.length > 0 && oldestDays >= FEEDBACK_REVIEW_DAYS };
}
