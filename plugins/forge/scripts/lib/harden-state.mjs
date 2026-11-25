// The end state of `harden check` and `harden apply`, from the tagged lines harden.mjs prints.
// Node built-ins only. Kept out of harden.mjs so that file does not grow.
//   HARDENED  the baseline is in place, and after apply it was read back to check it   exit 0
//   PARTIAL   something is left as it was: a kept conflict, a foreign hook, a risk     exit 3
//   FAILED    something could not be applied or checked                                exit 1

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
