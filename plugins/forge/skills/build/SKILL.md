---
name: build
description: Build every approved spec in one session (a build round): the session leads, gives each spec to a subagent on the model that fits, runs independent specs side by side, checks everything, gets an independent review and opens one pull request with one report. Use when the owner says build, implement, "build the queue", "bygg det som er godkjent", or names one approved spec; also for one small agreed fix with a clear "done when".
argument-hint: "[nothing for the whole queue, a spec number, or the small job]"
---

# build

One build session per round, not one session per spec (agent rule 16). The owner already approved the specs in the talking session (skill `spec`); the approval is the `Status:` line in each spec file. Do not ask for it again.

This session is the **leader**. It plans the round, hands each spec to a subagent, checks and joins the results, and reports. It writes little code itself, so it stays short enough to finish the round.

## 1. Read the queue

1. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/spec-queue.mjs"` in the project root (`--json` for the details). It lists every spec with its status and puts the approved ones in **waves**: specs in the same wave do not depend on each other and can be built side by side; the next wave starts when the one before is built; a one-way door goes alone, after the others; a spec that depends on a draft, a blocked spec or a missing one waits. A spec that depends on one that is `Built` but not merged into `main` also waits: building on code that is not on `main` yet is what makes merges crash.
2. Tidy first: a spec marked `Built` whose pull request is merged into `main` gets `Status: Done`.
3. Read each approved spec, `GLOSSARY.md`, the relevant decision records and `docs/engineering/standards.md`. Read `HANDOFF.md` if it exists: a round that stopped halfway continues from there, on the same branch.
4. What to build:
   - No argument: every approved spec in the queue.
   - A spec number: only that spec (and nothing it waits for).
   - A small agreed job without a spec (one bug, a few files, a clear "done when"): build it as a round of one, the same steps below.
   - Nothing approved: say so, show the drafts, and point to skill `spec`. Do not build drafts.
5. A spec without a clear "done when" goes back to skill `spec`; do not guess. Do the rest of the round.

## 2. Plan the round, and tell the owner once

