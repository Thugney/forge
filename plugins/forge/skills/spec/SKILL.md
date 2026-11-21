---
name: spec
description: Turn an agreed idea into a written spec and split it into small tickets, one fresh session per ticket. Use after grilling when the job is too big for one healthy session, when the owner asks for a plan, spec, tickets or issues, or before any work that crosses a one-way door.
argument-hint: "[the feature, or a spec file to split into tickets]"
---

# spec

A spec says where we are going and how we will know we arrived. Tickets are the steps. Work survives a fresh session only if it is written down here, not in chat.

## 1. Write the spec

Follow the repo's existing spec format and folder if it has one (`specs/`, `docs/`). Otherwise `specs/NNN-short-name/spec.md`:

```
# <Title in the owner's words>
In plain words: two or three sentences the owner can check.
Status: Draft | Approved by owner <date> | Done

## Why            the problem and who has it
## What           what the user can do afterwards (glossary words)
## Not included   what is deliberately left out
## How we will know it works
                  acceptance points the owner can try by hand, and the automatic checks that prove each one
## Decisions      links to decision records; one-way doors called out
## Risks and experts
                  what can go wrong; which expert must look, if any (agent rule 15)
## Tickets        filled in below
```

Rules: no technical menu for the owner. Every acceptance point is something that can be shown with a command, a test or a screenshot. Requirements for security and privacy are included from the start (skill `compliance-guard`, mode gate, when the project is enrolled).

**Stop. The owner approves the spec before any code.**

## 2. Split into tickets

- Each ticket is one piece that works on its own, can be reviewed on its own, and fits one healthy session (roughly: a few files, one clear outcome). If you cannot say what is done in one sentence, split it.
- Order them so each ticket leaves `main` working. The first ticket is the thinnest slice that shows something real end to end.
- Mark each: two-way or one-way door, depends on which ticket, how it is checked.
- Where: GitHub issues linked from the spec (sub-issues if the repo uses them) when the repo is on GitHub and you have access; otherwise a checklist in the spec's `## Tickets` section. Follow the repo's existing task list if it has one.

Ticket text:

```
<Title>
Goal: one sentence.
Done when: the acceptance point(s) from the spec this ticket covers, and the check that proves it.
Not in this ticket: ...
Door: two-way | one-way (needs owner's yes before merge)
Depends on: #...
```

## 3. Hand over

Tell the owner in plain words: how many tickets, which comes first, which ones need their yes or an expert. Then one **fresh session per ticket** with skill `build`: "build ticket N of spec NNN". Do not build in the session that wrote the spec if it is already long.
