# Changelog

## Unreleased (build rounds: one talking session, one build session)

- Rule 16 and skills `spec`, `build`, `grill`, `merge`, `senior-engineer`: Forge works in rounds, not one session per spec. `spec` writes each bug, hole or feature as a spec with a header Forge reads (`Status`, `Depends on`, `Door`), gets the owner's yes for all of them at once in the file, and **never builds**. `build` with no argument takes every approved spec: the session leads, gives each spec to a subagent on the model that fits (Sonnet for well-scoped, Opus for features and integrations, Fable only for an architecture plan, Haiku only for searching), runs up to three independent specs side by side in their own worktrees, checks and joins each result, sets `Built` or `Blocked`, and ends with one review, one pull request and one report. Codex builds the specs one by one.
- New `scripts/spec-queue.mjs` (only reads): every spec with its status, and the next round in waves (dependencies first, a one-way door alone and last, a spec waiting for a draft or a blocked spec is left out with the reason).
- Tidy: `/forge:spec tidy` sorts out specs already spread around a project. The queue also reads loose `SPEC-*.md` in `docs/` and the root. A spec whose status is history in prose, or that lacks `Depends on`/`Door`, is never built until tidied; the agent finds the real status with proof, shows one table, gets one yes, and only writes a new status line at the top (the old text kept after `Before that:`). Nothing is moved or deleted.
- Dependencies: a spec that depends on one that is built but not merged into `main` waits for it; dependent specs in the same round are built in order on one branch; the round branch takes in `main` before its pull request, and `merge` never merges a spec before what it depends on is on `main`.
- Session start names approved specs waiting for a round and specs that need tidying. The router sends "build the approved specs" to a build round and "rydd specene" to tidy, and new features to a spec instead of building.
- Forge's own specs 000 to 005 are marked done; spec 006 describes this change. After updating: run `/forge:harden` per project for the new rule 16, then `/forge:spec tidy`.

## 3.0.0-preview.8 (checks that hold, not just instructions)

### From an outside review: a pull request cannot weaken its own checks, the reviewer only reads, harden reports honestly

