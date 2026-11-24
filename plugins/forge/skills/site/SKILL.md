---
name: site
description: The look for anything a person sees on the web, at the level of top Dribbble and Behance work. Covers marketing sites, landing pages, shops and marketplaces, and the app screens behind them (detail pages, booking and checkout, forms, dashboards). Use with skill ui when building or redesigning such pages, when the owner shares reference designs, or when a project has no DESIGN.md yet. It picks one style, gets real photos, takes the palette from them, and checks the result on screenshots.
argument-hint: "[the site, page or flow to build, or nothing to check the current pages]"
---

# site

This skill is the craft half of UI work. Skill `ui` runs the process (agent rule 20): read the design system, design every state, prove it on a screen, get a review. This skill decides how it looks, so that the result is elegant and professional, with every part in the brand's colours.

The order when they disagree:

1. `DESIGN.md` in the project always wins.
2. This skill sets the look of a new site, or of a redesign the owner asked for. It then writes the first `DESIGN.md`, which needs the owner's yes. In an existing project without `DESIGN.md`, follow skill `ui` step 2 first: record the design that is already there. Use this skill only for the parts the owner wants changed. Never restyle a product on your own.
3. `ui-ux-pro-max`, when installed, is a lookup for UX rules, accessibility and stack patterns. Ignore its palettes and styles once the look is set.
4. `impeccable`, when installed, is the final polish pass, inside the look that is set.

Other design skills tell you to "have taste". This one tells you what to do, in order.

## The formula behind every good reference

A great page has three layers:

1. **A system.** One archetype (step 2), a palette taken from the imagery, two fonts, one radius scale, one icon set, and a fixed order of sections.
2. **One big idea.** A hero that could not belong to any other brand: a giant word, a striking photo, or a product with callouts.
3. **Two or three signature moves** (step 7), repeated across the whole page. Examples: a giant footer wordmark, bracket labels, a serif italic word inside sans headlines.

Generic AI sites have no system, no big idea, and either no signature moves or ten at once. They also have no real photos. Their palette is invented separately from the photos, every section sits on the same white background, dark sections use #000 instead of the brand's own dark shade, and the copy is vague.

Work through the steps in order. Do not write layout code before steps 1 to 4 are done. For product screens (detail pages, flows, forms, dashboards), also follow step 13.

## 1. Brief and references

Get these five facts from the repo (`PRODUCT.md`, `GLOSSARY.md`) or the conversation first. Ask the owner only for what is missing, at most five questions, and only business questions (agent rule 14):

1. What is sold, and to whom.
2. The one action a visitor should take: buy, book, call, get a quote, sign up, or search.
3. Three words for the feeling, such as "warm, family, fresh" or "calm, premium, quiet".
4. Whether the owner has their own photos, product screenshots or logo. Their own material always beats stock.
5. Real facts the site can use: prices, opening hours, area served, reviews, numbers, and partner logos they have permission to use.

### Reference library

Look for a reference folder in this order:

1. `design-references/` in the project.
2. `~/.claude/design-references/`.

If you find one:

- Read its `INDEX.md`. It has one short read per image: archetype, palette, type, big idea and signature moves.
- Filter the reads by your archetype.
- Open only the 2–3 most relevant images. Each image costs context.
- Take the system from them, never the pixels. Never copy their names, logos or copy.

These images are other designers' work, kept for private study. Never publish them, and never commit them. The Forge baseline `.gitignore` lists `design-references/`.

When the owner gives new reference images, write a read for each one in the same format, and add it to `INDEX.md` if the folder exists.

## 2. Pick one archetype

