---
name: spec
description: Write down what the owner and the agent agreed (a bug, a hole, a new feature) as a spec in the repo with status Draft, get the owner's approval, and leave it in the queue. Never builds. Use after grilling, when the owner asks for a plan, spec or tickets, when several things to fix or build come up in one conversation, before any work that crosses a one-way door, and with "tidy" (rydd) to sort out old specs spread around a repo after Forge is updated.
argument-hint: "[the feature, the bug, a spec file to update, or \"tidy\" to sort out the specs already in the repo]"
---

# spec

A spec says where we are going and how we will know we arrived. Work survives a new session only if it is written in the repo, not in chat.

**Forge works in rounds, not one session per spec.** In one talking session the owner and the agent go through bugs, holes and new features, and each becomes a spec in the repo. The owner approves the ones they want, here, in this session. Later one build session (skill `build`) takes every approved spec at once. So:

- **This skill never builds.** No code, no branch, no subagent that builds, even when the spec is small and the owner says yes. When the owner says "build it", tell them the spec is in the queue and that `/forge:build` in a new session builds the whole queue.
- **Approvals happen here, and only here.** The owner's yes is written into the spec file. The build session reads it from the file and does not ask again.

## 1. Write the spec

Follow the repo's existing spec format and folder if it has one (`specs/` or `docs/specs/`). Otherwise `specs/NNN-short-name/spec.md`, with the next free number. One spec per thing the owner wants: a bug fix and a new feature are two specs, so either can wait without holding the other back.

The first lines are the header. Forge reads them to build the queue, so keep these labels (English or Norwegian):

```
# <Title in the owner's words>
In plain words: two or three sentences the owner can check.
Status: Draft
Depends on: none            (or only the numbers of specs that must be built first: 003, 004)
Door: two-way               (or one-way: needs the owner's yes before merge)

## Why            the problem and who has it
## What           what the user can do afterwards (glossary words)
## Not included   what is deliberately left out
## How we will know it works
                  acceptance points the owner can try by hand, and the automatic checks that prove each one
## Decisions      links to decision records; one-way doors called out
## Risks and experts
                  what can go wrong; which expert must look, if any (agent rule 15)
## Steps          filled in below
```

Status words: `Draft` (Utkast), `Approved by owner YYYY-MM-DD` (Godkjent), `Built` (Bygget, waiting for merge), `Done` (Ferdig, merged), `Blocked` (Stoppet, with the reason). The first status word in the line counts.

Rules: no technical menu for the owner. Every acceptance point is something that can be shown with a command, a test or a screenshot. Requirements for security and privacy are included from the start (skill `compliance-guard`, mode gate, when the project is enrolled). A new dependency, tool or paid service goes in the spec, so the owner says yes to it here and not in the middle of a build (agent rule 5).

## 2. Steps

Split the work into steps inside the spec, under `## Steps`. Steps are for the builder, not separate sessions:

- Each step is one piece that works on its own and can be checked on its own. If you cannot say what is done in one sentence, split it.
- Order them so each step leaves the code working. The first step is the thinnest slice that shows something real end to end.
- Mark each: how it is checked, and if it is a one-way door.
- A spec too big for one build round (roughly more than a day of work, or many systems at once) is two specs, the second with `Depends on` the first.

```
- [ ] <Step>. Done when: <the acceptance point and the check that proves it>.
```

Follow the repo's existing task list if it has one (for example a shared task file); link the spec from there.

## 3. Approve

Show the owner each spec in plain words: what changes for the user, what it costs, which doors are one-way, which need an expert. Ask once for all specs together: "Which of these do you want in the next build round?"

- The owner says yes to a spec: set `Status: Approved by owner YYYY-MM-DD` in the file, with their words in «quotes» if they gave a short reason. Nothing else on that line: the queue holds back an approved spec whose line has other notes, because a note like "merged" can hide that it is already built. Older status text goes after `Before that:`. Commit the spec files on a branch (or on `main` if the repo works that way; specs are documents, not code).
- No answer, or "later": leave it `Draft`. It stays in the queue and does not get built.
- A "should we?" is a question, not a yes.

## 4. Show the queue and hand over

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/spec-queue.mjs"` in the project root. It lists every spec with its status and shows the next build round in waves (specs in the same wave can be built side by side; a one-way door goes alone, last; something that depends on a draft waits).

Tell the owner in plain words, for example: "Three specs are approved and in the queue: 007, 008, 009. 007 and 008 can be built at the same time, 009 after 007. When you are ready, start a new session and write `/forge:build`. It builds all three and gives you one report and one pull request."

Then stop. Do not start the build in this session.

## 5. Tidy the specs already in a repo ("tidy", "rydd specene")

Projects that used Forge before rounds have specs spread around with their status written as history in prose ("Approved 24.11. Built on branch ka-04."). The queue does not trust those: a spec that needs tidying is never built. Run this once per project after updating Forge, and again when the queue script reports something to tidy.

1. First make sure the project's agent rules are the current ones (rule 16 describes rounds): `node "${CLAUDE_PLUGIN_ROOT}/scripts/health.mjs"` says when they are stale, and skill `harden` refreshes them with the owner's yes. Then run `node "${CLAUDE_PLUGIN_ROOT}/scripts/spec-queue.mjs"`. It lists the specs it reads (in `specs/`, `docs/specs/`, and loose `SPEC-*.md` files in `docs/` or the root), what needs tidying in each, and other documents that may be specs ("Outside the queue").
2. For each one, find the **real** status from evidence, not from the old text: the repo's task list (for example `docs/OPPGAVER.md`), `git log --oneline --grep <id>`, whether its branch is merged into `main` (`git branch -r --merged origin/main`), merged pull requests, and the code itself. Hand this to an `explorer` subagent (haiku) when there are many. Write down the proof for each.
3. Decide per document:
   - **A spec** (something to build, with a "done when"): it gets a clean header. Merged: `Done`. Built but not merged: `Built`. Approved by the owner and not built: `Approved by owner <date>` (the date and words from the old text). Partly built: split the rest into a new spec, or keep it `Approved` and tick the steps that are done. Parked or stopped: `Blocked` with the reason. Unsure: `Draft`, and say so.
   - **Not a spec** (a design note, a plan, an expert brief, the task list): leave it as it is.
4. Show the owner **one table** in plain words: file, what it is about, status now, status after, the proof in a few words. Ask once: "Shall I write these statuses?" Nothing changes before their yes.
5. After the yes, change only the top of each spec file:
   - The new `Status:` line first, then `Depends on:` and `Door:`. Keep the old status text after `Before that:` (`Før det:`) on the same line, so nothing is lost. Forge reads only the first status word.
   - Leave the file where it is, and its name. Moving or renaming breaks links from the task list and from other documents: do it only if the owner asks for it.
   - **Never delete a file, a branch or text.** If something looks like a duplicate or dead, list it for the owner and leave it.
6. Run the queue script again and show the result: what is done, what is approved and waiting for `/forge:build`, what is a draft. Commit the headers on their own branch or as one small commit, following the repo's rules.
