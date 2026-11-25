// PostToolUse: sier fra med en gang når en endring slår av en automatisk sjekk.
// Stille i prosjekter som ikke er meldt inn. Blokkerer ikke; agenten får beskjed og må rette eller begrunne.
import path from 'node:path';
import { readInput, emitContext, failOpen } from './lib/io.mjs';
import { findProjectRoot, isEnrolled, pluginName } from './lib/project.mjs';

const TS = /\.(ts|tsx|mts|cts)$/i;
const CODE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|vue|svelte|py|php|go|rb|cs|java|kt)$/i;
const TEST = /((^|[\\/])(tests?|__tests__|specs?|e2e)[\\/]|\.(test|spec)\.[a-z]+$|(^|[\\/])test_[^\\/]+\.py$)/i;

/** Regler: [id, gjelder(fil), mønster, forklaring]. Mønstrene leter bare i den NYE teksten. Mønster null: enhver endring av fila. */
const RULES = [
  ['any', (f) => TS.test(f) && !/\.d\.ts$/i.test(f), /(:\s*any\b|\bas\s+any\b|<any>|\bany\[\]|Array<any>|Record<[^>]*,\s*any>)/, 'the `any` type (standards T2). Use `unknown` and narrow it, or the real type'],
  ['ts-comment', (f) => CODE.test(f), /@ts-(ignore|nocheck)\b/, '`@ts-ignore` or `@ts-nocheck` (standards T2). Fix the type error instead'],
  ['lint-off', (f) => CODE.test(f), /(eslint-disable|biome-ignore|#\s*noqa\b|#\s*type:\s*ignore|@phpstan-ignore|\/\/\s*nolint)/, 'a comment that switches the linter or type checker off (standards S18)'],
  ['test-off', (f) => TEST.test(f), /(\b(describe|it|test)\.(skip|only)\s*\(|\bx(it|describe)\s*\(|\bfdescribe\s*\(|\bfit\s*\(|@pytest\.mark\.skip|@unittest\.skip|->markTestSkipped\()/, 'a skipped or `only` test (standards S18). A test that does not run proves nothing'],
  ['strict-off', (f) => /(^|[\\/])tsconfig[^\\/]*\.json$/i.test(f), /"(strict|noImplicitAny|strictNullChecks)"\s*:\s*false/, 'TypeScript strictness switched off (standards T1)'],
  ['ceiling', (f) => /(^|[\\/])checks[\\/](lint|size)-baseline\.json$/i.test(f), null, 'a hand edit of a lint or size ceiling. Only `npm run lint:update` and `npm run check:size -- --update` write it, and only downwards; the copy on main wins anyway'],
  ['ratchet-script', (f) => /(^|[\\/])scripts[\\/](lint-ratchet|size-ratchet|ratchet-common)\.mjs$/i.test(f), null, 'a change to the script that guards the lint or size ceiling (its limit, exempt files or guards). That is a decision: say why in the pull request, and tell the owner'],
  ['linter-off', (f) => /(^|[\\/])(\.oxlintrc\.json|oxlint\.config\.[cm]?[jt]s|eslint\.config\.[cm]?[jt]s|\.eslintrc(\.[a-z]+)?)$/i.test(f), /(["']off["']|:\s*0\b|\bignorePatterns\b|\bignores\s*:)/, 'a linter rule switched off, or files taken out of the linter (standards S18)'],
];

const BASH_RULES = [
  [/\s--confirm-drop\b/, '`--confirm-drop` lowers the lint ceiling past the guards that catch a broken linter. Show that the linter still finds a planted mistake, and tell the owner'],
  [/\s--no-verify\b/,'`--no-verify` skips the commit checks (agent rule 7)'],
  [/\bgit\s+push\b[^|;&]*\s(--force\b(?!-with-lease)|-f\b)/, 'a force-push (agent rule 7)'],
  [/\b(HUSKY|SKIP_[A-Z_]*CHECKS?)=(0|1|true)\b/, 'an environment switch that skips the commit checks'],
  [/\bgit\s+(?:[^|;&\n]*\s)?(?:-c\s+["']?core\.hooksPath=|config\s+(?![^|;&\n]*(?:--(?:get|list)\b|\bget\s))[^|;&\n]*\bcore\.hooksPath\b)|\bGIT_CONFIG_KEY_\d+=["']?core\.hooksPath\b/i, 'changing where git looks for hooks. Git hooks are the owner\'s to install (`npm run hooks:install`); never work around that'],
];

/** Teksten verktøyet la til: Write (content), Edit (new_string), MultiEdit (edits[].new_string). */
function addedText(input) {
  const ti = input.tool_input && typeof input.tool_input === 'object' ? input.tool_input : {};
  const parts = [];
  if (typeof ti.content === 'string') parts.push(ti.content);
  if (typeof ti.new_string === 'string') parts.push(ti.new_string);
  if (Array.isArray(ti.edits)) for (const e of ti.edits) if (e && typeof e.new_string === 'string') parts.push(e.new_string);
  const removed = [];
  if (typeof ti.old_string === 'string') removed.push(ti.old_string);
  if (Array.isArray(ti.edits)) for (const e of ti.edits) if (e && typeof e.old_string === 'string') removed.push(e.old_string);
  return { file: typeof ti.file_path === 'string' ? ti.file_path : '', added: parts.join('\n'), removed: removed.join('\n'), command: typeof ti.command === 'string' ? ti.command : '' };
}

export function findings(input) {
  const { file, added, removed, command } = addedText(input);
  const out = [];
  if (input.tool_name === 'Bash') {
    for (const [re, why] of BASH_RULES) if (re.test(command)) out.push(why);
    return out;
  }
  if (!file || !added) return out;
  for (const [, applies, re, why] of RULES) {
    if (!applies(file)) continue;
    if (re === null) {
      out.push(why);
      continue;
    }
    // Bare nytt: stod det samme i teksten som ble byttet ut, er det ikke agenten som la det til nå.
    const count = (t) => (t.match(new RegExp(re.source, `${re.flags.replace('g', '')}g`)) || []).length;
    if (count(added) > count(removed)) out.push(why);
  }
  return out;
}

failOpen('check-guard', () => {
  const input = readInput();
  if (input.__invalid) return;
  const root = findProjectRoot(input);
  if (!isEnrolled(root)) return;
  const found = findings(input);
  if (!found.length) return;
  const name = pluginName();
  const ti = input.tool_input || {};
  const where = typeof ti.file_path === 'string' ? ` in ${path.basename(ti.file_path)}` : '';
  emitContext('PostToolUse', [
    `[${name}] This change${where} weakens an automatic check:`,
    ...found.map((f) => `- ${f}`),
    'Undo it now and fix the cause. If there is truly no other way, keep it only with a comment that says why, and tell the owner in plain words in your next message. Never switch a check off to get green.',
  ].join('\n'));
});
