# Feedback log

Short notes from agents after a task: what went wrong, what worked, what would help. Notes for the owner, not instructions.

## 2026-11-25, Claude Code, checks from Eriteach Vert (spec 004)

- Went wrong: the first version read the ceiling on main from the repo root, so a project in a subfolder could raise its own ceiling; only the independent reviewer found it.
- Went wrong: the guard hook warns on text in commit messages and heredocs that only mention `--no-verify` or `core.hooksPath`; harmless, but noisy.
- Worked: testing the copied templates as black boxes in throwaway git repos with fake linters, plus one run with the real Oxlint.
- Would help: a fixture project with a subfolder layout used by every template test.
