// UserPromptSubmit: teller meldinger og timer i økten, og sier fra til eieren (synlig) og agenten
// når økten har blitt lang. Hooks får ikke vite hvor full konteksten er (ikke dokumentert), så vi
// teller det som kan telles sikkert. Stille i prosjekter som ikke er meldt inn. Blokkerer aldri.
import { readInput, emit, failOpen } from './lib/io.mjs';
import { findProjectRoot, isEnrolled, pluginName } from './lib/project.mjs';
import { statePath, readState, writeState, sessionLimits, HANDOFF_FILE } from './lib/session.mjs';

/** Rene regler, så de kan testes uten klokke. Returnerer { state, warn }. */
export function step(state, limits, now) {
  const next = { started: Number.isFinite(state.started) ? state.started : now, prompts: (Number.isFinite(state.prompts) ? state.prompts : 0) + 1, warnedAt: Number.isFinite(state.warnedAt) ? state.warnedAt : 0 };
  const hours = (now - next.started) / 3600000;
  const over = next.prompts >= limits.maxPrompts || hours >= limits.maxHours;
  const due = over && (next.warnedAt === 0 || next.prompts - next.warnedAt >= limits.repeatEvery);
  if (due) next.warnedAt = next.prompts;
  return { state: next, warn: due, hours };
}

export function texts(name, prompts, hours) {
  const h = hours >= 1 ? `${Math.floor(hours)} hour(s)` : 'under an hour';
  const size = `${prompts} messages over ${h}`;
  return {
    user: `${name}: this session is long (${size}). In a long session the agent loses track and repeats itself. Ask for "handoff" (or /${name}:handoff), then start a new session. Check how full it is in your tool's context display.`,
    agent: [
      `[${name}] This session is long: ${size} (agent rule 16). The owner has been shown a warning.`,
      `1. Finish the step you are in the middle of, if it is small. Do not start new work.`,
      `2. Offer the owner a handover now: skill \`${name}:handoff\` writes \`${HANDOFF_FILE}\` (what was asked, what is done with proof, the next step, open questions).`,
      '3. Then tell the owner in one line to start a new session; it will read the handover first.',
    ].join('\n'),
  };
}

failOpen('session-watch', () => {
  const input = readInput();
  if (input.__invalid || !input.session_id) return;
  // En subagent har sin egen korte kontekst; det er hovedøkten som blir lang.
  if (input.agent_id) return;
  const root = findProjectRoot(input);
  if (!isEnrolled(root)) return;
  const file = statePath(input.session_id, 'watch.json');
  const { state, warn, hours } = step(readState(file), sessionLimits(root), Date.now());
  if (!writeState(file, state) || !warn) return;
  const t = texts(pluginName(), state.prompts, hours);
  emit({ systemMessage: t.user, hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: t.agent } });
});
