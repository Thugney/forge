---
name: onboard
description: Bring an existing project under Forge without rewriting anything: enroll it, add the missing foundations (glossary, decision records, standards, pull request template, dependency updates), write down what is already decided, and report the health. Use the first time Forge is used in a repo that already has code, or when the owner says "onboard", "set up Forge here" or "bring this project in".
---

# onboard

No rewrite, and no change of technology without a business reason. The goal is that the next session, by any agent, understands this project.

1. **Check.** Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/onboard.mjs" check` in the project root. It changes nothing. Explain the result to the owner in plain words: which files are missing and what each is for.
2. **Apply, after the owner's yes.** `node "${CLAUDE_PLUGIN_ROOT}/scripts/onboard.mjs" apply`. It only creates files that are missing, never overwrites, never commits and never touches code. Show `git status`.
3. **Safety baseline.** Run skill `harden` (check first; apply only with a yes; never the strict profile unless the owner asks for it).
4. **Record what is already decided.** Send the `explorer` subagent to read the repo: language, framework, database, hosting, login, payments, how it is deployed, how customers are kept apart. Write one short "as-is" decision record per important choice in `docs/decisions/`, status `Recorded`, ladder rung 1. Say what you could not find out instead of guessing. Do not judge the choices here.
5. **Glossary.** Add the ten to twenty words the product is built around, taken from the code and docs. Where two words mean one thing, list both and ask the owner which one wins. Do not rename code yet.
6. **Standards.** In `docs/engineering/standards.md`, remove the language sections the project does not use, and note where the project's existing rules (AGENTS.md, CONTRIBUTING) already say more. The project's own rules win where they are stricter.
7. **Health.** Run skill `health` and give the top three improvements. If the linter, type check, tests or CI are missing, the first improvement is skill `checks`. The same goes when there is no `check` script, no ceilings, no check before push, or CI that runs on every push to `main` (it costs Actions minutes on a private repo). Old findings and big files get a ceiling, not a rewrite. The check before push is installed by the owner (`npm run hooks:install`), never by an agent.
8. **Hand over.** One pull request with the new files only, using skill `pr`. Follow the repo's own rules on committing and pushing; where they say ask first, ask the owner once for this whole step. Tell the owner: what was added, what was found, the three suggested next steps, and which expert checkpoints apply to this product (agent rule 15).

If the repo has its own agent rules or task list, follow them. Forge adds to a project's rules; it does not replace them.
