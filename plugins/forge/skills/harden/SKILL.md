---
name: harden
description: Check that AI agents run safely here (settings, secrets, agent rules) and fix what is missing. Use when the owner asks "is this safe", "harden", "secure my setup", when agent rules are missing or old, and when setting up a new machine or repo.
---

# harden

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/harden.mjs" check` in the project root. The command changes nothing.

Explain the result in plain words, in the owner's language:

- `[risk]` first, with what the owner should do. If a file with secrets is tracked by git, say that the secret must be replaced (rotated), not only the file removed.
- Then `[fix]`: what is missing and what `apply` would change.
- `[ok]` and `[info]` briefly.

Never run `apply` unless the owner has said yes in this session. Ask whether their own Claude Code settings should be changed too (`--user`). **Do not suggest the strict profile (`--strict`).** Use it only if the owner asks for it by name, and then first explain the trade-offs in `${CLAUDE_PLUGIN_ROOT}/baseline/README.md`: strict can make Remote Control unavailable and stops automatic updates.

With a yes: `node "${CLAUDE_PLUGIN_ROOT}/scripts/harden.mjs" apply [--user]`, show the result, and remind the owner that nothing was committed.
