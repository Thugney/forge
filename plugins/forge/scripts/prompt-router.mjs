// UserPromptSubmit: ruter meldingen til riktige skills og kontroller. Stille i prosjekter som ikke er meldt inn.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readInput, emitContext, failOpen, dataDir } from './lib/io.mjs';
import {
  findProjectRoot, isEnrolled, readEnrollment, readProfile, enabledFrameworks, pluginName,
} from './lib/project.mjs';
import { classify, classifyWork } from './lib/classify.mjs';
import { activeControlIds } from './lib/catalog.mjs';

const MAX_CHARS = 1500;
const GATE_TAGS = ['feature', 'personal-data', 'db-schema', 'api', 'auth', 'logging', 'third-party', 'ai', 'deps', 'infra'];
const NEW_PROJECT = /(nytt prosjekt|new project|start(e|er)? (et|ett) (nytt )?prosjekt|start(ing)? a (new )?project|begynne p[åa] et nytt prosjekt)/;

function sessionStatePath(sessionId) {
  const safe = String(sessionId || 'unknown').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80);
  const base = dataDir() || path.join(os.tmpdir(), `${pluginName()}-data`);
  return path.join(base, 'state', `${safe}.json`);
}

/** Foreslår innmelding høyst én gang per økt. Returnerer true første gang. */
function firstEnrollSuggestion(sessionId) {
  const file = sessionStatePath(sessionId);
  let state = {};
  try {
    state = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch {
    state = {};
  }
  if (state.enrollSuggested) return false;
  state.enrollSuggested = true;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state));
  } catch {
    // Kan vi ikke lagre, er det tryggere å tie enn å mase.
    return false;
  }
  return true;
}

const WORK_LINES = {
  'high-stakes': (n) => `Høy innsats (regel 9 og 15): stopp før noe når ekte kunder eller penger. Merk «Needs expert review» og skriv ekspertbrief (skill \`${n}:senior-engineer\`).`,
  decision: (n) => `Teknologivalg: du bestemmer selv med beslutningsstigen (skill \`${n}:senior-engineer\`) og skriver beslutningsnotat. Spør aldri eieren om teknologi; si kostnad og om det kan angres.`,
  bug: (n) => `Feil meldt: skill \`${n}:triage\`. Gjenskap feilen før du retter.`,
  review: (n) => `Gjennomgang: skill \`${n}:review\` med en fersk \`reviewer\`-subagent, ikke denne økten.`,
  pr: (n) => `Pull request: skill \`${n}:pr\` (bevis og merge-risiko i klarspråk).`,
  merge: (n) => `Merge: skill \`${n}:merge\`. Grønne sjekker først; en enveisdør krever eget ja fra eieren.`,
  retro: (n) => `Lærdom: skill \`${n}:retro\`. Gjør gjentatte feil om til automatiske sjekker. Gjelder det tilbakemeldingsloggen (docs/engineering/feedback-log.md): gå gjennom den med eieren, foreslå, og endre ingenting uten eierens ja.`,
  checks: (n) => `Automatiske sjekker: skill \`${n}:checks\` (streng TypeScript uten any, linter der advarsler feiler, raske tester, CI). Slå aldri av en sjekk for å få grønt.`,
  health: (n) => `Helsesjekk: skill \`${n}:health\`. Bare les; høyst tre funn; rett ingenting uten ja.`,
  handoff: (n) => `Overlevering (bare når det gjelder denne agentøkten): skill \`${n}:handoff\`. Vil eieren stoppe, skriv HANDOFF.md. Vil eieren fortsette, les HANDOFF.md og gjør «Next step».`,
  round: (n) => `Bygge-runde: skill \`${n}:build\` tar alle godkjente specer i én økt (\`scripts/spec-queue.mjs\` viser køen), med subagent og modell per spec, høyst tre side om side, og én pull request. Vil eieren rydde gamle specer: skill \`${n}:spec\` med «tidy» (bevis for status, én tabell, ett ja, ingenting slettes).`,
  learn: (n) => `Eieren vil forstå: skill \`${n}:teach\`. Klarspråk, ett steg om gangen.`,
};

