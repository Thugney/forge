# forge · spec 004: kontrollene fra Eriteach Vert i alle prosjekter (Oxlint, tak, `npm run check`, kontroll før push, CI på pull requests)

**Status:** ferdig, flettet til main. Før det: bestilt og godkjent av eieren i samtale 25. november 2026 («yes to that, and i want you to add it to forge my tools so this applies to all going forward on a worktree on another project new project everywhere»); endelig godkjenning i pull requesten. **Dato:** 25. november 2026. **Kilde:** Eriteach Vert, beslutning `docs/decisions/0008-linter-oxlint.md` (main 42366585).

**For eieren:** Hvert prosjekt får de samme gratis kontrollene som Eriteach Vert nå har: en linter som passer TypeScript-versjonen, et tak for gamle funn og store filer som bare kan gå ned, én rask kommando før hver push, og GitHub-kontroller bare på pull requests så Actions-minuttene ikke brennes. Det koster ingenting, kunden merker ingenting, og alt kan tas bort igjen.

## Bakgrunn

I Eriteach Vert kunne ikke Forge-standarden (ESLint med typescript-eslint) kjøre, fordi prosjektet bruker TypeScript 7.0.2: typescript-eslint støtter bare TypeScript `>=4.8.4 <6.1.0` ([dependency versions](https://typescript-eslint.io/users/dependency-versions/)), og TypeScript 7 har ikke det gamle JavaScript-grensesnittet. Løsningen ble Oxlint med typebasert modus ([oxc.rs](https://oxc.rs/docs/guide/usage/linter/type-aware.html)), tak for 3 819 gamle funn og 27 store filer, `npm run check`, en pre-push-hook eieren installerte selv, og CI bare på pull requests fordi Actions stoppet på betaling. En uavhengig gjennomgang fant to hull som ble tettet: linteren kunne bli grønn om typekontrollen stille sluttet å virke, og taket kunne heves ved å redigere listen.

## Beslutning

1. **Linter-valg i skill `checks`:** ESLint + typescript-eslint er fortsatt standard. Med TypeScript 7 eller nyere: Oxlint med `oxlint-tsgolint` og malen `.oxlintrc.json` med de samme Forge-reglene. Agenten sjekker gjeldende versjoner i den offisielle dokumentasjonen før installasjon.
2. **Tak (sperrehake) som maler:** `lint-ratchet.mjs` (Oxlint eller ESLint), `size-ratchet.mjs`, `ratchet-common.mjs`. Skrevet som `.mjs` med bare Node-innebygde moduler i stedet for `.ts` som i Eriteach, så de virker i alle Node-prosjekter uten `tsx`, og Forge kan teste dem med `node --test`. Vernene fra gjennomgangen er med: taket på main gjelder alltid (laveste tall vinner), `--update` senker bare, exit 2 ved stderr fra Oxlint, krasj i ESLint, forsvunne typefunn eller fall over 20 % (for tak på minst 50 funn).
3. **`npm run check`** (typesjekk + linter + filstørrelse, ca. 20 sekunder) og **kontroll før push:** `hooks/pre-push` med merke, sjekk av avhengigheter, linjen `scripts/hooks/* text eol=lf` i `.gitattributes`, og `install-hooks.mjs` som installerer i git-mappen som deles av alle worktrees, nekter å skrive over en fremmed hook, og nekter når `core.hooksPath` er satt. Eieren installerer den selv; skillene sier at agenten skal be eieren og aldri gå rundt sikkerhetsfilteret.
4. **CI-malen** kjører på `pull_request` og `workflow_dispatch`, ikke på hver push til main, med `concurrency` og `fetch-depth: 0` så taket på main også gjelder i CI. Kostnaden forklares for eieren.
5. **`health`** kjenner Oxlint, rapporterer `check`-skriptet, takene, om kontrollen før push er installert, og om CI kjører på hver push.
6. **Guard-hooken** sier fra når en takfil redigeres for hånd eller `core.hooksPath` endres.
7. Koblet inn i `start`, `onboard`, `checks` (ny del 5 om worktrees og nye maskiner), `build` (parallelle worktrees), `merge`, `health`, standardlisten og standardmalen.

## Alternativer som ble vurdert

- **Malene som `.ts` slik som i Eriteach:** krever `tsx` eller Node med typestripping i hvert prosjekt, og Forge kunne ikke testet dem uten avhengighet. Forkastet.
- **Bare ESLints egne bulk suppressions for ESLint-prosjekter:** filen kan redigeres for hånd og har ikke vernet mot en ødelagt linter. Lov å beholde der den finnes; ratchet-skriptet anbefales.
- **Installere hooken fra Forge eller onboard:** sikkerhetsfilteret stopper agenter fra å installere git-hooks, og det er riktig. Forkastet.

## Konsekvenser

- Uten CI på hver push til main er den lokale kontrollen og testbevisene det som holder main grønn. Skill `merge` sier at `npm run check` og testene kjøres på main etter en merge.
- Vernet mot forsvunne typefunn virker bare når taket har typefunn; et helt rent prosjekt er avhengig av at Oxlint eller ESLint feiler høylytt.
- `--confirm-drop` kan senke taket etter et stort fall. Det står i pull requesten og sjekkes av gjennomgangen.
- Innstillingene i `size-ratchet.mjs` (grense og unntak) står i prosjektets kopi og kan endres; det er en beslutning som skal begrunnes i pull requesten.

**Dør:** toveis. **Tillit:** middels (Oxlints typebaserte modus er ny).

## Ikke-mål

- Ingen endring i Eriteach Vert i denne omgangen.
- Ingen ny avhengighet i Forge eller i hook-skriptene.

## Bevis

- `npm test` i Forge: se pull requesten (nye tester i `tests/checks-templates.test.mjs` og `tests/workflow.test.mjs`).
- Prøvd med ekte Oxlint (typebasert) i et kasteprosjekt: funn telles, et nytt funn feiler, ca. 0,7 sekunder.
- Uavhengig gjennomgang: ett må-rettes (taket på main ble hoppet over når prosjektet lå i en undermappe) og åtte bør-rettes; alle rettet, med tester.
- Ikke testet: med ekte ESLint (testene bruker en falsk linter med samme JSON-format), og pre-push-hooken i en ekte push.
