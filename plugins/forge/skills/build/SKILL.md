---
name: build
description: Build one small job or one ticket the senior-engineer way: test first where possible, verify with real evidence, then independent review and a pull request. Use when the owner says build, implement, fix or "do ticket N", after the request is clear (skill grill) or a spec is approved (skill spec).
argument-hint: "[ticket number, issue, or the small job]"
---

# build

One task or ticket per session (agent rule 16). If this session already holds a long conversation, write down what is agreed and start fresh.

## 1. Before code

1. Read the ticket or the agreed summary, the spec, `GLOSSARY.md`, the relevant decision records and `docs/engineering/standards.md`.
2. No clear "done when"? Go back to skill `grill`. Bigger than one session? Go back to skill `spec`.
3. Work on a branch, never on `main`. Follow the repo's branch and commit rules.
4. A step that is a one-way door (agent rule 9): stop and get the owner's yes first.

## 2. Build

- Write or update the test that shows the behaviour **from outside the module** first, see it fail, then make it pass. If a test is truly not possible, say why and how it was checked instead.
- Stay inside the ticket. Something else looks broken: note it for the owner, do not fix it here.
- Use glossary words for names. Put logic where related logic already lives; do not copy a block that exists.
- A technical choice comes up: decide with the ladder and write a decision record if it is hard to undo (skill `senior-engineer`). A new dependency needs the owner's yes: tell them what it is for, what it costs, its licence and who maintains it, not how it works.
- Never weaken a check to get green: no skipped tests, no `any`, no disabled lint rules, no `--no-verify`. In an enrolled project a guard hook reports this the moment it happens. If the project has no linter, type check, tests or CI yet, say so and propose skill `checks`.
- While building, run the tests for what you changed after each step; they must take seconds. Run everything before the pull request.

## 3. Verify (switch to high effort here)

Run everything the project has and keep the real output: tests, type check, linter, build. Then try the change the way a user would: run the app, click through it or call the API, and take a screenshot or copy the output. Try to break it: empty input, wrong user, the same request twice, a provider that is down. Name the source of each proof (ci, local run, simulator, code read). A simulator is never proof of the real thing.

If the same fix fails twice, stop, write down what was tried, and start a fresh session.

## 4. Review and pull request

1. Skill `review`: a fresh `reviewer` subagent checks scope, standards and security. Fix every "must fix" and run the checks again.
2. Skill `pr`: open the pull request with evidence and merge risk.
3. Tell the owner in plain words what to try, and what you did not test.

## Several tickets at once

Default is one ticket at a time, in order. Running tickets in parallel (one subagent per ticket, each in its own git worktree, merged into one pull request) is allowed only when the owner asks for it, the tickets do not touch the same files, and every ticket is a two-way door. Each parallel result still goes through `review`. A new worktree has the checks from git but not the dependencies: run `npm ci` in it first, and `npm run check` before its result is merged (skill `checks`, part 5).