const MAX_WORK_LINES = 3;

/**
 * Bygger teksten. Det viktigste står først, så et kutt aldri tar det:
 * høy innsats, spec først, krav, UI, andre steg i løkka (høyst tre), modell sist.
 * Blir teksten for lang, krympes listen over kontroller før noe annet.
 */
function buildText(name, tags, controlIds, hasFrameworks, work = []) {
  const all = [...tags, ...work];
  const lead = all.length ? `[${name}] Treff: ${all.join(', ')}.` : `[${name}]`;
  const gate = tags.some((t) => GATE_TAGS.includes(t));
  const render = (maxControls) => {
    const lines = [lead];
    let n = 1;
    const add = (t) => lines.push(`${n++}. ${t}`);
    if (work.includes('high-stakes')) add(WORK_LINES['high-stakes'](name));
    if (tags.includes('feature')) {
      add(`Spec først: ingen kode før eieren har godkjent omfanget. Avklar med skill \`${name}:grill\` (bare forretningsspørsmål); skriv den som spec (utkast) med \`${name}:spec\`, og bygg ikke i denne økten (unntak: én liten ting eieren ber om å få bygget nå); godkjente specer bygges samlet med \`${name}:build\`.`);
    }
    if (gate) {
      add(`Krav: last skill \`${name}:compliance-guard\` i modus gate FØR du skriver spec eller kode.`);
      if (controlIds.length && maxControls > 0) {
        const shown = controlIds.slice(0, maxControls);
        const extra = controlIds.length > shown.length ? ` (+${controlIds.length - shown.length} til)` : '';
        lines.push(`   Aktive kontroller: ${shown.join(', ')}${extra}.`);
      } else if (!controlIds.length && !hasFrameworks) {
        lines.push('   Ingen rammeverk er valgt ennå; de velges i fase Krav.');
      }
    }
    if (tags.includes('ui')) add(`UI (regel 20): skill \`${name}:ui\` FØR du skriver UI-kode, og \`${name}:site\` for utseendet (ny side, redesign, flyt). Les DESIGN.md og PRODUCT.md, bruk ui-ux-pro-max, impeccable eller frontend-design hvis de er installert, og vis skjermbilder fra en ekte nettleser.`);
    for (const w of work.filter((x) => x !== 'high-stakes').slice(0, MAX_WORK_LINES)) add(WORK_LINES[w](name));
    add(`Modell: følg \`${name}:model-router\`. Si fra én gang hvis økten står på feil modell.`);
    return lines.join('\n');
  };
  let text = render(14);
  for (const max of [6, 0]) if (text.length > MAX_CHARS) text = render(max);
  if (text.length > MAX_CHARS) text = `${text.slice(0, MAX_CHARS - 1)}…`;
  return text;
}

failOpen('prompt-router', () => {
  const input = readInput();
  if (input.__invalid) return;
  const prompt = typeof input.prompt === 'string' ? input.prompt : '';
  if (!prompt.trim()) return;
  const name = pluginName();
  const root = findProjectRoot(input);

  if (!isEnrolled(root)) {
    if (NEW_PROJECT.test(prompt.toLowerCase()) && firstEnrollSuggestion(input.session_id)) {
      emitContext('UserPromptSubmit',
        `[${name}] Dette ser ut som et nytt prosjekt. Foreslå for eieren å starte med /${name}:start (helt nytt) eller /${name}:onboard (finnes kode fra før). Valgfritt, én gang.`);
    }
    return;
  }

  if (prompt.trimStart().startsWith('/')) return;

  const tags = classify(prompt);
  const work = classifyWork(prompt);
  const enrollment = readEnrollment(root);
  const profile = readProfile(root);
  const frameworks = enabledFrameworks(enrollment, profile);
  const gate = tags.some((t) => GATE_TAGS.includes(t));
  const ids = gate ? activeControlIds(tags, frameworks, profile) : [];
  emitContext('UserPromptSubmit', buildText(name, tags, ids, frameworks.length > 0, work));
});
