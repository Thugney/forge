# forge · spec 006: én samtale og én bygge-økt per runde, ikke én økt per spec

In plain words: Feil, hull og nye funksjoner blir specer i repoet med status. `/forge:spec` bygger aldri selv. Eieren godkjenner specene i samtalen, og én økt med `/forge:build` bygger alle godkjente, med riktig modell per spec og opptil tre side om side, og gir én rapport og én pull request.
Status: Built (gren claude/project-thread-reotpk, 30. november 2026). Før det: godkjent av eieren i samtale 30. november 2026 («Oppdatere forgen, så tester vi dette her»; og: «én overordnet økt med undersesjoner … route-modell basert på tasken … 2 agenter, 3 agenter jobber samtidig»).
Depends on: none
Door: two-way

## Why

Eieren endte opp med én økt per spec. Da mister han oversikten over hvilken økt gjør hva, og et ja han gir havner noen ganger i feil økt.

## What

- `/forge:spec` skriver specen med en topp Forge kan lese (`Status`, `Depends on`, `Door`), henter eierens ja for alle specene samtidig og skriver det i fila. Den bygger aldri.
- `/forge:build` uten argument tar hele køen. Økten leder: den gir hver spec til en subagent på modellen som passer (Sonnet, Opus, Fable bare for planen, Haiku bare for å lete), kjører uavhengige specer side om side i egne arbeidskopier (høyst tre), sjekker og slår sammen hvert resultat, og ender med én gjennomgang, én pull request og én rapport.
- `scripts/spec-queue.mjs` viser køen: alle specer med status, og neste runde i bølger. En enveisdør går alene og sist. En spec som venter på et utkast, er stoppet eller mangler, står under «Not in this round» med grunnen.
- Oppstartshooken sier fra når godkjente specer venter. Ruteren sender «bygg alle godkjente specer» til en bygge-runde, og ny funksjon til en spec, ikke til bygging.
- `/forge:spec tidy` rydder specene som allerede ligger spredt i et prosjekt (eierens tillegg 30.11: «organisere de øktene, og så forholde seg til det fremover»). Køen leser også løse `SPEC-*.md` i `docs/` og rotmappa. En spec med rotete status (historikk i prosa, mangler `Depends on`/`Door`) bygges aldri før den er ryddet. Agenten finner ekte status med bevis (git, oppgavelisten, flettede PR-er), viser én tabell, får ett ja, og skriver bare en ny statuslinje øverst, med den gamle teksten bak «Før det:». Ingenting flyttes eller slettes.
- Agentregel 16 sier det samme for alle verktøy (også Codex, som bygger specene én etter én).

## Not included

Ingen kø i GitHub (issues). Ingen automatisk start av en ny økt; bare eieren kan starte en økt. Codex får ikke subagenter med valgt modell.

## How we will know it works

- `npm test`: `tests/spec-queue.test.mjs` (status på norsk og engelsk, bølger, avhengigheter, løkker, enveisdør sist, at skriptet bare leser, oppstartshooken, ruteren, skill-tekstene og regel 16).
- `npm run check` er grønn.
- Eieren prøver selv i et prosjekt: to-tre specer i én samtale, godkjenn, så `/forge:build` i en ny økt (se pull requesten).

## Decisions

Køen ligger i spec-filene, ikke i en egen fil: én sannhet, og den følger grenen. Toveisdør.

## Risks and experts

En subagent kan gjøre noe annet enn den skal; lederen leser diffen og kjører sjekkene selv før en spec merkes `Built`, og gjennomgåeren ser hele runden. Ingen ekspert trengs.

## Steps

- [x] Køen: `lib/specs.mjs` og `spec-queue.mjs`. Done when: testene for status, bølger og avhengigheter er grønne.
- [x] Skillene `spec`, `build`, `grill`, `merge`, `senior-engineer`, regel 16 og README. Done when: testen for skill-tekstene er grønn.
- [x] Oppstartshook og ruter. Done when: testene for hooken og ruteren er grønne.
- [x] Rydding: rotete status, løse `SPEC-*.md`, kandidater utenfor køen, varsel ved oppstart, ruting av «rydd specene». Done when: testene for rydding er grønne, og skriptet viser Vert sine 8 specer som «needs tidying» i stedet for å legge dem i en runde.
- [x] Forges egne specer 000 til 005 merket ferdig, så Forges egen kø er tom.
