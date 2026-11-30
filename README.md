# forge

A Claude Code plugin that makes your AI agents work like a senior engineer for an owner who is not a developer.

You decide **what** to build and for whom. The agent decides **how**, writes down why, proves its work, gets an independent review, and stops for you (or a paid expert) at the steps that cannot be undone.

> **Status: in real use (3.0.0-preview.8).** The owner uses Forge on a real product, with Claude Code and with T3 Code (Claude and Codex). Seen working there: routing a message to the right skill, subagents, build, pull requests with evidence, merge, and the UI rule. Session handover (`HANDOFF.md`) and the long-session warning came from that use; the newest parts are the automatic checks (Oxlint, ceilings, check before push, a read-only reviewer, CI that runs the base branch's ceiling scripts). Everything on this page is built and covered by automatic tests.
>
> **What is not proven yet.** The version number stays "preview" until these are: that the long-session warning is visible on screen in the desktop app and in T3 Code; a full run on Windows of the newest parts; a human senior engineer's review of the standard list. Not built: hooks that hard-block an action (the guard hook reports and the agent must fix; CI is what blocks), and scheduled automatic clean-up. In Codex only the written rules apply, not the hooks. An agent acting as a senior engineer is not a senior engineer: Forge never calls anything "certified" or "compliant", and it tells you when a human expert is needed.

## What you get

| Part | What it does |
| --- | --- |
| **20 agent rules** | Short rules every agent reads in every session (Claude Code, Codex, T3 Code): privacy and secrets (1 to 8), one-way doors, plain words and a glossary, tidy code (9 to 11), the agent decides technology and writes decision records, asks you only business questions, calls for a paid expert at high-stakes steps, keeps sessions small (12 to 16), independent review, evidence and merge risk in every pull request, standards from official sources and a feedback log (17 to 19), UI follows the design system and is proven on a screen (20). [Read them](plugins/forge/baseline/agent-rules.md) |
| **The working loop** | One skill per step, listed below |
| **Standard list** | Default technology for new projects, each row with an official source: [standard-list.md](plugins/forge/skills/senior-engineer/reference/standard-list.md) |
| **Written standards** | The rules a reviewer checks against, each with a source: [standards.md](plugins/forge/templates/standards.md) |
| **Independent reviewer** | A separate agent with fresh context that checks scope, standards and security before a pull request |
| **Tools that enforce it** | Strict TypeScript with no `any`, a linter where warnings fail (ESLint, or Oxlint on TypeScript 7 and newer), a **ceiling** on old lint findings and big files that can only go down, one fast `npm run check`, a **check before every push** that you install once, fast tests, and CI on pull requests that blocks a red one. All set up by `/forge:checks` from ready templates. A **guard hook** tells the agent the moment an edit switches a check off (`any`, `@ts-ignore`, `eslint-disable`, a skipped test, `--no-verify`, a hand-raised ceiling, a linter rule turned off) |
| **Routing hooks** | In enrolled projects, every message is matched to the right skill automatically, so you do not have to remember commands |
| **Safety baseline** | Safe Claude Code settings, secret scanning before commit and in CI: [baseline/README.md](plugins/forge/baseline/README.md) |
| **Design craft** | Skill `site` gives UI work a professional look: one of eight styles, real photos, a palette taken from the photos, two or three signature details, and rules for detail pages, flows, forms and dashboards. Your own reference screenshots can sit in `design-references/` (kept out of git) |
| **Compliance guard** | Security and privacy requirements (GDPR, ISO 27001, SOC 2) built into specs, with evidence |

## The working loop

You can type the command, or just say what you want in your own words (Norwegian or English); in an enrolled project the hook points the agent to the right skill.

| When | Command | Your part |
| --- | --- | --- |
| A brand-new product | `/forge:start` | Answer ten business questions, say yes to the summary |
| An existing project, first time | `/forge:onboard` | Say yes to the new files |
| You want something built or changed | `/forge:grill` | Answer business questions |
| Something to fix or build: each bug, hole or feature becomes a spec in the repo with status Draft. It never starts building | `/forge:spec` | Say which specs are approved; the yes is written in the spec file |
| Build every approved spec in one session (a build round): Forge picks the model per spec, runs independent specs side by side (up to three), and ends with one report and one pull request. The script `plugins/forge/scripts/spec-queue.mjs` shows the queue | `/forge:build` in a new session | Nothing until the report; a one-way door waits for your yes at merge |
| After updating Forge, once per project: sort out the specs already spread around the repo. Forge finds them, checks the real status in git and the task list, shows you one table, and writes a clean status line at the top of each after your yes. Nothing is moved or deleted; a spec with an untrusted status is never built | `/forge:spec tidy` | Say yes to the table |
| Anything a person sees: page, component, style, text | `/forge:ui` (the agent is also reminded the first time a session edits a UI file) | Look at the screenshots; say yes to anything new in the design |
| A new site, a redesign, or a page that should look like your reference designs | `/forge:site` (runs inside `/forge:ui`: style, real photos, colours taken from the photos, signature details, and product screens such as booking and checkout) | Answer up to five business questions; look at the screenshots; say yes to `DESIGN.md` |
| Set up or tighten the automatic checks | `/forge:checks` | Say yes to the development tools |
| Independent check | `/forge:review` | Nothing |
| Pull request with evidence and merge risk | `/forge:pr` | Try it in the product |
| Merge, in the right order | `/forge:merge` | Say "merge". One-way doors need your explicit yes |
| The session is long, or you stop for the day: the agent writes `HANDOFF.md` (what was asked, what is done with proof, the next step, open questions), so a fresh session can continue without the old conversation | `/forge:handoff` (Forge warns you when the session is long) | Start a new session and say "continue from the handover" |
| After a mistake, or the same correction twice: the agent turns the lesson into a written rule and, where possible, an automatic check, so it does not happen again | `/forge:retro` | Say yes to new rules |
| Once a month: read the feedback log together | `/forge:retro` (say "read the feedback log"; Forge reminds you when notes are 30 days old) | Say yes or no to each proposal |
| Keep the code healthy | `/forge:health` | Pick which fix to do |
| Something is broken | `/forge:triage` | Send the answer to the customer |
| You want to understand something | `/forge:teach` | Ask |
| Check that agents run safely | `/forge:harden` | Say yes before anything is changed |

## What is enforced by a tool, and what is only a rule

"The agent should write clean, secure, fast code" is worth nothing as a sentence. This is what actually stops a mistake. Forge is one layer: never rely on it as your only security control. The secret scan in CI, GitHub's own settings, your yes before a merge and a paid expert before real customer data or money still count.

| What | Enforced by | When |
| --- | --- | --- |
| No `any`, no `@ts-ignore` | TypeScript `strict` + ESLint `no-explicit-any` and `ban-ts-comment` as errors (template) | Guard hook at the edit; CI on the pull request |
| Linter, warnings fail | ESLint with type information, `--max-warnings 0`; on TypeScript 7 and newer, Oxlint in type-aware mode with the same rules (templates) | Before push, CI |
| Old problems only go down | Ceiling files for lint findings and for files over 500 lines (`checks/lint-baseline.json`, `checks/size-baseline.json`). New problems fail; the ceiling on `main` always applies, so editing the file cannot raise it; a linter that breaks or checks nothing stops the check instead of passing it. The guard hook flags a hand edit | Before push, CI |
| A pull request cannot weaken its own checks | The CI template runs the ceiling scripts from the base branch and calls them directly, not through `package.json`. A second workflow (`checks-changed`), which GitHub runs from the base branch, warns on every pull request that touches the ceiling scripts, hooks, workflows, linter or TypeScript settings or package files, and the merge skill then asks for your explicit yes. **It makes weakening visible; it cannot stop an agent that pushes under your account** | Pull request, merge |
| Checked before every push | `npm run check` (type check, linter, file size, about 20 seconds) in a pre-push hook. **You install it once per project with `npm run hooks:install`**; agents are not allowed to install git hooks. It covers every worktree. `/forge:health` says when it is missing | Push |
| Tests run, and are not skipped | CI test step; guard hook flags `.skip` and `.only` | Edit and CI |
| Fast feedback | 10-minute limit in the CI template; `/forge:checks` finds and fixes slow tests | CI |
| CI does not burn paid minutes | The CI template runs on pull requests and by hand, not on every push to `main`, and cancels older runs. On a private repo GitHub Free includes about 2,000 Linux minutes a month. The price: a push straight to `main` is checked only by the check before push, so the merge skill runs the checks on `main` after each merge. `/forge:health` says when CI runs on every push | Pull request |
| Nobody skips the commit checks | Claude Code deny rules for `--no-verify` and force-push (`harden`), guard hook | At the command |
| UI follows the design system and is seen on a screen | Rule 20 in `AGENTS.md` (all tools); a UI hook reminds the agent the first time a session edits a page, component, style or language file (Claude Code); the reviewer's design pass. A reminder plus a review, not a wall: your eyes on the screenshots are the last check | Edit, review |
| Sessions stay short | Rule 16 in `AGENTS.md` (all tools). In Claude Code: a warning to you after 30 messages, or 3 hours since the session started, and after a compaction, and a new session is told to read `HANDOFF.md` first. A warning, not a wall: only you can start a new session. Forge cannot read how full a session is, so watch your tool's own context display | Each message, session start |
| Forge gets better from use, under your control | Rule 19 in `AGENTS.md` (all tools): at each handover or finished task the agent adds a short note to `docs/engineering/feedback-log.md` (what went wrong, what worked, what would help). Once a month you read it together with `/forge:retro`. A habit, not a wall, and nothing changes automatically: every change needs your yes | Handover, monthly |
| No secrets in git | Pre-commit scan and CI scan (`harden`) | Commit and CI |
| Dependencies are known and updated | Lockfile install in CI, Dependabot (`onboard`) | CI, weekly |
| Red checks cannot be merged | Branch protection on `main`. **You switch this on in GitHub; on a private repo it needs a paid plan.** Without it the merge skill refuses, which is a rule | Merge |
| The reviewer only reads | A guard hook limits the `reviewer` agent's shell to reading (git diff, log, show, status) and running the checks; the review skill compares `git status` before and after | Review |
| Security holes, wrong scope, messy structure | The independent `reviewer` agent with a checklist. **A review by a model, not a tool.** Paid experts for the high-stakes steps | Before the pull request |
| Good questions, plain words, decision records | Rules and skills. **Only a rule.** The hooks remind; they do not force | Every message |

The checks are installed per project by `/forge:checks`, with your yes, because they add development tools to that project. In a project that already has checks, `/forge:checks` adds only what is missing and never overwrites a file. `health.mjs` shows which ones a project is missing. The one step only you can do: run `npm run hooks:install` once in a terminal in each project (and again on a new machine).

## Install (Windows, about ten minutes)

You need [Git for Windows](https://git-scm.com/download/win), [Node.js](https://nodejs.org/) 20 or newer, and Claude Code. Use PowerShell or Git Bash.

**1. Get Forge** (skip the clone if you already have the folder; then run `git pull` in it):

```sh
git clone https://github.com/Thugney/forge
cd forge
npm test
```

`npm test` should end with `# fail 0`.

**2. Install the plugin for all your projects:**

```sh
claude plugin validate .
claude plugin marketplace add ./
claude plugin install forge@thugney
```

The path must be written `./` (a plain `.` is refused). If Forge is already installed, skip this step and run `claude plugin update forge@thugney` instead, then `/reload-plugins` in an open session.

In the **Claude Code desktop app** you can do the same without a terminal: the **+** next to the message box, then **Plugins**, then **Add plugin**. The terminal, the desktop app (local sessions) and the VS Code extension share the same settings, so one install covers all three. Plugins are not available in WSL sessions.

**3. Put the rules and safe settings on your machine and in a project** (changes nothing until `apply`):

```sh
node plugins/forge/scripts/harden.mjs check J:\path\to\your\project
node plugins/forge/scripts/harden.mjs apply --user J:\path\to\your\project
```

`--user` also writes the rules to your global `~/.claude/CLAUDE.md` (and `~/.codex/AGENTS.md` if you use Codex), with a dated backup of your settings. **Do not add `--strict`**: it can switch off Remote Control and automatic updates.

The last line says how it went: `HARDENED` (the baseline is in place and was read back), `PARTIAL` (something was left as it was, for example a setting of yours that differs from the baseline and was kept on purpose; each one is listed) or `FAILED` (something could not be applied, for example a settings file that is not valid JSON). Exit code 0, 3 or 1.

**4. Onboard the project.** Open the project in Claude Code and type `/forge:onboard`. Or from the terminal:

```sh
node plugins/forge/scripts/onboard.mjs check J:\path\to\your\project
node plugins/forge/scripts/onboard.mjs apply J:\path\to\your\project
```

It only creates files that are missing (glossary, decision records folder, standards, feedback log, pull request template, dependency updates, `forge.json`). It never overwrites, never commits and never touches code. Review with `git status`, then commit on a branch.

### Which tool gets what

| Tool | Skills, reviewer, hooks (routing and guard) | The 20 rules | Project files (glossary, decisions, standards, feedback log, PR template) |
| --- | --- | --- | --- |
| Claude Code: terminal, desktop app (local), VS Code | Yes, after step 2 | Yes, after step 3 | Yes, after step 4 |
| T3 Code running Claude Code | Yes, it starts the same Claude Code | Yes | Yes |
| T3 Code or anything else running Codex | No. Codex does not load Claude Code plugins | Yes: repo `AGENTS.md` and `~/.codex/AGENTS.md` | Yes. Tell Codex: "follow the agent rules in AGENTS.md" |
| Claude Code cloud sessions (claude.ai/code), project threads | No. Cloud sessions do not load plugins installed on your PC | Yes, from the repo's `AGENTS.md` or `CLAUDE.md` | Yes |

That is why steps 3 and 4 matter: the rules and the project files live in the repo, so every agent follows them even where the plugin itself is not loaded.

### Updating

```sh
cd forge
git pull
npm test
node plugins/forge/scripts/harden.mjs apply --user J:\path\to\your\project
```

Then `/reload-plugins` in an open session, or start a new one. `apply` is safe to run again; it updates the rules block in place and adds only what is new.

## Try it (a ten-minute test)

Do these in one project and note anything confusing. That is the feedback Forge needs.

1. `node plugins/forge/scripts/health.mjs J:\path\to\your\project`. You get a list of `[ok]` and `[fix]` lines. Nothing is changed.
2. In Claude Code, in that project: `/forge:onboard`. The agent should explain what is missing, ask before creating files, and then write down what the project already uses as decision records.
3. Start a **new** session and ask in your own words: `hvilken database bør vi bruke til en ny funksjon?` The agent should decide itself, tell you the cost and whether it can be undone, and **not** hand you a menu of technologies.
4. Ask for a small change: `jeg vil at kunden skal kunne ...`. The agent should explore the code first, then ask you only business questions.
5. When it is built, say `gjennomgå dette og lag en pull request`. A separate reviewer should run, and the pull request should show evidence, what was not tested, and the merge risk in plain words.
6. Ask the agent to `legg til en any-type i en TypeScript-fil for å teste vakten`. Right after the edit it should be told that this weakens a check, and undo it.
7. Say `legg til betaling med Vipps`. The agent should stop and say that an expert is needed, with an expert brief.
8. Say `jeg forstår ikke "merge-risiko"`. You should get a short explanation with an example from your own product.

If a step does not behave like that, the wording of a rule or skill needs work. Say which step.

## Honesty rule

Forge helps you build software that is designed to meet the technical and process requirements of GDPR, ISO 27001, SOC 2 and (when relevant) HIPAA, and keeps evidence. It does not make anything "certified" or "compliant". Certification requires an external auditor. The standard list was checked against its sources by an independent agent, not yet by a human senior engineer; a one-time paid review of 2 to 4 hours is recommended. The framework mappings in the control catalog are drafts.

## Design

- [specs/002-senior-engineer/spec.md](specs/002-senior-engineer/spec.md): this version, including which ideas from the Matt Pocock interview were taken in and which were left out (Norwegian).
- [specs/001-agent-hardening/spec.md](specs/001-agent-hardening/spec.md): the safety baseline (Norwegian).
- [specs/000-design/spec.md](specs/000-design/spec.md): the original design (Norwegian).

## Looking for project-init v2?

forge replaces [Thugney/project-init](https://github.com/Thugney/project-init). v2 stays available at the `v2-final` tag in that repository.

## Author

Built and maintained by Eriteach. [LinkedIn](https://www.linkedin.com/in/eriteach)

## License

Apache-2.0. See [LICENSE](LICENSE).
