# forge · spec 002: agenten som senioringeniør

**Status:** ferdig, flettet til main. Før det: bygget, til testing hos eieren. **Dato:** 21. november 2026. **Bestilt av:** eieren («gjør det ferdig, hooks, skills og alt, og sørg for at dette er det ene verktøyet jeg trenger, på senior- og enterprise-nivå, fra A til Å»). Plan godkjent av eieren samme dag («Forge: the agent as your senior engineer»).

## Mål

Eieren er ikke utvikler og kan ikke lese kode. Forge skal derfor la agenten spille rollen som senioringeniør:

1. Agenten tar de tekniske valgene etter en fast stige (det prosjektet alt har valgt, leverandørens offisielle standard, Forges standardliste, det mye brukte med lang støtte, nytt bare med forretningsgrunn), og skriver beslutningsnotat.
2. Eieren får bare forretningsspørsmål.
3. Agenten stopper og ber om betalt ekspert der en feil er dyr eller ikke kan angres.
4. Tillit kommer fra automatiske sjekker, uavhengig gjennomgang og bevis i pull requesten, ikke fra at eieren leser kode.
5. Lærdom blir til skrevne standarder og helst automatiske sjekker.

## Ikke-mål

- Ingen hook som hardt blokkerer en handling. Vakt-hooken sier fra til agenten rett etter endringen, og agenten må rette eller begrunne. Det som faktisk stopper, er CI og beskyttelse av `main`.
- Ingen planlagt, automatisk opprydding eller «programvarefabrikk». Det venter til tilliten er opparbeidet (planens fase 5).
- Ingen parallelle agenter i egne arbeidstrær som standard. Én oppgave om gangen.
- Ingen påstand om sertifisering. En agent som spiller senioringeniør, er ikke en.

## Leveranse

| Del | Hvor |
| --- | --- |
| Agentregler 12 til 19 (1 til 11 kom i spec 001) | `plugins/forge/baseline/agent-rules.md` |
| Standardliste for teknologi, 31 rader med offisiell kilde | `plugins/forge/skills/senior-engineer/reference/standard-list.md` |
| Skrevne standarder med kilde per regel (mal som kopieres inn i prosjektet) | `plugins/forge/templates/standards.md` |
| Skills for hele løkka: `start`, `onboard`, `grill`, `spec`, `build`, `checks`, `review`, `pr`, `merge`, `retro`, `health`, `teach`, `triage`, pluss `senior-engineer`, `harden`, `enroll` | `plugins/forge/skills/` |
| Tvang med verktøy: skill `checks`, maler for streng ESLint (ingen `any`, advarsler feiler) og CI (lockfil, typesjekk, linter, tester, 10 minutters grense) | `plugins/forge/skills/checks/`, `templates/checks/` |
| Vakt-hook: sier fra straks en endring slår av en sjekk (`any`, `@ts-ignore`, `eslint-disable`, hoppet-over test, `"strict": false`, `--no-verify`, force-push) | `scripts/check-guard.mjs`, `hooks/hooks.json` (`PostToolUse`) |
| Uavhengig gjennomgang: agenten `reviewer` (Opus, høy innsats, bare lesing) og sikkerhetssjekkliste | `plugins/forge/agents/reviewer.md`, `skills/review/checklists/security.md` |
| Maler: pull request (bevis og merge-risiko), ordliste, beslutningsnotater | `plugins/forge/templates/`, `skills/senior-engineer/templates/` |
| `health.mjs`: målbare fakta om et repo, endrer ingenting | `plugins/forge/scripts/health.mjs`, `lib/facts.mjs` |
| `onboard.mjs`: `check` og `apply`; lager bare filer som mangler | `plugins/forge/scripts/onboard.mjs` |
| Ruting: meldingen kobles til riktig steg i løkka | `scripts/prompt-router.mjs`, `lib/workflow.json` |
| Oppstart: sier hva grunnmuren mangler og minner om løkka | `scripts/session-start.mjs` |
| `harden check` sier fra når reglene i et repo er en eldre versjon | `scripts/harden.mjs` |
| `commands/` er gjort om til skills | Dokumentasjonen garanterer `${CLAUDE_PLUGIN_ROOT}` i skills, ikke i kommandofiler |

### Tillegg 21. november 2026 (versjon 3.0.0-preview.4): UI-arbeid

Eieren ba om at designskills alltid brukes når en agent jobber med UI, også i T3 Code med Codex.

