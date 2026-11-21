---
name: checks
description: Set up or tighten the automatic checks that keep agents honest: strict TypeScript with no `any`, a linter where warnings fail, tests that run fast, and CI that blocks a pull request when any of them is red. Use when a project has no linter, CI, type check or tests, when the owner asks to "constrain the agent", "make it strict", "set up CI/linting/tests" or "make the tests faster", after a retro adds a rule, and when the health check reports missing checks.
---

# checks

A rule an agent can forget is a hope. A check that fails the build is a fact. This skill turns the written standards into tools: "always choose determinism when you have a choice". The agent cannot slip past these, and neither can a tired human.

## 1. The four layers (all tools, not promises)

| Layer | Tool | Stops |
| --- | --- | --- |
| While the agent edits | Forge's guard hook (runs after every edit in an enrolled project) | New `any`, `@ts-ignore`, `eslint-disable`, skipped tests, `"strict": false`, `--no-verify`, force-push. The agent is told at once and must undo it or justify it to the owner |
| Before a commit | The pre-commit secret scan from skill `harden` | Secrets |
| On every pull request | CI: install from lockfile, type check, linter with zero warnings, tests, secret scan | Anything the layers above missed |
| At merge | Branch protection on `main` that requires the CI checks | Merging red. On a private repo this needs a paid GitHub plan: tell the owner the price; without it the merge skill refuses red checks, which is a rule and not a wall |

## 2. Measure first

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/health.mjs"`. Look at "Automatic checks": CI, tests in CI, linter, strict TypeScript, lockfile, dependency updates, and the count of places where a check is switched off. Time the existing checks once (`time npm test`).

## 3. Set up what is missing

Decide yourself (agent rule 12). Tell the owner in one message what will be added, that it needs these development tools installed (agent rule 5: their yes), and that nothing a customer sees changes. Then one pull request per layer, smallest first.

**TypeScript.** `"strict": true` in `tsconfig.json`, plus `"noUncheckedIndexedAccess": true` for new projects. A `typecheck` script: `tsc --noEmit`.

**Linter.** Copy `${CLAUDE_PLUGIN_ROOT}/templates/checks/eslint.config.mjs` and check the typescript-eslint documentation for the current setup before installing. It uses type-aware rules, makes `no-explicit-any`, `@ts-ignore` and unhandled promises errors, and the `lint` script uses `--max-warnings 0` so a warning fails. If the project already has a linter, keep it and add the missing rules; do not swap tools.

**Tests.** The runtime's own runner or the one the project has. Tests check behaviour from outside a module (standards S8). A `test` script that runs everything, and a way to run one file.

**CI.** Copy `${CLAUDE_PLUGIN_ROOT}/templates/checks/ci-node.yml` to `.github/workflows/checks.yml` and match the script names. Actions stay pinned to a full commit SHA. Keep the 10-minute limit.

**Other languages.** Same four parts with the language's official tools (Python: a type checker, Ruff, pytest; PHP: PHPStan, PHPUnit). Write the choice in a decision record.

## 4. Existing code that fails the new checks (the ratchet)

Never switch the check off, and never rewrite the codebase in one go.

1. Turn the check on. Count the failures.
2. Fix what is quick and safe.
3. For the rest, record the current number as the ceiling (for example ESLint's [bulk suppressions](https://eslint.org/docs/latest/use/suppressions) file, or a per-folder override that lists the old files by name). New and changed code must pass in full.
4. The ceiling may only go down. Write the number in an issue, and lower it in small pull requests (skill `health`).

The owner sees one number that shrinks, not a wall of errors.

## 5. Keep them fast

Slow checks get skipped, and slow feedback makes agents worse. Targets: one module's tests in seconds, the full run under about five minutes in CI.

- Find the slowest tests first (the runner's own timing report). Measure before and after.
- Usual causes: a real network or a real sleep in a test, a database started per test instead of per run, no parallel running, building more than the test needs.
- Then: run in parallel, split a large suite across CI jobs (sharding), cache dependencies. Never make tests fast by deleting what they check.
- While building, run only the tests for what changed; run everything before the pull request.

## 6. Tighten over time

Each retro (skill `retro`) may add one check. Prefer, in order: a type, a lint rule that already exists, a test, a small custom lint rule. Remove a check only with a dated note saying why.
