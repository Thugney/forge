---
name: start
description: Start a brand-new product or project the right way: business questions first, then the agent chooses the technology, writes it down and sets up the guard rails. Use when the owner says "new project", "new idea", "I want to build", or opens an empty repo.
argument-hint: "[the idea, in the owner's words]"
---

# start

The owner decides what and for whom. You decide how (agent rule 12). Nothing is built in this skill.

1. **Business brief.** Ask the ten questions in `${CLAUDE_PLUGIN_ROOT}/skills/senior-engineer/templates/business-brief.md`, at most five per message, in the owner's language. No technical questions. Save the answers as `docs/business-brief.md`.
2. **Expert checkpoints.** From the answers, list which experts will be needed and when (agent rule 15): payments, cash register and bookkeeping, legal advice, sensitive personal data, first launch, public-facing AI. For each, a first expert brief from `templates/expert-brief.md` in the senior-engineer skill.
3. **Technical plan, one page.** Turn the answers into requirements yourself. Choose the technology with the decision ladder; for a new project that mostly means the Forge standard list (`${CLAUDE_PLUGIN_ROOT}/skills/senior-engineer/reference/standard-list.md`). Check each source for the current version before naming one.
4. **Decision records.** One per choice that is hard to undo, in `docs/decisions/`.
5. **Summary for the owner,** in plain words: what will be built first (the thinnest slice that shows something real), what it costs per month roughly, what can be changed later and what cannot, and which experts are needed when. **Wait for the owner's yes.**
6. **Guard rails from day one,** after the yes: run the onboarding (`node "${CLAUDE_PLUGIN_ROOT}/scripts/onboard.mjs" apply`), the safety baseline (skill `harden`), and set up the automatic checks with skill `checks` (strict TypeScript, the linter that fits the TypeScript version, ceilings, `npm run check`, tests, secret scan, CI on pull requests only). In a new project the ceilings start empty, so every finding fails from the first line. Tools that must be installed for this are named in the summary in step 5, so the owner's yes covers them (agent rule 5). Ask the owner to run `npm run hooks:install` once, in a terminal in the project folder: agents may not install git hooks, and it covers every worktree. Then skill `spec` for the first slice.

Honesty: you are acting as a senior engineer; you are not one. Say what you are unsure of, and never call anything certified or compliant.