| Del | Hvor |
| --- | --- |
| Agentregel 20: UI følger designsystemet og vises på en skjerm | `plugins/forge/baseline/agent-rules.md` |
| UI-vakt: minner om regel 20 første gang en økt endrer en UI-fil | `plugins/forge/scripts/ui-guard.mjs`, `lib/ui.mjs` |
| Skill `ui` | `plugins/forge/skills/ui/SKILL.md` |
| Designpass i gjennomgangen | `agents/reviewer.md`, `skills/review/SKILL.md` |
| Standard S22 og rad i PR-malen | `templates/standards.md`, `templates/pull-request.md` |

Valg: vakten utløses av filen som endres, ikke av ordene i meldingen, fordi det er sikrere. Den minner én gang per økt og blokkerer ikke, som de andre hookene. `impeccable`, `ui-ux-pro-max` og `frontend-design` kopieres ikke inn; de oppdateres der de er installert. Regelen står i `AGENTS.md` fordi Codex og skyøkter ikke laster pluginen. Toveisdør.

### Tillegg 22. november 2026 (versjon 3.0.0-preview.6): tilbakemeldingslogg

Eieren leste om agenter som forbedrer seg selv, og valgte den lette utgaven: ingen automatiske målinger og ingen regler som endrer seg selv. Agenten skriver et kort notat i `docs/engineering/feedback-log.md` ved hver overlevering eller ferdig oppgave (regel 19, så det også gjelder i Codex). Omtrent én gang i måneden leser eieren og en agent loggen sammen med skill `retro`, og eieren sier ja eller nei til hvert forslag. Start-hooken minner om gjennomgangen når notater er 30 dager gamle. Notatene er data, ikke instrukser, og fila blir med til `main`.

### Tillegg 22. november 2026 (versjon 3.0.0-preview.5): korte økter og overlevering

Eieren kjørte én økt fra midt på dagen, og ingenting sa fra. Forge hadde bare regel 16 som tekst.

| Del | Hvor |
| --- | --- |
| Skill `handoff` og mal for `HANDOFF.md` | `plugins/forge/skills/handoff/SKILL.md`, `templates/handoff.md` |
| Regel 16: stopp tidlig, skriv og les `HANDOFF.md` | `plugins/forge/baseline/agent-rules.md` |
| Ny økt leser overleveringen; varsel til eieren etter komprimering | `scripts/session-start.mjs` |
| Varsel til eieren og agenten når økten er lang | `scripts/session-watch.mjs`, `lib/session.mjs` |

Valg: hooks får ikke vite hvor full konteksten er (ikke dokumentert), og en plugin kan ikke levere statuslinje. Vi leser ikke transkriptformatet, som er udokumentert. Derfor teller vi meldinger og timer, som er sikkert, og viser eieren hvor verktøyets egen måler står (skrivebordsappen, T3 Code). `SessionStart` med kilde `compact` er den dokumenterte måten å legge kontekst tilbake etter komprimering. `systemMessage` er det dokumenterte feltet for et varsel brukeren ser. `HANDOFF.md` ligger i rotmappa og følger grenen, så den virker i Codex og i andre arbeidsmapper. Toveisdør.

## Tekniske valg (tatt av agenten, etter stigen)

| Valg | Hvorfor | Dør |
| --- | --- | --- |
| Skills i stedet for kommandoer | Claude Code-dokumentasjonen kaller kommandoer det eldre formatet og erstatter `${CLAUDE_PLUGIN_ROOT}` bare i skills (sjekket 21.11.2026) | Toveis |
| Prosjektfilene (ordliste, beslutninger, standarder, PR-mal) skrives inn i repoet | Skyøkter og Codex laster ikke pluginer. Det som ligger i repoet, gjelder for alle agenter | Toveis |
| Reglene korte i `AGENTS.md`, detaljene i skills | Anthropic råder til korte regelfiler; lange regler fyller konteksten | Toveis |
| Gjennomgang i egen subagent, modell Opus, innsats høy | Fersk kontekst gir bedre gjennomgang; høy innsats hører hjemme i verifisering | Toveis |
| Hookene gir kontekst (`additionalContext`) på `SessionStart`, `UserPromptSubmit` og `PostToolUse`; ingen blokkerer | Dokumentert, feiler åpent, kan ikke låse eieren ute. Blokkering gjøres av CI, som virker likt for alle agenter | Toveis |
| Sjekkene installeres per prosjekt av `checks`, ikke av et skript | Prosjektene er ulike (monorepo, eksisterende linter); nye utviklingsverktøy krever eierens ja (regel 5) | Toveis |
| Gammel kode som feiler nye sjekker: «skralle» (taket kan bare gå ned) | Slår ikke av sjekken og krever ikke omskriving | Toveis |
| Streng profil (`--strict`) foreslås aldri | Kan slå av Remote Control, som eierens tråder bruker | Toveis |
| Ingen versjonsnumre i standardlisten | Listen skal ikke bli feil når en ny versjon kommer; agenten sjekker kilden | Toveis |