| Archetype | Fits | Base | Type | Shape |
|---|---|---|---|---|
| **A. Warm commerce** | Bakery, clothing, car rental, limousine, furniture, restaurant, local shop | Cream or a brand-tinted off-white, with dark bands in the brand's darkest shade | Bold sans display (700–800), or a bold serif for heritage brands | Rounded 16–24 px, pill buttons |
| **B. Editorial luxury** | Real estate, interiors, skincare, hotel, travel, premium furniture | Near-white, cream, or a muted tone taken from the photos | An italic or swash serif word mixed with a light sans | Hairlines, large image cards, lots of air |
| **C. Bold industrial** | Roofing, construction, trades, logistics, cleaning, gyms | Near-black ink alternating with white or cool grey | Tight grotesk (600–700, letter-spacing −0.03em), very large, often uppercase | Small radius 0–12 px, grid cells |
| **D. Product spotlight** | One hero product, car, drone or animal; launches | Dark charcoal or a white studio background | Oversized or wide sans, short lines with wide letter-spacing | Minimal: cut corners or a technical HUD |
| **E. Marketplace / search-first** | Property, rentals, stays, directories, electronics shops | Light cool or warm off-white, navy ink, and one warm accent for the call to action | A clean sans in medium weights; the content is the star | Rounded 12–20 px, dense but calm cards |
| **F. Tech, SaaS & AI** | Software, fintech, security, AI tools, courses | Warm grey or white with dark cards, or full dark with a glow | A sans, or a sans plus an italic serif word; condensed bold for fintech | Bento cards 16–28 px |
| **G. Dark statement** | Architecture, design studios, bold furniture, agencies | Near-black with one warm accent | A very large slab, condensed or wide display; small uppercase labels | Notched image cards, marquees, grid lines |
| **H. Personal brand** | Coach, consultant, photographer, freelancer, speaker | One canvas tinted from the portrait, which leads the page | A medium sans with small labels; the person's name set huge | Split columns, a compact attached button |

Do not mix archetypes on one page.

## 3. Imagery first

The images decide the palette, so get them before anything else. Take the first rung of this ladder that works:

1. **The owner's own photos, screenshots or product renders.**
2. **A free-licence stock library.**
   - With a key the owner has set (`UNSPLASH_ACCESS_KEY` or `PEXELS_API_KEY`), use the API. Refer to the key by its name only and never print it (agent rules 2 and 3).
   - Without a key, search the web for photo pages on free-licence libraries. On each page, check that the licence allows commercial use, and skip any photo marked as premium or "plus". Then read the page's main image URL, download the image, and **look at it** before using it.
   - Follow the provider's terms. With the Unsplash API, use the image URLs it returns, with their size parameters, instead of re-encoding the files. Photos downloaded under the Unsplash or Pexels licence may be cropped and re-encoded.
   - Credit the photographers in `assets/CREDITS.md` and in the footer.
3. **An image-generation tool**, if one is installed. Installing one needs the owner's yes (agent rule 5).
4. **Generated graphics in code.** Use these for archetype F and for brands with no photos: dotted particle waves, glowing node networks, isometric line drawings, or gradient meshes in the palette colours (SVG or canvas).
5. **Nothing available.** Leave clearly marked image slots and hand over a shot list. Never fake photos with gradient blobs, emoji, or random hotlinks.

### Art direction

Every photo must look as if it was shot on the same day by the same photographer.

- Use the same light, colour temperature and grade throughout. Before building, look at all chosen photos side by side, for example on a contact sheet made with ImageMagick `montage`. Installing ImageMagick or an image converter needs the owner's yes (agent rule 5). Without one, look at the photos one by one.
- Pick photos that show the place the business is actually in. A business in Lisbon needs Lisbon, not a generic skyline.
- Archetypes A, D and E: cut-out subjects, or seamless backdrops.
- Archetypes B, C and G: environmental shots.
- Archetype H: one strong portrait.
- For B, you can grade the whole page to one tone.
- Use one aspect ratio per row:
  - product cards: 1:1 or 4:5
  - listing and blog cards: 4:3
  - hero: 16:9 on desktop, 4:5 on phone
- Never use photos of real public figures. Never present generated or stock people as real team members, agents or customers.

### Shot list

Write one line per image slot:

`slot | ratio | subject | setting | light | dominant colours | mood`

Prompt pattern for image generation:

`[subject], [setting], [light], colour palette of [brand colours as words] and [neutral], [lens], editorial commercial photography, consistent grade, no text, no logos`

### Delivery

- Use AVIF or WebP where you may re-encode (see the ladder above), cropped to the slot's ratio. Set `width` and `height`, and write real alt text.
- The hero gets `fetchpriority="high"`. Every other image gets `loading="lazy"`.

## 4. Palette from the hero

Pick four colours from the hero image, or from the product for archetypes D and F:

| Token | Taken from | Used for |
|---|---|---|
| `--brand` | The dominant subject colour | Primary accents, the accent phrase, icons |
| `--accent` | A small highlight in the image | At most 10% of the page: prices, badges, stars, one word, arrow squares |
| `--ink` | The brand hue, made very dark | Dark bands, footer, headings |
| `--surface` | The lightest tone in the image | The page background |

Derive the rest so that every neutral leans toward the brand:

```css
/* Fixed hex values first: browsers without relative colour syntax use these. */
:root {
  --brand: #1f5c3a; --accent: #c99a3b;
  --ink: #0f2418; --surface: #fbfaf7; --surface-2: #f2f1ea; --line: #e2e0d6;
  --text: #1d2a22; --text-muted: #5f6b63;
}
/* Derived values for browsers that support it. */
@supports (color: oklch(from red l c h)) { :root {
  --brand: #1f5c3a;   /* from the hero subject */
  --accent: #c99a3b;  /* highlight in the hero */
  --ink:        oklch(from var(--brand) 0.22 calc(c * 0.45) h);
  --ink-2:      oklch(from var(--brand) 0.30 calc(c * 0.55) h);
  --brand-600:  oklch(from var(--brand) calc(l - 0.08) c h);
  --brand-soft: oklch(from var(--brand) 0.94 calc(c * 0.30) h);
  --surface:    oklch(from var(--brand) 0.985 0.008 h);
  --surface-2:  oklch(from var(--brand) 0.960 0.018 h);
  --line:       oklch(from var(--brand) 0.90 0.015 h);
  --text:       oklch(from var(--brand) 0.24 0.02 h);
  --text-muted: oklch(from var(--brand) 0.50 0.02 h);
  --shadow: 0 1px 2px oklch(from var(--ink) l c h / 0.06), 0 12px 32px oklch(from var(--ink) l c h / 0.08);
} }
```

Work out the fixed hex values from the derived ones in the browser, and keep both blocks in sync. A custom property declared twice in the same rule does not fall back: the second value wins even where the browser cannot use it. That is why the derived values sit in `@supports`.

Rules:

- **When the lightest tone has a different hue from the brand** (warm sand or haze next to a blue brand), derive `--surface`, `--surface-2` and `--line` from `--accent` or that tone instead. This gives a warm page with cool accents, for example sea blue on sand.
- **Follow 60-30-10.** The surface takes 60% of the page, white cards and dark bands 30%, brand and accent 10%.
- **No pure #000 and no untinted greys.** The near-black of archetypes D, F and G may be neutral, but it is never pure #000.
- **Bento tints (F):** give each card its own soft tint, all at the same OKLCH lightness and chroma.
- **Glow (dark F and G):** a radial gradient of `--accent` at 15–30% opacity. Never a rainbow.
- **Measure contrast in the browser.** Text needs WCAG 2.2 AA (4.5:1 normal, 3:1 large). Bright brands fail with white text, so put `--ink` text on them, or use `--brand-600`.
- Write the final hex values into `DESIGN.md`.

## 5. Typography

Use at most two families and four weights, self-hosted (Fontsource from npm, copied into `assets/fonts`). Adding the font package needs the owner's yes, as for any dependency.