For each spec pick the model with skill `model-router` (Anthropic's guide, applied to code). `<plugin>` is the name in the plugin's `plugin.json` (normally `forge`):

| The spec is | Subagent | Model |
| --- | --- | --- |
| Well-scoped: clear steps, a few files, one page or component, a simple bug, tests for known code | `<plugin>:builder` | `sonnet` |
| A feature in an existing app, an integration (login, payments, APIs), debugging, a change across several modules. Also when unsure | `<plugin>:builder` | `opus` |
| Needs an architecture plan first: a new system, a migration, a data model across the whole stack | `<plugin>:architect` writes the plan, then `<plugin>:builder` builds it | `fable` for the plan only, then `opus` or `sonnet` |
| Only finding and reading files before the round | `<plugin>:explorer` | `haiku`, never for writing code |

Always set the model explicitly when you start a subagent. You cannot change this session's own model; if it is clearly wrong for leading the round, say so once (`/model opus`).

Then tell the owner in one short message, in plain words, and **start without waiting**: which specs are in the round, the waves, which model builds each and why in a few words, and anything that will stop for their yes. A one-way door spec gets **its own pull request**, built last on top of the round branch, so its yes at merge does not hold back the rest. Example: "Round: 007 and 008 now, side by side (Sonnet, small fixes), then 009 (Opus, touches login, needs your yes before merge). 010 waits for 006, which is still a draft."

## 3. Build, wave by wave

1. Make one branch for the round from an up-to-date `main` (`git fetch origin` first; for example `build/YYYY-MM-DD`, or the repo's own branch rule). Never build on `main`. Specs that depend on each other in the same round are built in order on this one branch, so B is built on top of A and they cannot conflict with each other.
2. **Several specs in a wave (at most three):** start one subagent per spec at the same time, each in its own git worktree (`isolation: "worktree"` in Claude Code) branched from the round branch. **One spec in a wave, or a one-way door:** one subagent, or build it in this session if it is tiny.
3. Give each subagent a full brief, because it knows only what you write: the spec file path, the steps, the "done when", the repo's checks (`npm ci` first in a new worktree, then the test command and `npm run check`), the rules below, and "report back: what changed, which checks you ran with their real output, what you did not test".
4. Rules every builder follows:
   - Write or update the test that shows the behaviour **from outside the module** first, see it fail, then make it pass. If a test is truly not possible, say why and how it was checked instead.
   - Stay inside the spec. Something else looks broken: note it for the owner, do not fix it here.
   - Use glossary words for names. Put logic where related logic already lives; do not copy a block that exists.
   - A technical choice: decide with the ladder and write a decision record if it is hard to undo (skill `senior-engineer`). A new dependency that the spec does not name: stop that spec and report; it needs the owner's yes (agent rule 5).
   - Never weaken a check to get green: no skipped tests, no `any`, no disabled lint rules, no `--no-verify`. If the project has no linter, type check, tests or CI yet, say so and propose skill `checks`.
   - UI: rule 20 and skill `ui` (screenshots at 390 px and desktop, every state, keyboard, right-to-left where the product has it).
5. When a subagent reports back, the leader checks it, not trusts it: read the diff, merge its branch into the round branch, run the tests and `npm run check` there, and keep the real output. Specs in one wave can still touch the same file: if a merge conflicts, resolve it in the round branch and run the checks again, or build that spec again on top.
6. Set the spec's status line to `Status: Built (<date>, round branch <name>). Before that: <the old status text>`, tick its steps, and commit: one commit per spec on the round branch. If the repo has its own task list (for example `docs/OPPGAVER.md`), update the spec's rows there the same way, and mark them in progress with your name and date when you start, as the repo's rules say; never take a task someone else marked in progress in the last two days.
7. A spec fails: run its subagent again one model up (sonnet to opus, opus to fable) with what went wrong. Fails twice: set `Status: Blocked` with the reason in one line, keep the work out of the round branch, and go on with the specs that do not depend on it. Never hold the whole round for one spec.
8. Next wave starts from the updated round branch.

## 4. Verify the whole round (switch to high effort here)

Run everything the project has on the round branch and keep the real output: tests, type check, linter, build. Then try each spec the way a user would: run the app, click through it or call the API, and take a screenshot or copy the output. Try to break it: empty input, wrong user, the same request twice, a provider that is down. Name the source of each proof (ci, local run, simulator, code read). A simulator is never proof of the real thing.

## 5. Review and one pull request

1. Skill `review`: a fresh `reviewer` subagent checks the whole round against each spec's "done when", the standards and security. For a round of more than three specs, one reviewer per spec, side by side (they only read). Fix every "must fix" and run the checks again.
2. Just before the pull request: `git fetch origin` and merge `origin/main` into the round branch (never rebase, never force-push), and run the checks again. `main` may have moved while the round ran.
3. Skill `pr`: one pull request for the two-way specs of the round, with one section per spec (what changed for the user, proof, door), the specs that were blocked or waited and why, and what was not tested.
4. Delete `HANDOFF.md` if this round wrote one; it never goes to `main`.
5. Merge goes through skill `merge`. A one-way door in the round needs the owner's explicit yes there; the rest follows the repo's merge rules.

## 6. Report once

One short message to the owner in plain words: what is built (per spec, one line each), what to try by hand, what is blocked or waiting and why, and the pull request link. Questions only if something needs their yes.

## If the round gets long

The leader's session can still fill up. When Forge warns, or the session is compacted: finish the step you are in, then skill `handoff` with the round branch, which specs are `Built`, which is in progress, and "next step: `/forge:build` continues the round". The statuses in the spec files show what is left, so a new session picks up the same round without asking the owner anything again.

## Tools without subagents

Codex, and T3 Code with Codex, cannot start subagents with a chosen model. There the leader builds the specs one by one in the same order, on the same round branch, and still opens one pull request. Say this once to the owner.