- CI template: the ceiling scripts run from the base branch and are called directly (`node scripts/…`), not through `package.json`, before the pull request's own scripts. New template `checks-changed.yml` (on `pull_request_target`, so GitHub runs the base branch's copy; it never runs pull request code, only reads the changed file names) warns on every pull request that touches the ceiling scripts, hooks, workflows, linter, TypeScript or package files, renames included. Skills `pr` and `merge` require the owner's explicit yes for such pull requests.
- The `reviewer` agent only reads: new guard hook `reviewer-guard.mjs` (PreToolUse on Bash) splits the command the way the shell would, refuses every character the shell can expand, and allows per command only known read options; no paths outside the project, no secret files. Other agents are left alone. Skill `review` compares `git status` and `HEAD` before and after a review.
- `harden` ends with `Result: HARDENED`, `PARTIAL` or `FAILED` (exit 0, 3, 1). Kept conflicts are listed (also in the repo's `.claude/settings.json`), every written file is read back, and an `apply` that checked nothing is FAILED.
- Secret scan: a placeholder is judged on the whole value and needs a clear placeholder word, so a real key containing "test" or a password like `Password2024!` is flagged.
- Forge runs its own checks: `npm run check` (Oxlint, lint and size ceilings) and CI with the base-branch scripts. The Oxlint template is now `templates/checks/oxlintrc.json` (copy it to a project as `.oxlintrc.json`); `lint-ratchet.mjs` skips `--type-aware` when the config says `"typeAware": false`.
- README and skill `harden`: Forge is one layer, never the only security control.
- Spec: `specs/005-kontroller-som-holder/spec.md`. Three independent reviews; their findings are fixed. Not tested in a real GitHub Actions run, or with `agent_type` from a real subagent. To get the new CI templates in a project: run `/forge:checks`.

### README describes the checks

- README: "Tools that enforce it" and the table of what is enforced now describe Oxlint, the ceilings, `npm run check`, the check before push (`npm run hooks:install`, which only the owner runs) and CI on pull requests only. The `handoff` and `retro` rows say what each one does.

## 3.0.0-preview.7 (checks from Eriteach Vert in every project, and skill site)

### Checks from Eriteach Vert in every project: Oxlint, ceilings, check before push, CI on pull requests

- Skill `checks`, linter choice: ESLint with typescript-eslint stays the default. On TypeScript 7 or newer, which typescript-eslint cannot read (it supports `>=4.8.4 <6.1.0`), the agent uses Oxlint in type-aware mode (`oxlint` + `oxlint-tsgolint`) with the new template `templates/checks/.oxlintrc.json`, carrying the same Forge rules. The agent checks current versions in the official docs first.
- New templates (Node built-ins only, so no extra packages): `lint-ratchet.mjs` (Oxlint or ESLint) and `size-ratchet.mjs` give old lint findings and files over 500 lines a ceiling that can only go down, in `checks/lint-baseline.json` and `checks/size-baseline.json`. The ceiling on `main` always applies too, so editing or deleting the local file cannot raise it. The lint script stops with exit code 2, never "ok", when the linter writes errors or crashes, when every type-based finding vanishes at once, or when the count falls more than 20% in one run (`--update --confirm-drop` for a real clean-up).
- `npm run check` (type check, linter, file size, about 20 seconds) and a pre-push hook template (`templates/checks/hooks/pre-push`) with `install-hooks.mjs`, which installs it in git's shared folder so it covers every worktree, never overwrites a foreign hook, and refuses when `core.hooksPath` is set. The owner installs it with `npm run hooks:install`: agents are blocked from installing git hooks, and the skills tell them to ask, never to work around it.
- CI template: runs on pull requests and by hand, not on every push to `main` (Actions minutes are paid on private repos: GitHub Free includes $12, about 2,000 Linux minutes, a month), cancels older runs, checks out full history so the ceilings on `main` apply in CI, and has lint and size steps.
- `health` knows Oxlint, and reports the `check` script, the ceilings, whether the check before push is installed, and CI that runs on every push. The guard hook flags a hand-edited ceiling file and a changed `core.hooksPath`.
- Wired into `start`, `onboard`, `build` (parallel worktrees), `merge` (run the checks on `main` after a merge when CI runs only on pull requests), the standard list (rows 15 and 18) and the standards template (S18, S19). Spec: `specs/004-checks-ratchet/spec.md`.
- To get this in a project that is already set up: run `/forge:checks`. Existing files are never overwritten, so the standards rows S18 and S19 change only in new projects.
- After an independent review: the ceiling on `main` now also applies when the project lives in a subfolder of the repo (it was silently skipped there), and the installer and hook support that layout; the installer finds the right git folder from any working folder and writes Unix line endings; the lint script also stops when Oxlint checks no files, ends abnormally, or every finding of a ceiling of 10 or more vanishes; the guard flags every hand edit of a ceiling (also a raise of the same length), edits of the ratchet scripts, linter rules switched off or files ignored, and `--confirm-drop`; health reads only the `on:` trigger, so a Docker `push: true` step or a release on tags is not reported as CI on every push; the skill states the trade-off for pushes straight to `main`.
- Tested with the real Oxlint 1.95 type-aware binary in a throwaway project (findings counted, a new floating promise fails, about 0.7 seconds). Not tested with the real ESLint binary (fake linter with the same JSON), or with a real push through the hook.

### Skill site: the look of what a person sees

- New skill `site`: the craft half of UI work, next to skill `ui` (the process). It makes the agent:
  - pick one of eight styles (warm commerce, editorial luxury, bold industrial, product spotlight, marketplace, tech and AI, dark statement, personal brand);
  - get real photos before anything else, and take the palette from the main photo;
  - follow a section order for that style;
  - use two or three signature details across the page;
  - check its own screenshots against a quality bar, in at least two rounds.
- Part 13 of the skill covers product screens: detail pages, booking and checkout flows, forms, every state, confirmation screens, dashboards and phone patterns. It includes honest pricing (the full total on every step, extras off by default) and hands payment to the provider's own checkout page.
- The order between design skills is now written down in skill `ui`: `DESIGN.md` wins, then `site` for the look, `ui-ux-pro-max` for UX rules (its palettes are ignored once the look is set), `impeccable` for the final polish, and `frontend-design` as a fallback. The prompt router and the `ui-guard` hook name `site`.
- Routing words: "hjemmeside", "forside", "redesign", "nettbutikk", "webshop" and "landing" now count as UI work.
- Reference screenshots: the skill reads `design-references/INDEX.md` (in the project or in `~/.claude/`), opens at most three images, and takes the system, never the pixels. These images are other designers' work, so the baseline `.gitignore` and this repo's `.gitignore` list `design-references/`.
- Tested by building a marketplace home page and a full booking flow (detail page, four-step checkout, confirmation) with the skill, with screenshots at 1440 px and 390 px and a click-through in Playwright. Not yet tested inside a real Claude Code session on Windows, or by a second person.

## 3.0.0-preview.6 (feedback log, and the README says what is in real use)

- Agent rule 19 now includes a feedback log: when the agent writes a handover or finishes a task, it adds a short dated note at the bottom of `docs/engineering/feedback-log.md` (what went wrong, what worked, what would help). The rule lives in `AGENTS.md`, so it also reaches Codex and cloud sessions, once the rules are refreshed (run `/forge:harden` again).
- The log is notes for the owner, not instructions. Nothing changes automatically: no metrics, no self-changing rules. About once a month the owner and an agent read it together with skill `retro` (new step 0), which looks for patterns, proposes at most five changes, waits for the owner's yes, and adds a `Reviewed: YYYY-MM-DD` line.
- New template `templates/feedback-log.md`. `onboard` creates the file when it is missing; skills `handoff` (new step 4) and `pr` say when to add a note. Unlike `HANDOFF.md`, this file stays and is merged into `main`.
- `session-start` hook: when the log has notes that are 30 days old or more and not yet reviewed, a new session is told to mention the monthly review to the owner once. Dates are read from the text of the file, not from the file time. `health` reports the same.
- The prompt router points "read the feedback log", "go through the feedback log" and the Norwegian forms to skill `retro`. Product requests that merely mention feedback or a monthly review are not routed there.
- After an independent review: the note format now stands in rule 19 itself (for tools without the template), the date reading tolerates small format differences and rejects impossible dates, and the routing words were narrowed.
- README: the status now says Forge is in real use and what was seen working, and lists openly what is not proven yet. The version number stays "preview" until those points are proven.
- Not tested in a real Claude Code, Codex or T3 Code session, or on Windows. Whether agents actually write the notes is known only after use.

## 3.0.0-preview.5 (stop early, hand over, start fresh)

- New skill `handoff` and template `templates/handoff.md`: the agent writes `HANDOFF.md` in the repo root (what was asked, what is done with proof, the next step, open questions), commits it on the working branch, and tells the owner to start a new session. The file is deleted when the task is finished.
- Agent rule 16 now says when to stop early and to read `HANDOFF.md` at the start of a session. This is the part that reaches Codex and cloud sessions, once the rules in the project's `AGENTS.md` are refreshed (run `/forge:harden` again).
- `session-start` hook: a new session in an enrolled project is told to read `HANDOFF.md` first. After a compaction (`source: compact`) the agent is told to re-read its files, and the owner sees a warning.
- New hook `session-watch` (UserPromptSubmit): counts messages and hours per session. After 30 messages, or 3 hours since the session started (and at least 5 messages), it shows the owner a warning (`systemMessage`) and tells the agent to offer a handover; it repeats every 15 messages. Limits per project in `forge.json`: `"session": { "maxPrompts": 30, "maxHours": 3, "repeatEvery": 15 }`.
- Why counting and not a percentage: the Claude Code documentation gives hooks no context-usage number, and a plugin may not ship a status line. Forge does not read the undocumented transcript format. Use the tool's own display: the Context card in the desktop app, Context window in T3 Code's thread details, `/context` in the terminal.
- The prompt router points "handoff", "handover", "start a new session" and similar to skill `handoff`. Skills `pr` and `merge` refuse a branch that still holds `HANDOFF.md`.
- Not verified on a real screen: that the desktop app and T3 Code show the warning (`systemMessage`). The documentation says it is shown to the user; the tests only prove the output.

## 3.0.0-preview.4 (UI work follows the design system)

- Agent rule 20: before changing anything a person sees, read `DESIGN.md` and `PRODUCT.md`, use the installed design skill, stay inside the design system, and prove the result in a real browser (phone and desktop width, each state, keyboard, right-to-left) with screenshots in the pull request. The rule lives in `AGENTS.md`, so it also reaches Codex and cloud sessions, which do not load the plugin.
- New hook `ui-guard` (PostToolUse): the first time a session edits a UI file (page, component, style, template or language file) in an enrolled project, the agent is reminded of rule 20 and told which design files exist. It fires on the file being edited, not on the words in the prompt. Once per session (and once per subagent), never blocks. It comes after the first edit, the list of UI files is a best guess, and it is not repeated after a long session is compacted; rule 20 in `AGENTS.md` covers those cases.
- New skill `ui`: read the design system, write `DESIGN.md` from what is already there when it is missing, design every state before code, build inside the system, prove it on a screen, hand over with screenshots. Forge does not copy `impeccable`, `ui-ux-pro-max` or `frontend-design`; it calls the one that is installed, and `DESIGN.md` wins where they disagree.
- The reviewer and skill `review` get a design pass for UI changes. Missing screenshots are a must-fix finding ("not seen on a screen").
- Standards S22 (design system and proof on a screen), a "Seen on a screen" row in the pull request template, and a fixed break in the standards table that hid S18 to S21 from the table.
- To get this in a project that is already set up: run `/forge:harden` again (it updates the rules in `AGENTS.md` to 1 to 20), and add row S22 to `docs/engineering/standards.md` by hand, because existing files are never overwritten.
- `health` and `onboard check` point out UI code without a `DESIGN.md`. The prompt router's UI line now points to skill `ui`.
- From 3.0.0-preview.3 fix-up: the scanner test no longer depends on the machine's global git ignore list, and the install command in the README is `./`.

## 3.0.0-preview.3 (the agent as senior engineer)

- Agent rules 12 to 19: the agent decides technology by a fixed ladder and writes decision records, asks the owner only business questions, calls for a paid expert at high-stakes steps, keeps sessions small, gets an independent review, shows evidence and merge risk in every pull request, and takes standards from official sources.
- Skills for the whole working loop: `start`, `onboard`, `grill`, `spec`, `build`, `checks`, `review`, `pr`, `merge`, `retro`, `health`, `teach`, `triage`, plus `senior-engineer` with the Forge standard list (31 defaults, each with an official source). `commands/` became skills (`harden`, `enroll`, `health`), because the docs only guarantee `${CLAUDE_PLUGIN_ROOT}` in skills.
- `reviewer` agent (Opus, high effort, read-only): scope, standards and security, with a security checklist (threat model, OWASP, AI features).
- Templates copied into projects by onboarding: written standards, pull request template (evidence, not tested, merge risk), glossary, decision records.
- `scripts/health.mjs` (read-only facts: foundations, automatic checks, size) and `scripts/onboard.mjs` (`check`, `apply`; only creates missing files, never overwrites or commits, writes a Dependabot config for the ecosystems it finds).
- Hook routing: prompts are matched to the step in the loop (`lib/workflow.json`), high-stakes work is flagged for expert review, and technology questions tell the agent to decide instead of asking the owner. The session start names missing foundations.
- Enforcement by tools: skill `checks` with templates for type-aware ESLint (`no-explicit-any`, `@ts-ignore` and unhandled promises as errors, warnings fail) and a CI workflow (lockfile install, type check, linter, tests, 10-minute limit). New `PostToolUse` guard hook (`check-guard.mjs`) tells the agent at once when an edit switches a check off. `health.mjs` counts those places.
- After two independent reviews: fixes for CRLF files on Windows, files not yet added to git, scripts started through a symlinked folder, routing false positives, and the order of routed lines; standard list links and claims corrected, five rows added.
- `harden check` reports an older rules block. The `harden` skill never suggests `--strict`.
- This repo: pull request template, Dependabot for GitHub Actions, `CLAUDE.md` synced to rules 1 to 19. Spec: `specs/002-senior-engineer/spec.md`.

## 3.0.0-preview.2 (agent safety baseline)

- `plugins/forge/baseline/`: hardened Claude Code user settings (standard and strict), project settings, agent safety rules, `.gitignore` block, pre-commit hook and a gitleaks CI workflow. Checked against the official docs on 21 Nov 2026.
- `scripts/harden.mjs`: `check` (read-only), `apply` (`--user`, `--strict`, `--no-ci`) and `keys` (authorized_keys audit). Never commits, untracks or prints secrets.
- `scripts/secret-scan.mjs`: self-contained staged-changes scanner used by the pre-commit hook.
- Agent rules 9-11 (from the Pocock interview): stop at one-way doors and flag "Needs expert review", explain terms and keep `GLOSSARY.md`, report the top three codebase-health problems.
- `/forge:health` command (read-only health check). `/forge:harden` command. Spec: `specs/001-agent-hardening/spec.md`.

## 3.0.0-preview.1 (phase 1)

- Removed the phase 0 probes.
- Hooks: `session-start` (silent until the project is enrolled; summary and baseline hint after) and `prompt-router` (keyword tags, active controls, skill and model routing). Both fail open and honour `FORGE_DISABLE=1`.
- `/forge:enroll` creates `forge.json` at the git root (idempotent, refuses outside git). `scripts/catalog-query.mjs` looks up controls for skills.
- Control catalog: 51 controls (48 core, 3 HIPAA-only) mapped to GDPR, ISO 27001:2022, SOC 2 and HIPAA. All mappings are marked draft until reviewed against the source texts.
- Skills: `compliance-guard` (modes gate, baseline, init, evidence) and `model-router`. Agents: architect (Fable), builder (Sonnet), explorer (Haiku).
- Zero-dependency libs in `scripts/lib` (io, project, classify, catalog); the plugin name is always read from `plugin.json`.

## 3.0.0-preview.0 (unreleased)

- New Claude Code plugin replacing project-init v2.
- Approved design: `specs/000-design/spec.md`.
- Phase 0: plugin shell, local marketplace, hook probes (inactive unless `FORGE_PROBE=1`).