| Archetype | Display | Body |
|---|---|---|
| A | Plus Jakarta Sans 800, Outfit 700, or DM Serif Display for heritage brands | Inter, DM Sans |
| B | Instrument Serif, Playfair Display or Bodoni Moda italic; Gloock for a huge lowercase wordmark | Inter 300–400, Manrope |
| C | Inter Tight 600–700, Archivo, or Anton uppercase | Inter |
| D | Michroma or Unbounded (wide), or Archivo | Inter |
| E | Plus Jakarta Sans 700–800, Manrope | Inter |
| F | Inter Tight or Geist, with Instrument Serif italic for one word; Anton for condensed fintech; Doto for a dotted word | Inter, Geist |
| G | Ultra (fat slab), Anton or Bebas Neue (condensed) | Inter |
| H | Inter Tight 500–600 or Manrope | Inter |

Scale:

- Hero h1: `clamp(2.6rem, 1.4rem + 4.5vw, 5.5rem)`, line-height 1.0–1.08.
- Statement words and wordmarks: up to `clamp(4rem, 2rem + 12vw, 14rem)`.
- h2: `clamp(1.9rem, 1.3rem + 2.2vw, 3rem)`.
- Always mix `rem` into fluid sizes. Sizes made of `vw` alone do not grow when the user zooms (WCAG 1.4.4).
- Body: 1–1.125rem, line-height 1.6, at most about 60 characters per line.

Headline patterns:

- **Accent last line** (A, E): "Your home abroad, / **ready before you land.**"
- **Serif italic word** (B, F): "Furniture That / *Defines your space*".
- **Giant word** (C, D, G): "ROOFING", "REST / BOLDLY".
- **Letter-spaced frame** (D): "GET THE / **PUG** / OUTTA HERE".
- **Gradient text** (F): use `background: linear-gradient(90deg, var(--ink), var(--brand)); background-clip: text; color: transparent`.
- **Name as hero** (H): the person's name, huge, behind the portrait.

Above each section heading, add an eyebrow: small uppercase text in `--brand`, letter-spaced 0.12em, marked with a dot, a dash, brackets or numbering.

Keep headlines to 8 words or fewer, and subtitles to 25 words or fewer.

## 6. Section grammar

Pick 7–11 sections for your archetype. Never put two neighbouring sections on the same background.

**A. Warm commerce**
1. Utility bar (ink).
2. Header with logo, links and a call to action.
3. Hero: eyebrow, headline, sub, two buttons, real proof, and the subject on a soft shape.
4. Trust strip of 4 icons, overlapping the hero edge.
5. Category or service tiles.
6. Featured products.
7. Why-us band (ink).
8. Promo banner with a photo that bleeds off the edge.
9. How it works, in 3–4 steps.
10. Testimonials, blog or FAQ.
11. Call-to-action band.
12. Footer (ink), 4 columns.

**B. Editorial luxury**
1. Hero image card with the headline at bottom left.
2. Statement paragraph.
3. Stats row.
4. Listings or products.
5. Process rows, with one active row.
6. Large quote.
7. FAQ.
8. Closing image card.
9. Footer with a wordmark.

**C. Bold industrial**
1. Full-bleed hero with glass cards.
2. Mixed-weight statement.
3. Image pair.
4. Services list with one active card.
5. Dark stats band with real client logos.
6. Projects grid.
7. Process.
8. Call to action.
9. Footer.

**D. Product spotlight**
1. Full-viewport hero with spec callouts and a slide counter.
2. Features with leader lines.
3. Numbered model accordion.
4. Reviews.
5. Call to action.
6. Footer with a wordmark.

**E. Marketplace**
1. Utility bar.
2. Header with sign-in.
3. Hero: headline left, image right, with a small floating UI chip that tells the value. Example: "Airport pickup · booked".
4. Search form overlapping the bottom of the hero.
5. City or category tiles.
6. Listings grid. Each card has an image, a badge, a heart, a price with its unit, a location pin, a specs row with icons, and an arrow square.
7. Services band (ink).
8. A trust feature section with a UI card over a photo.
9. How it works.
10. Host or seller call to action.
11. Footer.

