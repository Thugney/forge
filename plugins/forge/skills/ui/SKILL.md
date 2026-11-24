---
name: ui
description: The working loop for anything a person sees: pages, components, styles, forms, emails and text shown to users. Use before writing or changing UI code, when the owner asks for a design, a new page, a redesign, "make it look better", a portal or a booking page, when a UI file is about to be edited, and when the project has no DESIGN.md yet. Reads the design system first, builds inside it, then proves the result in a real browser with screenshots.
argument-hint: "[what to build or change, or nothing to check the current UI changes]"
---

# ui

The owner is not a developer, but the owner has eyes. UI is the one part of the product they can judge themselves, so the job is to hand them something that already follows their design system and that they can look at. This is agent rule 20 in full. It works with the other skills: scope comes from `grill` or `spec`, the build from `build`, the review from `review`.

## 1. Read before you touch anything

1. `DESIGN.md` in the repo root: colours, type, spacing, shapes, components. This is the design system. It wins over your taste and over any design skill's defaults.
2. `PRODUCT.md`: who the users are and what tone the product has.
3. Folders a design tool keeps (for example `.impeccable/`) and any note per screen or surface.
4. Two or three existing pages closest to what you will build. New UI must look like it belongs next to them.
5. `GLOSSARY.md`: the words on the screen are the words in the glossary.

Then load the craft skills, each with one job, in this order. When they disagree, `DESIGN.md` wins:

1. **Skill `site` (part of Forge)** decides the look: style, real photos, a palette taken from those photos, section order, signature moves, and the craft of product screens (detail pages, flows, forms, dashboards).
   - Always load it for a new project, a redesign the owner asked for, or a page the owner wants to look like reference designs.
   - In an existing project without `DESIGN.md`, do step 2 below first. Then use `site` only for the parts the owner wants changed.
2. **`ui-ux-pro-max`, if installed,** is a lookup for UX rules, accessibility and stack patterns. Once the look is set, ignore its palettes and styles.
3. **`impeccable`, if installed,** is the polish pass for spacing, hierarchy and detail, inside the look that is set.
4. **`frontend-design`, if installed,** is a fallback for craft when neither of the two above is installed.

Forge does not copy the outside skills; they are installed and updated on their own. If neither `ui-ux-pro-max` nor `impeccable` is installed, carry on with `site` and this skill. Tell the owner once that one of them would raise the quality. Installing it needs their yes (agent rule 5).

## 2. If there is no DESIGN.md

Do not invent a look. In an existing project, write down the design that is already there as "recorded, not re-designed": read the styles and the main pages, list the colours, fonts, sizes, spacing, button and form shapes actually used, and note where the pages disagree with each other. Show the owner the result and the disagreements, and ask only the business questions: who is it for, what should it feel like, which existing page is closest to right. In a new project, ask those questions first and propose one direction with a small sample page. Save `DESIGN.md` only after the owner's yes.

## 3. Design before code

For more than a small fix, show the owner the plan before building: which screens, what is on each, and what happens in each state. A sketch can be a short list per screen or a quick static sample. Wait for the yes on anything new; a fix inside an existing screen needs none.

Every screen is designed for all of these, not only the happy one:

| State | Question |
| --- | --- |
| Empty | What does a new user with no data see, and what should they do next? |
| Loading | What shows while waiting, and does the page jump when the data arrives? |
| Error | What does the user read, in plain words, and how do they get out? |
| Success | How do they know it worked? |
| Long and odd content | Long names, long translated text, zero, thousands, missing image |

## 4. Build inside the system

- Use the tokens and components the project already has. No new colour, font, size or one-off component without the owner's yes and a new line in `DESIGN.md`.
- Text the user sees goes in the language files when the product has more than one language (standards S17). Never build a sentence from fragments.
- Phone first. Design for 390 px wide, then widen. No sideways scrolling at 320 px (WCAG 2.2 reflow).
- Keyboard and screen reader: real buttons and links, a label on every field, a visible focus mark, errors tied to their field. Contrast at least 4.5:1 for text (WCAG 2.2 AA, standards S16).
- Right-to-left when the product has such a language: logical spacing (start and end, not left and right), mirrored layout, numbers and phone numbers kept left-to-right.
- User text is never put into HTML unescaped (standards T4).

## 5. Prove it on a screen

Never hand over UI you have not looked at. Start the app and open it in a real browser (the project's Playwright tests, the built-in browser, or a browser tool). For each changed screen take screenshots of:

1. Phone width, 390 px.
2. Desktop width, about 1280 px.
3. Each state you touched (empty, loading, error, success).
4. Right-to-left, if the product has such a language.

Then go through it with the keyboard only (Tab, Enter, Escape) and read the browser console for errors. Look at your own screenshots critically before showing them: alignment, spacing, cut-off text, anything that does not match `DESIGN.md`. Fix and take them again.

If the project has browser tests (`npm run test:web` or similar), add or update a test for the new behaviour at phone width, and run it. A browser test is the automatic check; the screenshots are for the owner's eyes.

If you cannot open a browser in this session, say so in plain words: "not seen on a screen". Never describe UI as working from the code alone. A static sample or a simulator is not the real page; mark the source (agent rule 18).

## 6. Hand over

- Put the screenshots in the pull request under "Evidence it works", with the width and the state named.
- Tell the owner in two or three steps how to see it themselves.
- Ask the `reviewer` for its design pass (skill `review`): it checks the change against `DESIGN.md` and looks at the screenshots.
- When the owner corrects the same kind of design thing twice, add it to `DESIGN.md`, and make it an automatic check where possible (agent rule 19).

## What this skill does not do

It cannot judge taste for the owner, and screenshots are evidence, not approval. The owner's look at the screen is the last check.