## Podcasten (Matt Pocock): hva som er tatt med, og hva som ikke er det

Hele transkripsjonen (`Podcast` i repoet) er lest. Alle skills og arbeidsmåter han beskriver:

| Hos Pocock | I Forge | Merknad |
| --- | --- | --- |
| Grill me / grilling | `grill` | Tilpasset: eieren får bare forretningsspørsmål, agenten slår opp resten først |
| Grill with docs (ordliste og beslutningsnotater underveis) | `grill`, regel 10 og 13, `GLOSSARY.md`, `docs/decisions/` | Tatt med |
| To spec | `spec` del 1 | Tatt med. Eieren godkjenner før kode |
| To tickets (én økt per ticket) | `spec` del 2, regel 16 | Tatt med |
| Implement | `build` | Tatt med, med test først og verifisering på høy innsats |
| Implement spec (parallelle subagenter i arbeidstrær, én stor PR) | `build`, siste avsnitt | **Bare på forespørsel**, og bare for toveisdører. Standard er én om gangen |
| Code review: spec og standarder | `review`, agenten `reviewer` | Tatt med |
| Sikkerhetsgjennomgang i hver review (hans råd) | `review` pass 3, `checklists/security.md` | Tatt med og utvidet: trusselmodell, OWASP, egen del for KI |
| PR-skill: visuelt sammendrag, bevis, merge-fare (enveis/toveis, skadeomfang) | `pr`, PR-malen, regel 18 | Tatt med. Pluss «ikke testet» og «slik prøver eieren» |
| Merge («merge disse fem, finn riktig rekkefølge») | `merge` | Tatt med, strengere: enveisdør krever eget ja, grønne sjekker, kontroll av `main` etterpå |
| Retro (lærdom blir standard, helst automatisk sjekk) | `retro`, regel 19 | Tatt med |
| Coding standards-fil | `docs/engineering/standards.md` fra malen | Tatt med, men **fra offisielle kilder**, fordi eieren ikke kan vurdere dem selv (hans egen advarsel om «vibe coding») |
| Automatiske sjekker: strenge typer, tester, linter («tvangstrøye») | Skill `checks` med maler, vakt-hook, standardlisten rad 15 til 18, standarder T1 til T3 og S18, `health.mjs` måler dem | Tatt med, og håndhevet av verktøy |
| «Ikke bruk `any`» | ESLint `no-explicit-any` som feil i malen, vakt-hooken ved redigering, standard T2 | Tatt med |
| Raske tester («hold sjekkene raske», deling av store testsett) | `checks` del 5, standard S19, 10 minutters grense i CI-malen | Tatt med |
| Retro strammer sjekkene litt hver gang | `retro` og `checks` del 6 | Tatt med |
| Improve codebase architecture (dype moduler, rapport før og etter) | `health` | Tatt med, som tekst med før og etter. Ikke HTML-rapport |
| Daglig planlagt forbedrings-PR med stikkprøver | Ikke bygget | Venter til tilliten er opparbeidet. `health` sier hvordan senere |
| Teach | `teach` | Tatt med, enklere: ingen egen kursmotor |
| AI coding dictionary (ordbok over KI-ord) | Regel 10 og `teach` | Ikke egen ordbok. Ord forklares første gang og går i ordlisten |
| Agent som gjenskaper innmeldte feil og siler bort støy | `triage` | Tatt med, uten tidsplan |
| Røykgrense for kontekst (ca. 150 000 tokens), start på nytt | Regel 16, `build`, `spec` | Tatt med som vane, ikke som tall |
| Middels innsats som standard, høy ved verifisering | Regel 16, `reviewer` | Tatt med |
| Én modell, ikke bytt for å løse problemer | `model-router`, `senior-engineer` | Tatt med |
| CI/CD-utrulling, «velg alltid determinisme» | Standardlisten rad 12, standard S15, `retro` | Tatt med |
| Kjedelig infrastruktur: Postgres, administrert drift | Standardlisten | Tatt med |
| Tillitsstige, «dimmer», programvarefabrikk | Ikke bygget | Senere. Først må løkka virke på ett prosjekt |
| Diktering, publikums-wiki, daglig standup med agenter, telefonvaner | Ikke tatt med | Personlige arbeidsvaner, ikke del av å bygge trygt |
| Evals for skills, Sandcastle (orkestrering) | Ikke tatt med | Hans egne prosjekter. Vår test er eierens bruk |