**F. Tech, SaaS & AI**
1. Hero with the product or a generated graphic.
2. Real customer logos.
3. 3 bento cards with real UI.
4. How it works.
5. Benefits.
6. Testimonial with metrics.
7. Pricing.
8. FAQ.
9. Call to action.
10. Dark footer with a wordmark.

**G. Dark statement**
1. Hero where the type interlocks with the image.
2. Marquee.
3. Statement paragraph.
4. Category tiles with arrow squares.
5. Featured collection.
6. Journal.
7. Footer with a wordmark.

**H. Personal brand**
1. Portrait hero: left column with role and stats, right column with mission and call to action, the name huge behind.
2. What I help with.
3. Results.
4. Method.
5. Testimonials.
6. Booking call to action.
7. Footer.

Layout: container 1200–1280 px, section padding `clamp(64px, 9vw, 128px)`. Every edge sits on the grid.

## 7. Signature moves (pick 2 or 3, use them everywhere)

1. **Giant footer wordmark.** The brand name at 15–25vw, cropped by the bottom of the page.
2. **Watermark word.** A huge word behind a section, at 4–8% opacity.
3. **Type interlocks with image.** The image card has a notch that holds the headline word. Build it with `clip-path` or stacked cards.
4. **Serif italic word** inside every sans headline.
5. **Statement paragraph** that fades from `--text` to `--text-muted`, or has italic serif words.
6. **Marquee strip.** One line of huge, low-contrast or outlined text, scrolling slowly. Give it a visible pause button, because WCAG 2.2.2 requires a way to stop content that moves by itself. It also stops under `prefers-reduced-motion`.
7. **Labels as code**, such as `[Features]`, `(/featured)`, or `01 — Services`.
8. **Hairline grid.** Cells with 1 px `--line` borders and no shadows.
9. **Bento with real UI.** Product screens, charts or notifications rebuilt in HTML.
10. **Spec callouts.** Leader lines from the product to labels.
11. **Shaped section edges.** Waves, a torn or mountain edge, or cut corners. Use one shape for the whole site.
12. **Glass stat card over the hero.** `backdrop-filter: blur(16px)` with a 10–15% white background.
13. **Form overlapping the hero.** A search, booking or tracking form across the hero's bottom edge.
14. **Icon medallion.** A round icon badge overlapping the edge of a card image.
15. **Attached arrow button.** A dark label with a small square of `--accent` holding an ↗. Reuse the square on cards and tiles.
16. **Numbered accordion list** with thumbnails. The open row shows a large image.
17. **Generated graphic.** Particles, node networks or wireframes, drawn in palette colours.
18. **Sticker tag.** One small rotated label in `--accent`.
19. **Tilted card fan.** 3–5 cards, each rotated between −6° and 6°, each with its own tint.
20. **Product pedestal** with stat bubbles around it.

Write each chosen move and where it is used in `DESIGN.md`.

## 8. Components

- **Buttons.** Two styles only: primary (a filled pill with an arrow, or move 15) and secondary (ghost or white). Height 44–52 px.
- **Cards.** White on the surface colour, with `--shadow` and the archetype's radius. In the hairline-grid move, use borders instead. Images use `object-fit: cover`. On hover, lift the card 2–4 px and scale the image to 1.03.
- **Icons.** One set only. Use Lucide (`lucide-static` from npm), with the owner's yes for the package, and inline the SVGs at stroke 1.75. When you strip `width` and `height`, strip them only from the `<svg>` tag: shapes such as `rect` need theirs. Put each icon in `--brand` inside a 40–56 px circle of `--brand-soft`. On dark bands, use a white or accent icon on an 8–10% white circle.
- **Badges, prices, ratings.** Badges and stars in `--accent`. Old prices struck through. A price always shows its unit.
- **Logo.** A simple geometric glyph plus a wordmark in the display font.
- **Motion.**
  - Content fades up 12 px over 400–600 ms, with `cubic-bezier(.2,.7,.2,1)` and a 60 ms stagger.
  - Respect `prefers-reduced-motion`.
  - Nothing bounces.

## 9. Copy and honesty

