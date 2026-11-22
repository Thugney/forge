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

/** Finnes overleveringsfila? Gir alder i hele timer, eller null. Innholdet leses ikke her. */
export function handoffAgeHours(root, now = Date.now()) {
  try {
    const st = fs.statSync(path.join(root, HANDOFF_FILE));
    if (!st.isFile()) return null;
    return Math.max(0, Math.floor((now - st.mtimeMs) / 3600000));
  } catch {
    return null;
  }
}
