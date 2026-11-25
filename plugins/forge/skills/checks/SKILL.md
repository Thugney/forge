---
name: checks
description: Set up or tighten the automatic checks that keep agents honest: strict TypeScript with no `any`, a linter where warnings fail, ceilings so old findings and big files can only shrink, one fast `npm run check` before every push, tests that run fast, and CI that blocks a pull request when any of them is red. Use when a project has no linter, CI, type check or tests, when the owner asks to "constrain the agent", "make it strict", "set up CI/linting/tests" or "make the tests faster", when a new project or worktree is set up, after a retro adds a rule, and when the health check reports missing checks.
---

# checks

A rule an agent can forget is a hope. A check that fails the build is a fact. This skill turns the written standards into tools: "always choose determinism when you have a choice". The agent cannot slip past these, and neither can a tired human.

## 1. The five layers (all tools, not promises)

| Layer | Tool | Stops |
| --- | --- | --- |
| While the agent edits | Forge's guard hook (runs after every edit in an enrolled project) | New `any`, `@ts-ignore`, `eslint-disable`, skipped tests, `"strict": false`, hand-edited ceilings, `--no-verify`, force-push, a redirected hooks folder. The agent is told at once and must undo it or justify it to the owner |
| Before a commit | The pre-commit secret scan from skill `harden` | Secrets |
| Before a push | `npm run check` (type check, linter with a ceiling, file size; about 20 seconds) in a pre-push hook the **owner** installs | Broken code reaching GitHub, from any worktree |
| On every pull request | CI: install from lockfile, type check, linter, file size, tests, secret scan | Anything the layers above missed |
| At merge | Branch protection on `main` that requires the CI checks | Merging red. On a private repo this needs a paid GitHub plan: tell the owner the price; without it the merge skill refuses red checks, which is a rule and not a wall |

## 2. Measure first

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/health.mjs"`. Look at "Automatic checks": CI, tests in CI, linter (and which one), strict TypeScript, lockfile, dependency updates, the `check` script, the ceilings, whether the check before push is installed, and the count of places where a check is switched off. Time the existing checks once (`time npm test`).

## 3. Set up what is missing

Decide yourself (agent rule 12). Tell the owner in one message what will be added, that it needs these development tools installed (agent rule 5: their yes), that it costs nothing, and that nothing a customer sees changes. Then one pull request per layer, smallest first. The templates are in `${CLAUDE_PLUGIN_ROOT}/templates/checks/`. They use Node built-ins only, so they need no extra packages.

**TypeScript.** `"strict": true` in `tsconfig.json`, plus `"noUncheckedIndexedAccess": true` for new projects. A `typecheck` script: `tsc --noEmit`.

**Linter: which one.** If the project already has a linter, keep it and add the missing rules; do not swap tools. Otherwise:

- **Default: ESLint with typescript-eslint**, type-aware. Copy `eslint.config.mjs` and check the current setup on [typescript-eslint.io](https://typescript-eslint.io/getting-started/typed-linting/) before installing.
- **TypeScript 7 or newer: Oxlint, type-aware.** TypeScript 7 (the compiler rewritten in Go) has no JavaScript API, and typescript-eslint supports only TypeScript `>=4.8.4 <6.1.0` ([dependency versions](https://typescript-eslint.io/users/dependency-versions/)), so it cannot run there. Install `oxlint` and `oxlint-tsgolint` as devDependencies and copy `oxlintrc.json` to the project as `.oxlintrc.json` (the same Forge rules, with `options.typeAware`; in Forge it has no leading dot so Oxlint does not read it as a nested config). Check the current packages and flags on [oxc.rs type-aware linting](https://oxc.rs/docs/guide/usage/linter/type-aware.html) and the installed TypeScript version (`npx tsc --version`) before installing. Oxlint's type-aware mode is newer than typescript-eslint and covers most, not all, of its type-aware rules; say so in the decision record, and switch back when typescript-eslint supports the project's TypeScript.

Write the choice in a decision record either way. Both carry the same rules: no `any`, no `@ts-ignore`, promises must be handled, `no-unsafe-*`, no unused variables, `eqeqeq`, and unused disable comments are themselves findings.

**The scripts.** Copy into `scripts/` next to the project's `package.json` (which may be a subfolder of the repo; everything works from there): `lint-ratchet.mjs`, `size-ratchet.mjs`, `ratchet-common.mjs`, `install-hooks.mjs`, and `hooks/pre-push` (as `scripts/hooks/pre-push`). Both linter templates leave these four scripts out: they are plain JavaScript tools tested in Forge, and type rules would only fill the ceiling with noise. Keep that list if the project already has its own linter config. Add this line to `.gitattributes`, so the hook keeps Unix line endings on Windows: `scripts/hooks/* text eol=lf`. Then in `package.json`:

```json
"typecheck": "tsc --noEmit",
"lint": "node scripts/lint-ratchet.mjs",
"lint:update": "node scripts/lint-ratchet.mjs --update",
"check:size": "node scripts/size-ratchet.mjs",
"check": "npm run typecheck && npm run lint && npm run check:size",
"hooks:install": "node scripts/install-hooks.mjs"
```

Run `npm run lint:update` and `npm run check:size -- --update` once to write the ceilings (`checks/lint-baseline.json`, `checks/size-baseline.json`), even when they are empty, and commit them. `npm run check` should take about 20 seconds; if it takes much longer, look at what the type check reads before anything else.

**The check before push.** The hook runs `npm run check` before every push, and stops the push when dependencies are missing (a new worktree without `npm ci`). `install-hooks.mjs` puts it in the repo's shared git folder, so one install covers every worktree, and it never overwrites a pre-push hook that is not its own. **You do not install it.** The tool's safety filter blocks agents from installing git hooks, and that is right: a hook runs code on the owner's machine. Ask the owner, in one line, to run `npm run hooks:install` in a terminal in the project folder. Never work around this: no writing to `.git/hooks`, no `core.hooksPath`, no copying the file by another route. Until the owner has run it, say "the check before push is not installed yet" in every summary. Never skip the hook with `--no-verify` (agent rule 7).

**Tests.** The runtime's own runner or the one the project has. Tests check behaviour from outside a module (standards S8). A `test` script that runs everything, and a way to run one file.

**CI.** Copy `ci-node.yml` to `.github/workflows/checks.yml` and match the script names. It runs on pull requests and by hand (`workflow_dispatch`), **not on every push to `main`**, cancels an older run on the same pull request, and checks out with full history so the ceilings on `main` apply in CI too. Actions stay pinned to a full commit SHA. Keep the 10-minute limit. Tell the owner why, in money: on a private repo, GitHub Actions is paid per minute. GitHub Free includes $12 of runner time a month, about 2,000 minutes on standard Linux at $0.006 a minute; public repos are free ([GitHub's prices](https://docs.github.com/en/billing/concepts/product-billing/github-actions)). Work reaches `main` through a pull request that already ran the checks, so a second run on `main` spends minutes for little. Ask the owner to look at the billing page in their GitHub settings for what the account actually uses. If the project already runs CI on every push, propose the change in one line with that reasoning; the owner decides, because it is about money. The trade-off to say plainly: a push straight to `main`, without a pull request, is then checked only by the pre-push hook on the machine that pushes. Where agents push to `main` directly, the hook must be installed, or work goes through pull requests.

**The checks cannot be weakened in the same pull request.** `ci-node.yml` replaces the three ceiling scripts with their copies on the base branch before it runs them, and calls them with `node scripts/…`, not through the `package.json` scripts the pull request could change. Keep that step and those two lines when you match the script names. Also copy `checks-changed.yml` to `.github/workflows/checks-changed.yml`. GitHub runs it from the base branch (`pull_request_target`), so a pull request cannot switch it off. It never runs code from the pull request, only reads the names of the changed files, and puts a warning and a list on every pull request that touches the ceiling scripts, the git hooks, the workflows, the linter or TypeScript settings, `checks/` or the package files. Tell the owner plainly what this does and does not do: the owner works alone and agents push under the owner's account, so nothing in CI can stop an agent that wants to weaken a check; this makes sure it never happens silently, and the merge skill asks the owner for an explicit yes on every pull request with the mark. Forge is one layer, never the only security control.

**Other languages.** Same parts with the language's official tools (Python: a type checker, Ruff, pytest; PHP: PHPStan, PHPUnit). The size ceiling works for any language in a repo that has Node; otherwise use the tool's own baseline (Ruff and PHPStan both have one). Write the choice in a decision record.

## 4. Existing code that fails the new checks (the ratchet)

Never switch the check off, and never rewrite the codebase in one go.

1. Turn the check on. Count the failures.
2. Fix what is quick and safe.
3. For the rest, write the ceiling: `npm run lint:update` counts findings per file and rule; `npm run check:size -- --update` lists files over 500 lines with their length. New code, and new files, must pass in full. (A project that already uses ESLint's own [bulk suppressions](https://eslint.org/docs/latest/use/suppressions) may keep them; the ratchet script adds the guards below.)
4. The ceiling may only go down. Lower it in small pull requests (skill `health`): fix findings, run the update, commit the smaller file.

The owner sees one number that shrinks, not a wall of errors. How the ceiling is protected, so none of this can be quietly undone:

- **`--update` only lowers.** It refuses while anything is over the ceiling.
- **The copy on `main` always applies**, as well as the local file, and the lowest number wins. Editing or deleting the local file cannot raise it, and CI sees `main` because it checks out with full history. The guard hook also flags a hand edit of a ceiling file.
- **A broken linter cannot look green.** The lint script stops with exit code 2 (never "ok") when Oxlint writes to stderr or ESLint crashes, when every type-based finding (`no-unsafe-*`) vanishes at once (type checking has probably stopped working), or when the count falls by more than 20% in one run (for ceilings of 50 findings or more). If a big drop is real, run `npm run lint:update -- --confirm-drop` only after checking that the linter still finds a planted mistake, and say so in the pull request.
- **Moving code moves its findings.** Moving old code with findings into a new file makes those findings new; fix them.
- **Changing the settings is a decision.** The limit and the exempt files (language resources, generated code, migrations) stand at the top of `size-ratchet.mjs`. Changing them goes in the pull request with a reason, and the reviewer checks it. The guard hook flags any edit of the three ratchet scripts, rules switched `"off"` or files added to the ignore list in the linter config, and `--confirm-drop`; each needs a reason told to the owner. A reviewer also checks the `lint`, `check:size` and `check` scripts in `package.json`, which the hook does not watch.
- **Renaming moves the size too.** A renamed or moved file over 500 lines counts as new and must be under the limit; split it while moving.

## 5. Worktrees and new machines

The checks belong to the repo, so every worktree gets them from git: the scripts, the ceilings, the config and CI. Two things do not come with git:

- **Dependencies.** Each worktree needs its own `npm ci` before `npm run check` can run; the hook stops a push and says so.
- **The hook.** Installed once per clone, in the shared git folder, it covers all worktrees of that clone. A new clone or a new machine needs `npm run hooks:install` again, by the owner.

When you create a worktree for parallel work (skill `build`), run `npm ci` in it and `npm run check` before its pull request.

## 6. Keep them fast

Slow checks get skipped, and slow feedback makes agents worse. Targets: `npm run check` in about 20 seconds, one module's tests in seconds, the full run under about five minutes in CI.

- Find the slowest tests first (the runner's own timing report). Measure before and after.
- Usual causes: a real network or a real sleep in a test, a database started per test instead of per run, no parallel running, building more than the test needs.
- Then: run in parallel, split a large suite across CI jobs (sharding), cache dependencies. Never make tests fast by deleting what they check.
- While building, run only the tests for what changed; run everything before the pull request.

## 7. Tighten over time

Each retro (skill `retro`) may add one check. Prefer, in order: a type, a lint rule that already exists, a test, a small custom lint rule. Remove a check only with a dated note saying why.
