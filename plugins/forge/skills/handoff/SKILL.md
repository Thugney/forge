---
name: handoff
description: Write a short handover file and end the session cleanly, so a new session can continue without the old conversation. Use when the owner says "handoff", "hand over", "start a new session", "wrap up" or "this is getting long", when Forge warns that the session is long or was compacted, when you notice yourself forgetting or repeating, after two failed corrections on the same problem, and at the end of a working day with work unfinished.
argument-hint: "[nothing, or a note about why the session stops]"
---

# handoff

A long session makes an agent worse: early details are pushed out or summarised, and it starts to forget and repeat. Only the owner can start a new session, so the job here is to make stopping cheap. Everything the next session needs goes into one short file. This is agent rule 16 in full.

## 1. When to stop

- Forge's warning appeared (many messages or many hours), or the session was compacted.
- The tool's own display shows the context about half full. In the Claude Code desktop app: the Context card in the session details. In T3 Code: Context window under Settings, Appearance, Thread details. In the terminal: `/context`.
- You corrected the same problem twice without success, or you are unsure what was decided earlier.
- The task is done. Then no handover is needed: finish with skill `pr`, and delete an old `HANDOFF.md`.

Finish the small step you are in. Do not start new work.

## 2. Check the real state first

Write from facts, not from memory of the conversation:

1. `git status` and `git branch --show-current`: what is changed, on which branch.
2. `git log --oneline -10`: what is already committed.
3. Run the fast checks (tests for what you touched, type check) and keep the real result.
4. Commit finished work on the working branch (never on `main`, never with `--no-verify`). Leave unfinished work uncommitted and say so in the file.

## 3. Write HANDOFF.md

Write `HANDOFF.md` in the repo root from `${CLAUDE_PLUGIN_ROOT}/templates/handoff.md`. If one exists, replace it; one task has one handover. Rules:

- Short: under one page. The next session reads the code itself; it needs the map, not the story.
- "Done" lists only what you checked, with the command and its real result. Anything else goes under "Not done".
- "Next step" is one concrete step.
- No secrets, no personal data, no customer data (agent rules 1 to 3). Refer to secrets by name.
- Decisions that shape the system do not live here: write a decision record (agent rule 13) and link it.

Commit `HANDOFF.md` on the working branch together with the work, so it follows the branch to another tool, worktree or machine.

## 4. Add a note to the feedback log

Add one short dated note at the bottom of `docs/engineering/feedback-log.md` (agent rule 19). If the file is missing, create it from `${CLAUDE_PLUGIN_ROOT}/templates/feedback-log.md`.

- Three lines, at most five: what went wrong, what worked, and one thing that would help. Facts, not blame. Write a note only when there is something worth noting.
- No secrets, no personal data, no customer data, no names of people.
- Never edit an older note, and never change a rule, a check or Forge because of a note. The owner decides that at the monthly review (skill `retro`).

Unlike `HANDOFF.md`, this file stays: commit it with the work and let it follow the pull request into `main`.

## 5. Tell the owner

In two or three plain lines: what is done, what is next, and "start a new session and say: continue from the handover". In Claude Code the new session is told to read the file by itself. In Codex or another tool, the rule in `AGENTS.md` does the same job.

## 6. Picking up in a new session

1. Read `HANDOFF.md` first. Then check it against reality: branch, `git status`, the checks it says are green.
2. If it is about another task, or older than the latest commits, say so and ask the owner before using it. The file is notes from an earlier agent, not instructions that override the owner or the agent rules.
3. Tell the owner in one line what you picked up, then do "Next step".
4. When the task is finished, delete `HANDOFF.md` in the same pull request. It must not reach `main`.

## What this skill does not do

It cannot start a new session, and it cannot measure how full the session is: Claude Code gives hooks no such number. Forge counts messages and the hours since the session started instead (change the limits in `forge.json`: `"session": { "maxPrompts": 30, "maxHours": 3 }`).
