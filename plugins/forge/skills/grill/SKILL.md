---
name: grill
description: Question the owner before building, so the result is what they want and not what the agent guessed. Use at the start of any new feature, change or vague request ("improve", "fix", "make it better", "I want"), before writing a spec or code. Explores the code first, asks only business questions, and grows the glossary and decision records as it goes.
argument-hint: "[what the owner wants, in their own words]"
---

# grill

There is always a gap between what the owner means and what an agent hears. Without questions the agent builds something close to the request, plus features nobody asked for. This skill closes the gap first. Do not write code in this skill.

## 1. Look before you ask (agent rule 14)

1. Send the plugin's `explorer` subagent to map the part of the code the request touches. Wait for it. Do not ask the owner anything the code, the docs or the decision records can answer.
2. Read `GLOSSARY.md` and `docs/decisions/`. Use the glossary's words in every question.

## 2. Ask

- One to five questions per message, in plain words, most important first. Stop when you could explain to a stranger what will be built and how the owner will know it works.
- **Business questions only:** who is it for, what should they be able to do, what happens today, what must never happen, what does "done" look like when you try it, how much is it worth (time, money), what can wait.
- Never ask the owner to choose a technology, a library, a data structure or a module shape. You decide those (agent rule 12) and say the business consequence.
- Offer your own best guess with each question ("I assume X, because Y. Right?"), so the owner can answer with yes or no.
- Say back what you understood in the owner's words before moving on.

## 3. Words and decisions, as you go

- A new thing without a name, or two words for one thing: propose one word, ask the owner, and add it to `GLOSSARY.md` (word, one-line meaning, why it matters, what not to call it).
- A choice that is hard to undo comes up: note it for a decision record (skill `senior-engineer`).
- The request touches payments, legal advice, sensitive personal data, a first launch or public-facing AI: say now that an expert will be needed (agent rule 15).

## 4. End with a size call

Summarise in five to ten lines: what will be built, for whom, what is out of scope, how the owner will test it, and open risks. Then decide:

- **Default: skill `spec`.** The agreed job becomes a spec with status Draft, next to any other specs from this conversation. The owner approves them together, and one build session (skill `build`) builds the whole queue later. This keeps one talking session and one build session, not one session per job.
- **Only when it is the one small thing in this conversation** (a handful of files, a two-way door, a clear "done when") and the owner explicitly asks for it to be built now, in this session: skill `build` directly, as a round of one. Otherwise do not build in the talking session.

Wait for the owner's yes on the summary before either.
