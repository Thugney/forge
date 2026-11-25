---
name: pr
description: Open or update a pull request that a non-developer can judge: what changed for the user, evidence that it works, and the merge risk in plain words. Use whenever a pull request is created or its description is written, and when the owner asks "is this ready" or "what is in this PR".
argument-hint: "[branch or pull request number]"
---

# pr

The owner decides from the pull request text, not from the code. So the text must be true, plain and complete. This is agent rule 18 in full.

## 1. Before opening

- Committing and pushing follow the repo's own rules. Where they say "ask first", ask the owner once for the whole task, not per commit.
- The independent review is done (skill `review`) and its "must fix" findings are fixed.
- The checks have been run **after the last change**. Old results do not count.
- The branch holds one piece of work. Unrelated changes go in their own pull request.
- `HANDOFF.md` is deleted from the branch when the task is finished. What still matters from it goes in the pull request body. It must not reach `main`.
- Add a short dated note to `docs/engineering/feedback-log.md` when there is something worth noting from this task (agent rule 19; format in the file, or in `${CLAUDE_PLUGIN_ROOT}/templates/feedback-log.md` when the file is missing). This file stays and is merged with the work.

## 2. Write the body

Use the repo's template (`.github/pull_request_template.md`). If there is none, use `${CLAUDE_PLUGIN_ROOT}/templates/pull-request.md`. Keep the headings the repo already has. Fill every part:

1. **What changes for the user:** one or two sentences in glossary words. No file names.
2. **Picture:** for a visible change, a before and after screenshot. For a change in structure, a small diagram or a before/after list of the parts.
3. **Evidence:** the command and its real output, or a screenshot, for each acceptance point. Mark the source: ci, local run, simulator, code read. "Code read" alone is weak; say so.
4. **Not tested:** what was not checked and why. Never leave this empty by habit.
5. **Merge risk:**
   - Door: two-way (a revert undoes it) or one-way (data is changed or deleted, money moves, messages are sent, login or access changes, a production setting changes).
   - Blast radius: if this is wrong, who notices and how bad is it: nobody, one feature, every customer, or data and money.
   - How to undo, step by step.
6. **Needs expert review:** yes when it touches payments, login, how personal data is stored, legal content or public-facing AI (agent rules 9 and 15). Add the label if the repo has it and link the expert brief.
7. **Review findings not fixed**, with the reason.
8. **For the owner to try:** two or three steps in the product.
9. **Changes the checks:** only when the pull request touches the checks themselves (the ceiling scripts, `scripts/hooks/`, `.github/workflows/`, the linter or TypeScript settings, `checks/`, `package.json` or `package-lock.json`). List each file, say in plain words whether the change makes a check weaker or stronger and why, and say that the owner's explicit yes is needed before the merge.

Title: short, in the repo's convention. Never put secrets, personal data or real customer data in a pull request.

## 3. What review the owner should give

Say it in one line at the top of your message to the owner, from the merge risk:

| Risk | What the owner does |
| --- | --- |
| Two-way door, small blast radius | Try the steps once. Fine to merge when the checks are green |
| Two-way door, large blast radius | Try the steps, including one thing that should fail |
| One-way door, any size | Try to break it. Read the "how to undo". Say an explicit yes. Expert first where rule 15 applies |

## 4. After opening

Watch the automatic checks. Red means not ready: fix the cause, never the check. Then skill `merge` when the owner says so.
