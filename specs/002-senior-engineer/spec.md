# forge · spec 002: agenten som senioringeniør

**Status:** bygget, til testing hos eieren. **Dato:** 21. november 2026. **Bestilt av:** eieren («gjør det ferdig, hooks, skills og alt, og sørg for at dette er det ene verktøyet jeg trenger, på senior- og enterprise-nivå, fra A til Å»). Plan godkjent av eieren samme dag («Forge: the agent as your senior engineer»).

## Mål

Eieren er ikke utvikler og kan ikke lese kode. Forge skal derfor la agenten spille rollen som senioringeniør:

1. Agenten tar de tekniske valgene etter en fast stige (det prosjektet alt har valgt, leverandørens offisielle standard, Forges standardliste, det mye brukte med lang støtte, nytt bare med forretningsgrunn), og skriver beslutningsnotat.
2. Eieren får bare forretningsspørsmål.
3. Agenten stopper og ber om betalt ekspert der en feil er dyr eller ikke kan angres.
4. Tillit kommer fra automatiske sjekker, uavhengig gjennomgang og bevis i pull requesten, ikke fra at eieren leser kode.
5. Lærdom blir til skrevne standarder og helst automatiske sjekker.

## Ikke-mål

- Ingen vakter som blokkerer (spec 000 fase 4). Hookene gir råd; de stopper ingenting.
- Ingen planlagt, automatisk opprydding eller «programvarefabrikk». Det venter til tilliten er opparbeidet (planens fase 5).
- Ingen parallelle agenter i egne arbeidstrær som standard. Én oppgave om gangen.
- Ingen påstand om sertifisering. En agent som spiller senioringeniør, er ikke en.

## Leveranse

| Del | Hvor |
| --- | --- |
| Agentregler 12 til 19 (1 til 11 kom i spec 001) | `plugins/forge/baseline/agent-rules.md` |
| Standardliste for teknologi, 26 rader med offisiell kilde | `plugins/forge/skills/senior-engineer/reference/standard-list.md` |
| Skrevne standarder med kilde per regel (mal som kopieres inn i prosjektet) | `plugins/forge/templates/standards.md` |
| Skills for hele løkka: `start`, `onboard`, `grill`, `spec`, `build`, `review`, `pr`, `merge`, `retro`, `health`, `teach`, `triage`, pluss `senior-engineer`, `harden`, `enroll` | `plugins/forge/skills/` |
| Uavhengig gjennomgang: agenten `reviewer` (Opus, høy innsats, bare lesing) og sikkerhetssjekkliste | `plugins/forge/agents/reviewer.md`, `skills/review/checklists/security.md` |
| Maler: pull request (bevis og merge-risiko), ordliste, beslutningsnotater | `plugins/forge/templates/`, `skills/senior-engineer/templates/` |
| `health.mjs`: målbare fakta om et repo, endrer ingenting | `plugins/forge/scripts/health.mjs`, `lib/facts.mjs` |
| `onboard.mjs`: `check` og `apply`; lager bare filer som mangler | `plugins/forge/scripts/onboard.mjs` |
| Ruting: meldingen kobles til riktig steg i løkka | `scripts/prompt-router.mjs`, `lib/workflow.json` |
| Oppstart: sier hva grunnmuren mangler og minner om løkka | `scripts/session-start.mjs` |
| `harden check` sier fra når reglene i et repo er en eldre versjon | `scripts/harden.mjs` |
| `commands/` er gjort om til skills | Dokumentasjonen garanterer `${CLAUDE_PLUGIN_ROOT}` i skills, ikke i kommandofiler |

## Tekniske valg (tatt av agenten, etter stigen)

| Valg | Hvorfor | Dør |
| --- | --- | --- |
| Skills i stedet for kommandoer | Claude Code-dokumentasjonen kaller kommandoer det eldre formatet og erstatter `${CLAUDE_PLUGIN_ROOT}` bare i skills (sjekket 21.11.2026) | Toveis |
| Prosjektfilene (ordliste, beslutninger, standarder, PR-mal) skrives inn i repoet | Skyøkter og Codex laster ikke pluginer. Det som ligger i repoet, gjelder for alle agenter | Toveis |
| Reglene korte i `AGENTS.md`, detaljene i skills | Anthropic råder til korte regelfiler; lange regler fyller konteksten | Toveis |
| Gjennomgang i egen subagent, modell Opus, innsats høy | Fersk kontekst gir bedre gjennomgang; høy innsats hører hjemme i verifisering | Toveis |
| Ingen nye hook-typer; bare `SessionStart` og `UserPromptSubmit` med `additionalContext` | Dokumentert, feiler åpent, kan ikke låse eieren ute | Toveis |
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
| Automatiske sjekker: strenge typer, tester, linter | Standardlisten rad 15 til 18, standarder T1 til T3, `health.mjs` måler dem | Tatt med |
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

- [x] `npm test` består: 77 av 77 den 21.11.2026 (`# pass 77`, `# fail 0`), og `claude plugin validate .` sier «Validation passed». Kilde: lokal kjøring i skyøkt (Linux). **Ikke kjørt på Windows.**
- [x] Standardlisten og standardene er gått gjennom av en uavhengig agent som åpnet lenkene. **Ikke gjennomgått av en menneskelig senioringeniør.**
- [x] Koden er gått gjennom av en uavhengig agent.
- [ ] Eieren har installert på sin Windows-maskin (Claude Code desktop-app og T3 Code) og kjørt ti-minutters-testen i README. **Ikke gjort; eieren tester selv.**
- [ ] Én ekte endring i ett prosjekt har gått gjennom hele løkka, og eieren forsto hver melding.

## Kjente svakheter

- Rutingen bruker ordlister. Den vil bomme på noen formuleringer og treffe feil på andre. Ordene justeres i `lib/workflow.json`.
- Skills er tekst som en modell tolker. Hvor godt de følges, vet vi først etter bruk.
- I Codex og i skyøkter lastes ikke pluginen. Der gjelder reglene i `AGENTS.md` og filene i repoet, ikke skills, subagenten `reviewer` eller hookene.
