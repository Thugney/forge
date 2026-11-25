---
name: health
description: Health check of the codebase: measurable facts first, then the three improvements that matter most, each as a small reversible change. Read-only until the owner says yes. Use when the owner asks "how is the code", "health", "clean up", "technical debt", after a larger piece of work, and during onboarding.
---

# health

The code is the place agents work in. When it gets messy, every later task gets slower, dearer and more wrong. This is agent rule 11 in full. Change nothing in this skill without the owner's yes.

## 1. Measure

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/health.mjs"` in the project root (add `--json` for details). It only reads. It reports foundations (rules, glossary, decision records, standards, pull request template), automatic checks (CI and whether it runs on every push, tests, secret scan, dependency updates, lockfile, strict types, which linter, the `check` script, the lint and size ceilings, and whether the check before push is installed) and size (large files, test files).

Then run the project's own tests, type check and linter, and note what fails.

## 2. Look, where the work is happening

Use the `explorer` subagent, medium effort. Focus on files changed in the last month (`git log --since="1 month ago" --name-only`), because that is where the next task will land.

| Look for | Why it matters |
| --- | --- |
| The same logic copied in several places | A fix in one place leaves the bug in the others |
| Shallow modules: many small files that must all change together | Agents burn context finding them, and miss one |
| A big area (login, bookings, payments) without a small, clear entrance | Nobody can change it safely |
| Tests that only repeat the code, or important behaviour with no test from the outside | Green checks that prove nothing |
| Names that do not match `GLOSSARY.md`, or one thing with several names | Owner and agents talk past each other |
| Code nobody calls | Noise that misleads |
| Payments, login or personal data without tests | A one-way door without a guard |
| Decisions that are hard to undo with no decision record | The next agent will undo them by accident |

## 3. Report

In the owner's language, plain words, at most **three** findings, most valuable first. For each:

- what the problem is, with one concrete place (file) as the example
- why it matters for the product: slower changes, risk of bugs, risk for customers
- the fix as a before and after in one or two lines each
- size (small, medium, large) and whether it is a two-way door

Then one line each for anything the measuring found that takes minutes to fix (for example a missing pull request template: skill `onboard`). Explain each technical term once, and propose new words for the glossary.

## 4. Fix, only after a yes

Each chosen fix is its own small pull request through skills `build`, `review` and `pr`. Behaviour must not change: the tests pass before and after. A large fix becomes a spec (skill `spec`). Never mix a clean-up into a feature pull request.

## Running it on a schedule

A daily automatic clean-up pull request is possible later, for two-way doors only, with the owner sampling the results. Do not set it up unless the owner asks for it.
