<!-- Forge pull request template. Plain words: the owner is not a developer. -->

## What changes for the user

One or two sentences. What can a customer or the owner do now that they could not before? Use the words in `GLOSSARY.md`.

## Why

The request, issue or spec this answers. Link it.

## Evidence it works

The commands that were run and their real output, or screenshots. Mark the source of each proof.

| Check | Command or step | Result | Source (ci, local run, simulator, code read) |
| --- | --- | --- | --- |
| Tests | | | |
| Type check and linter | | | |
| Tried by hand | | | |
| Seen on a screen (UI changes only): phone 390 px, desktop, each state, right-to-left | | screenshots below | real browser |

**Not tested:** what was not checked, and why. Write "nothing" only if that is true.

## Merge risk

- **Door:** two-way (easy to undo) / one-way (hard to undo: money, customer data, login, messages to many people, production)
- **If it is wrong, what breaks:** nothing a customer sees / one feature / the whole product / data or money
- **How to undo:** revert this pull request / other steps:
- **Needs expert review:** no / yes: which expert, and link to the expert brief

## Independent review

Result of the fresh reviewer (agent rule 17): scope, standards, security. List every finding that was **not** fixed, and why.

## For the owner to try

Two or three steps the owner can do in the product to see the change with their own eyes.

## Decisions and words

New decision records (`docs/decisions/`) and new glossary words, or "none".