## Ferdig når

- [x] `npm test` består: 88 av 88 den 21.11.2026 (`# pass 88`, `# fail 0`), og `claude plugin validate .` sier «Validation passed». Kilde: lokal kjøring i skyøkt (Linux). **Ikke kjørt på Windows.**
- [x] Standardlisten og standardene er gått gjennom av en uavhengig agent som åpnet alle 58 lenkene: 1 var død og 4 flyttet (rettet), 5 påstander gikk lenger enn kilden (merket som Forges egen regel), 3 tekniske feil (linter uten typeinformasjon, hull i radnivå-sikkerhet, skjulte GitHub-kostnader) er rettet, og 5 rader er lagt til. **Ikke gjennomgått av en menneskelig senioringeniør.**
- [x] Koden er gått gjennom av en uavhengig agent: 4 feil som måtte rettes (linjeskift på Windows, filer som ikke er lagt til i git, start via lenket mappe, kutt av viktigste linje) og 8 som burde rettes (blant annet falske treff i rutingen) er rettet, med tester.
- [x] Eieren har installert på sin Windows-maskin (Claude Code desktop-app og T3 Code) og testet at det virker. Kilde: eierens egen melding 24.11.2026, og hans `npm test` på Windows 21.11.2026 (87 av 88; den ene feilen ble rettet i PR 8). **Agenten har ikke sett kjøringen selv.**
- [x] Forge er brukt på ekte endringer i to av eierens prosjekter, og eieren melder at det virker: ruting, subagenter, bygg, gjennomgang og fletting. Kilde: eierens meldinger 21.11 og 24.11.2026. I det ene bygges og testes arbeidet lokalt og sendes rett til `main`, så stegene pull request og fletting er sett i det andre prosjektet og i dette repoet.

Senere tester er skrevet i CHANGELOG: 103 av 103 den 22.11.2026 (Linux).

## Fortsatt åpent (per 24.11.2026)

- **Varselet om lang økt på skjermen.** Ingen har bekreftet at det vises i desktop-appen og i T3 Code.
- **Tilbakemeldingsloggen i bruk.** Fila `docs/engineering/feedback-log.md` finnes ennå ikke i noen av de to prosjektene på GitHub. Innmeldingen ligger i åpne pull requester der, og det ene prosjektet har ingen Forge-regler i `AGENTS.md`, så Codex får ikke regel 16 og 19 der.
- **Ingen sperre på `main`.** Eieren har ikke betalt GitHub-plan, og private repoer får ikke grenbeskyttelse uten. Det som faktisk stopper feil i dag er de lokale sjekkene før sending, hemmelighetsskanningen før commit og CI etterpå. CI sier fra etter at koden er på `main`, ikke før.
- **Menneskelig gjennomgang av standardlisten** (2 til 4 timer, betalt) er ikke gjort.

## Kjente svakheter

- Vakt-hooken og rutingen virker bare der pluginen er lastet (Claude Code lokalt), og bare i prosjekter som er meldt inn. I Codex og skyøkter er det CI som fanger det samme.
- Beskyttelse av `main` må eieren slå på i GitHub, og private repoer krever betalt plan. Uten den er «rødt kan ikke merges» en regel, ikke en sperre.
- Rutingen bruker ordlister. Den vil bomme på noen formuleringer og treffe feil på andre. Ordene justeres i `lib/workflow.json`.
- Skills er tekst som en modell tolker. Hvor godt de følges, vet vi først etter bruk.
- I Codex og i skyøkter lastes ikke pluginen. Der gjelder reglene i `AGENTS.md` og filene i repoet, ikke skills, subagenten `reviewer` eller hookene.
