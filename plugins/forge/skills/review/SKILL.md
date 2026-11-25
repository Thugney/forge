---
name: review
description: Independent review of a finished change before a pull request is opened or merged. Use when work is "done", when the owner asks for a review, a PR, a merge or "is this safe", and always before anything reaches real customers. Checks scope against the spec, the written standards, and security, then states the merge risk in plain words.
argument-hint: "[branch, pull request number or nothing for the current changes]"
---

# review

The owner does not read code. Trust comes from an independent reviewer, automatic checks and evidence. This is agent rules 17 and 18 in full.

## 1. Who reviews

Never review in the session that wrote the code: it is biased toward its own work.

**Before you start the reviewer**, record the state of the working tree: `git status --porcelain` and `git rev-parse HEAD`. **After it reports**, run both again. Any difference (a changed, new or deleted file, or a new commit) is a `must fix` finding of its own: tell the owner in plain words what changed, and do not use the review until it is explained. The reviewer's Bash is limited by the plugin's guard hook (`reviewer-guard.mjs`) to reading and running the checks; this before-and-after comparison catches what the guard cannot, for example a check that writes files.

Start the plugin's `reviewer` subagent (fresh context, high effort). It cannot load skills itself, so put in its prompt: the request or spec, the base branch, the text of sections 2 to 6 below (5b included when the change touches UI), and the path to the checklist, `${CLAUDE_PLUGIN_ROOT}/skills/review/checklists/security.md`, which it reads itself. Give it nothing else: not your own summary of the change, and not your opinion of it. If subagents are not available (for example in Codex), tell the owner to open a new session and ask it to "review the current changes with the Forge review rules".

If you are the reviewer: you only read. You do not fix. Your Bash commands are limited to reading (git diff, log, show, status and the like) and running the project's checks; a denied command is something to report as not checked, never to work around.

## 2. Before the three passes

1. Find the request: the spec, issue or the owner's message. No written request means the first finding is "no spec".
2. `git diff <base>...HEAD` (base is usually `main`). Read every changed file fully, not only the diff lines.
3. Read `GLOSSARY.md`, the records in `docs/decisions/` and `docs/engineering/standards.md`. If the standards file is missing, use `${CLAUDE_PLUGIN_ROOT}/templates/standards.md` and say that the project has none (suggest `/forge:onboard`).
4. Run the automatic checks the project has (tests, type check, linter) and keep the real output. Never write "passed" without a command and its result.

## 3. Pass 1: scope

- Does the change do everything that was asked? List what is missing.
- Does it do anything that was not asked (extra features, drive-by refactors, new dependencies)? List it. Extra scope is a finding even when the code is good.
- Does every acceptance point in the spec have proof?

## 4. Pass 2: standards

Check against the written standards only, and cite the rule number (S5, T2). Also check: glossary words used in names, a decision record exists for any choice that is hard to undo, new behaviour has a test that checks it from outside the module, no copied logic, no dead code. Do not report taste.

## 5. Pass 3: security

Work through `${CLAUDE_PLUGIN_ROOT}/skills/review/checklists/security.md`: the four threat-model questions, then the checklist. For a change to an AI feature, also the AI section. In Claude Code you may also run the built-in `/security-review` and add its findings; it does not replace this pass.

Stop and mark **Needs expert review** (agent rule 15) when the change touches payments or card data, login or access control, how personal data is stored, cash register or bookkeeping rules, legal advice, sensitive personal data, the first real launch, or AI that talks to the public.

## 5b. Design pass (only for changes a person sees)

When the diff touches pages, components, styles or text shown to users (agent rule 20, standards S16, S17 and S22):

- Read `DESIGN.md` and `PRODUCT.md` if they exist (if not, compare with the neighbouring pages and note that the project has no written design system). Does the change use only the colours, type, spacing and components defined there? A new one without a line in `DESIGN.md` is a finding.
- Is every state handled: empty, loading, error, success, long text?
- Is there proof from a real browser: screenshots at phone width (390 px) and desktop, right-to-left when the product has such a language, and a keyboard pass? Missing proof is a **must fix** finding: "not seen on a screen". A static sample or simulator does not count as the real page.
- Look at the screenshots yourself. Report what does not match `DESIGN.md` (alignment, spacing, cut-off text, contrast). Do not report taste the design system does not cover; list it as a note for the owner instead.

## 6. Verdict (output format)

Answer in the owner's language, plain words, technical terms explained once.

```
Verdict: READY | FIX FIRST | NEEDS EXPERT REVIEW

Checks run: <command> -> <real result>   (or: could not run, because ...)

Findings (most important first)
1. [must fix | should fix | note] <file>:<line>: what is wrong, why it matters for the product, smallest fix. Rule: <S5 / OWASP A01 / spec point>
...

Merge risk
- Door: two-way | one-way
- If it is wrong: what breaks, for whom
- How to undo:

Not checked: ...
```

`must fix`: breaks the request, a security hole, data loss, or a broken automatic check. `should fix`: a standards rule. `note`: worth knowing. At most ten findings; if there are more, say so and give the ten that matter most.

## 7. After the review

The builder (not the reviewer) fixes `must fix` findings and runs the checks again, then opens the pull request with the repo's template (`.github/pull_request_template.md`, or `${CLAUDE_PLUGIN_ROOT}/templates/pull-request.md`), including every finding that was not fixed. If the same kind of finding has appeared before, run the `retro` skill.
