# Agent safety baseline

A safe-by-default setup for AI coding agents (Claude Code first, Codex and others through the rules file). One command checks a machine and a repo; a second command fixes what is missing. Nothing is committed, untracked or deleted for you.

Checked against the official Claude Code docs on 21 November 2026: [settings](https://code.claude.com/docs/en/settings), [permissions](https://code.claude.com/docs/en/permissions), [data usage](https://code.claude.com/docs/en/data-usage), [environment variables](https://code.claude.com/docs/en/env-vars) and [sandboxing](https://code.claude.com/docs/en/sandboxing). Claude Code changes often, so check again when something behaves differently.

## Quick start

From a clone of this repo (Windows: Git Bash or PowerShell, Node 20 or newer):

```sh
node plugins/forge/scripts/harden.mjs check ../vert              # see what is missing, changes nothing
node plugins/forge/scripts/harden.mjs apply --user ../vert       # fix it
node plugins/forge/scripts/harden.mjs apply ../CRM ../FlowClaw   # more repos, no user changes
```

Inside Claude Code with the plugin installed, `/forge:harden` runs the check and explains the result.

The rules file ([agent-rules.md](agent-rules.md)) holds more than safety: rules 1 to 8 are privacy and secrets, 9 to 11 one-way doors, plain words and tidy code, 12 to 19 make the agent act as the senior engineer (decides technology, writes decision records, asks only business questions, calls for experts, gets an independent review, shows evidence and merge risk, keeps a feedback log), and 20 makes UI work follow the design system and be proven on a screen. `check` tells you when a repo has an older version of the rules; `apply` updates them in place.

`apply --user` changes your own Claude Code settings (`~/.claude/settings.json`, with a dated backup next to it) and your global `~/.claude/CLAUDE.md`. Without `--user`, only the repos you name are changed. Review with `git status` and `git diff`, then commit on a branch.

## Which tools it covers

| Tool | What applies |
| --- | --- |
| Claude Code (terminal, desktop app, VS Code) | Everything. They all read `~/.claude/settings.json`, `~/.claude/CLAUDE.md` and the repo files |
| Codex, and apps that run Codex (for example T3 Code) | The rules: repo `AGENTS.md`, and `~/.codex/AGENTS.md` when Codex is installed. Not the Claude Code settings |
| Apps that run Claude Code underneath (for example T3 Code with Claude) | Same as Claude Code, because they start the same Claude Code |
| Any tool, including you by hand | The pre-commit secret scan, `.gitignore` and the CI scan, because they live in git |
| Chat apps without access to your files (for example T3 Chat) | Nothing to apply. Do not paste secrets or personal data into them |

## Updating

```sh
cd <your forge clone>
git pull                      # after the pull request is merged into main
node plugins/forge/scripts/harden.mjs apply --user <repo>   # safe to run again; only adds what is new
```

If you installed the plugin from the local clone, run `/reload-plugins` or start a new session.

## Where agent traffic comes from, and what covers it

| Who sends it | Example | What the baseline does |
| --- | --- | --- |
| The tool itself (vendor telemetry) | usage metrics, error reports, `/feedback` uploads, surveys | Standard: error reports, `/feedback` and surveys off. Strict: all non-essential traffic off |
| The conversation | file contents and command output sent to the model | Agents may not read `.env`, private keys or credential folders. Rules tell agents never to print secrets |
| The model's own requests | `curl`, web fetch, MCP calls; your email in a User-Agent header | Rule 1: no personal details in outbound requests. Strict: `curl`/`wget`/`Invoke-WebRequest` ask first |
| Extensions | plugins, MCP servers, editor extensions | Repos can no longer auto-approve their MCP servers. The check lists your plugins and MCP servers so you can remove the ones you do not use |
| You, by accident | a token typed into a command that gets saved in `.claude/settings.local.json` and committed | `.gitignore` covers it, the pre-commit scan blocks it, CI scans again, and the check flags secrets in saved permission rules |

## What gets changed

**Your Claude Code settings** (`~/.claude/settings.json`). Your existing values always win; the baseline only adds what is missing.

- `DISABLE_ERROR_REPORTING`, `DISABLE_FEEDBACK_COMMAND`, `CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY`: no crash reports, no `/feedback` uploads (which send the whole conversation, kept 5 years), no survey prompts.
- Deny rules for reading `~/.ssh`, `~/.aws`, `~/.azure`, `~/.config/gh`, `~/.kube`, `~/.gnupg`, `~/.git-credentials`, `~/.npmrc` and similar, plus `.env` files and key files in any project.
- `disableBypassPermissionsMode`: the "do anything without asking" mode cannot be switched on.
- `enableAllProjectMcpServers: false`: a repo cannot switch on its own MCP servers without you approving each one.
- `cleanupPeriodDays: 14`: local chat transcripts (which can contain whatever an agent saw) are deleted after 14 days instead of 30.

**Your global rules** (`~/.claude/CLAUDE.md`, and `~/.codex/AGENTS.md` if Codex is installed): the rules in [agent-rules.md](agent-rules.md). Every Claude Code session reads this file.

**Each repo:**

- `.gitignore`: `.env*` (except `.env.example`), key files and `.claude/settings.local.json`.
- `.claude/settings.json` (shared with the repo): the same secret-file deny rules, plus no force-push and no `--no-verify`.
- `AGENTS.md` (or `CLAUDE.md` if there is no `AGENTS.md`): the rules, between markers so a later apply updates them in place. Codex reads `AGENTS.md`.
- `.git/hooks/pre-commit`: stops a commit that contains a secret or a forbidden file. Uses gitleaks if it is installed, and always the built-in scanner (Node only, no install). It prints file and line, never the secret.
- `.github/workflows/secret-scan.yml`: gitleaks on every push and pull request (skip with `--no-ci`). Free for personal GitHub accounts.

## Trade-offs, in plain words

- **Strict profile (`--strict`)** sets `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`. That also stops automatic updates (run `claude update` yourself), release notes, feature flags and availability checks. The docs say switching off feature flags can make **Remote Control unavailable**, and it turns off artifacts. Whether it affects auto mode is not documented, so try it for a day before you rely on it. Standard keeps usage metrics on; the docs say they never include code, prompts or file paths.
- **No bypass mode.** Scripted runs such as `claude -p --permission-mode bypassPermissions` stop working. Use `--permission-mode acceptEdits` or `dontAsk` with allow rules instead. Remove `disableBypassPermissionsMode` from your settings if you need it back.
- **Agents cannot read or edit `.env`.** They will tell you what to put there instead. This is on purpose.
- **Deny rules are not a wall.** The docs say read rules cover the file tools and common commands like `cat`, but not a script that opens the file itself. The rules file, the pre-commit scan and CI are the other layers. Only the sandbox enforces it at the system level, and the sandbox does **not** run on native Windows (only macOS, Linux and WSL2). On Windows, the layers above are what you have.
- **The web-fetch domain check stays on.** It sends only the host name to Anthropic to check it against a blocklist. It is a safety check, so the baseline leaves it alone.
- **The pre-commit scan can be skipped** with `git commit --no-verify`. That is why agents are told never to do it, the project settings deny it, and CI scans again.

## SSH keys and authorized_keys

```sh
node plugins/forge/scripts/harden.mjs keys                        # ~/.ssh/authorized_keys on this machine
ssh user@host "cat ~/.ssh/authorized_keys" | node plugins/forge/scripts/harden.mjs keys -   # a server
```

It lists every key with its fingerprint and comment, and flags obsolete, weak, duplicate and unnamed keys. Remove every key you do not recognize or no longer use. `check` also lists private keys on this machine that have no passphrase.

## Turning things back on

Everything is plain JSON and Markdown. Delete a line in `~/.claude/settings.json` (a backup from before the change sits next to it as `settings.json.bak-<date>`), delete the marked block in `CLAUDE.md`/`AGENTS.md`, or delete `.git/hooks/pre-commit`.
