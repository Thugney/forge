// PostToolUse: første gang en økt endrer en UI-fil, minnes agenten på designsystemet og beviskravet (regel 20).
// Utløses av filen som endres, ikke av ordene i meldingen. Stille i prosjekter som ikke er meldt inn. Blokkerer ikke.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readInput, emitContext, failOpen, dataDir } from './lib/io.mjs';
import { findProjectRoot, isEnrolled, pluginName } from './lib/project.mjs';
import { isUiFile, DESIGN_FILES } from './lib/ui.mjs';

function statePath(key) {
  const safe = String(key).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80);
  const base = dataDir() || path.join(os.tmpdir(), `${pluginName()}-data`);
  return path.join(base, 'state', `${safe}.ui`);
}

/**
 * True første gang i økten. 'wx' gjør at to samtidige hooks ikke begge vinner.
 * En subagent har egen nøkkel, så den ikke bruker opp påminnelsen til hovedøkten.
 * Uten økt-id finnes det ikke noe å huske på: da minner vi hver gang.
 */
function firstTime(input) {
  if (!input.session_id) return true;
  const file = statePath(input.agent_id ? `${input.session_id}-${input.agent_id}` : input.session_id);
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '1', { flag: 'wx' });
    return true;
  } catch {
    return false;
  }
}

export function buildText(name, root, file) {
  const have = DESIGN_FILES.filter((d) => fs.existsSync(path.join(root, d)));
  const missing = DESIGN_FILES.filter((d) => !have.includes(d));
  const lines = [`[${name}] UI work: \`${path.basename(file)}\` is something a person sees. Agent rule 20 applies from now on in this session:`];
  if (have.length) lines.push(`1. Read ${have.map((d) => `\`${d}\``).join(' and ')} now if you have not in this session. Use only the colours, type, spacing and components defined there.`);
  else lines.push(`1. This project has no \`DESIGN.md\`. Follow the look of the existing pages exactly, and suggest \`/${name}:ui\` to the owner to write the design system down.`);
  if (have.length && missing.length) lines.push(`   (${missing.join(', ')} is missing; \`/${name}:ui\` can write it.)`);
  lines.push(`2. Follow skill \`${name}:ui\`, use skill \`${name}:site\` for the look, and load the design skills that are installed (\`ui-ux-pro-max\`, \`impeccable\` or \`frontend-design\`) before more UI edits.`);
  lines.push('3. Before you say it works: look at it in a real browser at phone width (390 px) and desktop, in each state (empty, loading, error, success), with the keyboard only, and right-to-left if the product has such a language. Put the screenshots in the pull request.');
  lines.push('4. If you cannot open a browser, say "not seen on a screen". Never call UI working from the code alone.');
  return lines.join('\n');
}

failOpen('ui-guard', () => {
  const input = readInput();
  if (input.__invalid) return;
  const ti = input.tool_input && typeof input.tool_input === 'object' ? input.tool_input : {};
  const file = typeof ti.file_path === 'string' ? ti.file_path : '';
  if (!file) return;
  const root = findProjectRoot(input);
  // Relativt til prosjektet, så mapper over det (…/build/shop/) ikke teller.
  const rel = path.relative(root, path.resolve(root, file));
  if (!isUiFile(rel.startsWith('..') ? path.basename(file) : rel)) return;
  if (!isEnrolled(root)) return;
  if (!firstTime(input)) return;
  emitContext('PostToolUse', buildText(pluginName(), root, file));
});
