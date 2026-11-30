# forge · spec 003: skill `site`, utseendet på det en person ser

**Status:** ferdig, flettet til main. Før det: bestilt og godkjent av eieren i samtale 25. november 2026 («ja, push når det er ferdig»); endelig godkjenning i pull requesten. **Dato:** 25. november 2026. **Bestilt av:** eieren, som delte over 30 referansedesign («elegant og profesjonelt, hver del matcher fargene på siden») og ba om en skill som bygger slike sider, og om UX på samme nivå.

## Mål

Skill `ui` sørger for prosessen (regel 20): designsystemet først, alle tilstander, bevis på skjerm. Den sier ikke hvordan siden skal se ut. Skill `site` fyller det hullet:

1. Én av åtte stiler per side, med fast seksjonsrekkefølge.
2. Ekte bilder først, og fargepaletten hentes fra hovedbildet, slik at alle deler matcher.
3. To eller tre signaturdetaljer som gjentas, i stedet for ti tilfeldige effekter.
4. Del 13: produktskjermer (detaljside, booking og kasse, skjema, tilstander, bekreftelse, dashbord).
5. Agenten sjekker egne skjermbilder mot en kvalitetsliste, minst to runder.

## Rekkefølge mellom designskills

`DESIGN.md` vinner. Deretter `site` for utseendet, `ui-ux-pro-max` som oppslag for UX-regler (fargene ignoreres når utseendet er satt), `impeccable` for siste finpuss, og `frontend-design` som reserve. Skrevet inn i skill `ui`, ruteren og `ui-guard`.

## Ikke-mål

- Ingen bilder i repoet. Referansebildene er andres arbeid og ligger i `design-references/`, som står i `.gitignore`.
- Ingen ny avhengighet i hook-skriptene. Fonter og ikoner legges til i prosjektet bare med eierens ja (regel 5).
- Skillen erstatter ikke eierens blikk på skjermen.

## Bevis

- `npm test`: alle tester grønne, med ny test for skill `site` og oppdatert rutertest.
- Bygget med skillen i eierens økt (utenfor repoet): en markedsplass-forside og en hel bookingflyt (detaljside, kasse i fire steg, bekreftelse), med skjermbilder i 1440 px og 390 px og klikk gjennom flyten i Playwright. Resultatet står i pull requesten.
- Ikke testet: i en ekte Claude Code-økt på Windows, og av en annen person.
