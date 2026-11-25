// The end state of `harden check` and `harden apply`, from the tagged lines harden.mjs prints.
// Node built-ins only. Kept out of harden.mjs so that file does not grow.
//   HARDENED  the baseline is in place, and after apply it was read back to check it   exit 0
//   PARTIAL   something is left as it was: a kept conflict, a foreign hook, a risk     exit 3
//   FAILED    something could not be applied or checked                                exit 1

import fs from 'node:fs';

export const EXIT = { HARDENED: 0, PARTIAL: 3, FAILED: 1 };

/** Tags that mean "not as the baseline wants". Each such line is the list the owner sees. */
const LEFT = ['conflict', 'left', 'fix', 'risk'];

export function endState(lines, { apply = false } = {}) {
  const has = (tag) => lines.filter((l) => l.startsWith(`[${tag}]`));
  const failed = has('fail');
  const left = LEFT.flatMap(has);
  const state = failed.length ? 'FAILED' : left.length ? 'PARTIAL' : 'HARDENED';
  const why = {
    HARDENED: apply ? 'the baseline is in place and was read back to check it.' : 'the baseline is in place.',
    PARTIAL: `${left.length} item(s) are not as the baseline wants. Each is listed above as [${LEFT.join('], [')}].`,
    FAILED: `${failed.length} item(s) could not be ${apply ? 'applied or checked' : 'checked'}. See [fail] above.`,
  }[state];
  return { state, code: EXIT[state], line: `Result: ${state}: ${why}` };
}

/** { exists, value, invalid } without throwing. */
export function readJsonFile(file) {
  if (!fs.existsSync(file)) return { exists: false, value: null, invalid: false };
  try {
    return { exists: true, value: JSON.parse(fs.readFileSync(file, 'utf8')), invalid: false };
  } catch {
    return { exists: true, value: null, invalid: true };
  }
}

export const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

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