- Use the brief's real facts. Write specific benefits, with 2–3-word titles and one line each. Use the glossary's words.
- Never publish invented reviews, ratings, customer counts, stats, partner logos or team members as if they were real. Use the owner's own, or mark the block once as sample content and list it in the handover.
- Write in the site's language, naturally. For right-to-left languages, use logical CSS properties and a mirrored layout. Keep numbers and phone numbers left to right.

## 10. Build

- Use the project's stack. For a new standalone site, plain semantic HTML and CSS is enough; use Astro if it will grow (agent rule 12 decides, and a new stack gets a decision record). Do not add a component library to a marketing site.
- Every colour, radius and shadow comes from a token. For repeated parts (cards, icons), use a small build script or the framework's components rather than copy-paste.
- User text is never put into HTML unescaped.
- Phone first, at 390 px:
  - headline above the image
  - the overlapping form stacks
  - card rows scroll sideways with scroll-snap
  - the nav becomes a menu button
  - no sideways page scroll at 320 px
- Accessibility: real buttons and links, a visible focus ring in `--brand`, and a label on every field.
- Performance: preload the hero image and one font. Aim for an LCP under 2.5 s.

## 11. Look, criticise, fix (at least two rounds)

Take screenshots with the project's Playwright tests or a browser tool.

- **Serve the site over http** (for example `python3 -m http.server`). Under `file://`, the browser blocks fonts, so the screenshots lie.
- **Before full-page screenshots, make images load eagerly.** Set `loading = 'eager'` on every image and scroll the page once, or lazy images show up blank.
- Check `document.documentElement.scrollWidth` at 390 px. It must equal 390.
- Read the console for errors.

Build the header and hero first. Take screenshots at 1440 and 390 px, check them against the quality bar below, and fix what fails.

Then show the owner the direction and wait for their yes before building the rest (skill `ui`, step 3):

- the hero screenshots;
- the archetype;
- the four colours;
- the fonts;
- the signature moves you chose.

After the yes, build the rest, take full-page shots, and check the bar again.

Quality bar:

- [ ] I can name the brand colour and the ink at a glance, and both come from the imagery.
- [ ] The hero has one big idea that only this brand could have, and its main subject is visible, not cropped away or covered.
- [ ] There are 2–3 signature moves, each repeated at least twice.
- [ ] Each headline has exactly one accent phrase or italic word.
- [ ] Every photo looks like the same shoot and shows the right place.
- [ ] There are no untinted greys and no pure #000.
- [ ] Neighbouring sections have different backgrounds, and there is at least one dark band (light archetypes).
- [ ] One icon set, one radius scale, two button styles, one image ratio per row, and no image used twice.
- [ ] Every edge is on the grid, and no overlapping element covers text.
- [ ] Text contrast passes AA, measured.
- [ ] At 390 px: no sideways scroll, no orphan words in headlines, and tap targets of at least 44 px.
- [ ] Squint test: about 3 colours and a clear story from top to bottom.

If you cannot open a browser, say "not seen on a screen". Never call a design finished from the code alone.

## 12. Hand over

Hand over through skill `ui`, step 6:

- Desktop and phone screenshots in the pull request, with the width and the state named.
- `DESIGN.md`, which needs the owner's yes. It records:
  - the archetype
  - the hex colours and tokens
  - the fonts
  - the radius scale
  - the icon set
  - the image direction
  - the signature moves and where each is used
  - the section order
- The sample content still to replace, and the photo credits.
- Ask the `reviewer` for its design pass.

## 13. App screens: flows, forms, detail pages, dashboards

Use this part when the job goes past the marketing page and into the product itself: a detail page, booking or checkout, sign-up, settings, or a dashboard.

App screens keep the same system as the marketing page: tokens, fonts, icons, radius and photos. Two things change:

- **Less decoration.** Carry at most one signature move into the flow, usually the attached arrow button or the accent square. Giant wordmarks, marquees and watermarks stay on marketing pages.
- **More clarity.** Spend the visual weight on the one action and the numbers the user must trust.

