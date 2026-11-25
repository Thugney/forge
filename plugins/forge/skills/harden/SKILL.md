---
name: harden
description: Check that AI agents run safely here (settings, secrets, agent rules) and fix what is missing. Use when the owner asks to "harden" or "secure my setup", when agent rules are missing or old, and when setting up a new machine or repo.
---

# harden

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/harden.mjs" check` in the project root. The command changes nothing.

Explain the result in plain words, in the owner's language:

- The last line first: `Result: HARDENED`, `PARTIAL` or `FAILED` (exit code 0, 3 or 1).
  - **HARDENED:** the baseline is in place. After `apply` it was read back from disk to check it.
  - **PARTIAL:** something is left as it was. Name each item: `[conflict]` (the owner's own value differs from the baseline and was kept on purpose; say what the baseline would set and ask whether to change it by hand), `[left]` (a foreign hook or hooks folder Forge does not touch), `[fix]` and `[risk]`. Never call a PARTIAL result done or safe.
  - **FAILED:** something could not be applied or checked (`[fail]`), for example a settings file that is not valid JSON. Say what must be fixed by hand first.
- `[fail]` and `[risk]` first, with what the owner should do. If a file with secrets is tracked by git, say that the secret must be replaced (rotated), not only the file removed.
- Then `[conflict]`, `[left]` and `[fix]`: what is not in place and what `apply` would change.
- `[ok]` and `[info]` briefly.

Say once, in plain words, that this is one layer and not the only security control: the secret scan in CI, GitHub's own settings, the owner's yes before a merge, and a paid expert before real customer data or money (agent rule 15) still count.

Never run `apply` unless the owner has said yes in this session. Ask whether their own Claude Code settings should be changed too (`--user`). **Do not suggest the strict profile (`--strict`).** Use it only if the owner asks for it by name, and then first explain the trade-offs in `${CLAUDE_PLUGIN_ROOT}/baseline/README.md`: strict can make Remote Control unavailable and stops automatic updates.

With a yes: `node "${CLAUDE_PLUGIN_ROOT}/scripts/harden.mjs" apply [--user]`, show the result with its end state, and remind the owner that nothing was committed.
