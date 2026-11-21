---
name: enroll
description: Enroll this project so Forge's hooks become active here (prompt routing and the start-of-session summary). Use when the owner says "enroll" or "turn Forge on here". For a full setup of an existing project use the onboard skill instead.
disable-model-invocation: true
---

# enroll

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/enroll.mjs"` in the project root. It creates `forge.json` at the git root and nothing else.

Show the result in plain words, in the owner's language. Then suggest the next step: skill `onboard` for a repo that already has code, skill `start` for an empty one.