### 13.1 Map the flow before drawing

Write the flow as a list, one line per screen:

`screen | its one job | primary action | what can go wrong | what the user must see to trust it`

Then cut:

- Each screen has one primary action.
- Remove any step that asks for something you already know or can ask later.
- Most bookings and checkouts fit in 3–4 steps.

### 13.2 Detail page (listing, product, service)

**Top of the page:**

- Breadcrumb.
- Title, with a location or category line and one trust badge.
- Gallery: one large image plus 3–4 thumbnails, and a "View all N photos" button.
- Specs bar: 4 icon facts, for example beds, baths, m², and furnished.

**Left column** (about 62%):

- Overview in plain words.
- Amenities in a 2-column icon grid, with "Show all".
- House rules and cancellation terms.
- Location: a map with "exact address after booking", when privacy needs it.
- Who manages the place.
- Reviews, only if they are real. With none yet, show an honest empty state: "New here · no reviews yet".

**Right column** (about 38%): a sticky action card with:

- The price and its unit.
- Date and guest inputs.
- A line-item breakdown and the total.
- The primary button.
- A reassurance line under the button, such as "You won't be charged yet".

**Phone layout:**

- The action card becomes a sticky bottom bar: price with unit on the left, primary button on the right. Respect `env(safe-area-inset-bottom)`.
- The gallery becomes a swipeable strip with a "1 / 5" counter.

### 13.3 Checkout and booking flows

**Layout:**

- A labelled stepper at the top, such as "1 Trip · 2 Extras · 3 Your details · 4 Pay". Never bare dots.
- On the left, one form column, at most 560 px wide.
- On the right, a sticky summary: photo, title, dates, guests, line items and total. It updates live as choices change.
- On phone, the summary collapses to a "Total $X · Details" disclosure at the top.

**Buttons:**

- The primary button names the next step, such as "Continue to your details".
- On the last step, it names the commitment and the amount, such as "Pay $1,138".
- A "Back" link sits beside it.
- When the step changes, move focus to the new step's heading.

**Honest pricing:**

- The full total is visible on every step. No fee appears for the first time on the last step.
- Extras are toggle cards that show their price, and they start **off**. Never pre-tick an extra.
- Show the currency and the unit every time.

**Payment:**

- Show payment methods as radio cards: card, Vipps, bank transfer, and so on.
- Send the user to the provider's hosted checkout (Stripe Checkout, Vipps, Adyen) for the payment itself.
- Never build card-number fields yourself, not even in a mock.
- Real payments are a one-way door. Before wiring a payment provider or taking real money, stop and wait for the owner's yes (agent rule 9). Mark the pull request "Needs expert review" (agent rules 9 and 15).
- Next to the pay button, show the cancellation terms in one line, plus "Secure payment by [provider]".

**Save progress:**

- Keep entered data when the user goes back, or reloads the page.

### 13.4 Forms

**Layout and fields:**

- One column, with labels above the fields. Mark optional fields "(optional)", instead of marking required ones with stars.
- Use real input types and `autocomplete`: `name`, `email`, `tel`, `country`. Put the country code in its own select, next to the phone field.
- Ask only for the personal data the owner decided to collect. Add no field "because it is useful".
- Input text is at least 16 px, so phones don't zoom in. Tap targets are at least 44 px.

**Validation:**

- Validate when the user leaves a field, and again on submit. Never validate while they type.
- Put the error under its field, in plain words that say how to fix it: "Enter an email like name@example.com". Wire it up with `aria-describedby` and `aria-invalid`.
- On a failed submit, show a short error summary at the top. It links to each field, and receives focus.
- Never clear what the user typed.
- Keep buttons enabled, and explain what is missing when they are pressed. A disabled button explains nothing.

**Choices:**

- Short sets of options are radio cards or segmented controls, not dropdowns.

### 13.5 Every screen in every state

Design and build each of these. Make each one reachable for testing, for example with `?state=error`.

| State | What it shows |
|---|---|
| **Default** | Real-looking data |
| **Loading** | A skeleton shaped like the real layout. A pressed button keeps its width and shows a spinner plus a verb, such as "Checking availability…" |
| **Empty** | An icon, one line explaining why it is empty, and one action |
| **Error** | What happened, what to do next, and the user's input kept. Field errors as in 13.4 |
| **Success** | A clear confirmation, a reference number, and what happens next |
| **Edge** | Long names, zero, many items, a missing photo, a sold-out date |

### 13.6 Confirmation screen

- A large check icon, a headline with the person's name, and the booking reference in tabular numbers.
- A timeline of what happens next, from now until the end of the booking. Example: Today, confirmation email. 2 days before, driver details. Arrival, pickup.
- One named contact route, with the language they chose.
- Secondary actions: add to calendar, share with family, change or cancel.

### 13.7 Dashboards

- **Answer "what needs my attention?" first.** Top row: up to 4 KPIs, each showing its change since the last period. Then one main chart. Then an action list or table.
- **Status pills** use colour plus text, never colour alone.
- **Numbers** are right-aligned, with `font-variant-numeric: tabular-nums`.
- **Filters** go at the top. Each widget has its own empty state.
- **Navigation:** a sidebar about 240 px wide that collapses to icons, with content up to 1440 px wide.
- **Charts:** use the `dataviz` skill when it is installed.

### 13.8 Phone patterns

- Sticky bottom bars for the main action. Nothing important hides behind them, so add bottom padding equal to the bar's height.
- Bottom sheets for filters, date pickers and details.
- Filter chips in a row that scrolls sideways.
- Nothing important only on hover.
- Keep the primary action within thumb reach.

### 13.9 Microcopy

- Buttons are a verb plus an object, such as "Add airport pickup".
- Dates have no ambiguity: "Thu 12 Dec".
- Money always shows the currency.
- Put the reassurance next to the commitment.
- Never blame the user.
- Use the glossary's words.

### 13.10 Build pitfalls found in testing

- **Share tokens between the marketing pages and the app screens, not section class names.** A marketing `.top` or `.fair` rule will restyle an app component with the same name, so give app components their own names, such as `.sum-top` or `.fairnote`.
- **Add `[hidden]{display:none !important}`.** Without it, any component with its own `display` rule ignores the `hidden` attribute.
- **Use child selectors (`.specbar > div`) in grids of cards.** A plain `.specbar div` also hits the divs nested inside, which breaks padding and overflows on phone.
- **Find the cause of any phone overflow and fix it.** List every element wider than the viewport, and fix that element. Never hide the problem with `overflow-x: hidden` on the body.
- **Click through the whole flow in Playwright:**
  - submit an empty form, and check the error summary gets focus;
  - fill the form, and check that each step's heading gets focus;
  - pay, and check you land on the confirmation screen.

### 13.11 Extra checks for app screens

Add these to the quality bar in step 11:

- [ ] In 5 seconds, can a first-time user say what this screen is for and what to press?
- [ ] Is there exactly one primary action per screen, and is it the strongest element?
- [ ] Is the total price visible on every step, with no surprise fees, and are extras off by default?
- [ ] Does every field have a label, a type and `autocomplete`, with errors tied to their fields?
- [ ] Is every state screenshotted: default, loading, error, empty and success?
- [ ] Does a keyboard-only run through the whole flow work, with focus moving to each new step's heading?
- [ ] On phone: is the main action sticky and within thumb reach, with nothing hidden behind sticky bars?

## Do not

- Use purple-to-blue gradients by default, glassmorphism everywhere, or emoji as icons.
- Use more than three signature moves.
- Centre all the text.
- Put every section on the same white background.
- Use more than two fonts.
- Mix photos with different lighting.
- Write filler.
- Show fake logos, people or numbers as real.

## What this skill does not do

It cannot judge taste for the owner. Screenshots are evidence, not approval: the owner's look at the screen is the last check.
