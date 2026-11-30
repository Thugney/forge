# forge · spec 001: trygg standard for agentene

**Status:** ferdig, flettet til main. Før det: til godkjenning i pull requesten. **Dato:** 21. november 2026. **Bestilt av:** eieren («hjelp meg å være trygg, slå av det jeg ikke har sagt ja til, og la agentene jobbe likt og trygt hver gang»).

## Mål

1. Hver økt med Claude Code (og Codex via `AGENTS.md`) starter med samme sikre oppsett, uten at eieren må huske noe.
2. Det eieren ikke har sagt ja til, er av: feilrapporter, `/feedback`-opplasting, spørreundersøkelser, forbikoblingsmodus, MCP-servere som et repo slår på selv.
3. Hemmeligheter stoppes i fire lag: agenten får ikke lese dem, reglene sier aldri vis dem, pre-commit stopper dem, CI skanner igjen.
4. Ett skript som sjekker og retter maskinen og hvert repo (vert, CRM, FlowClaw og resten), og som går gjennom `authorized_keys`.

## Ikke-mål

- Ingen nye hooks i `hooks.json`. Vaktene i spec 000 (fase 4) kommer fortsatt der. Dette er innstillinger, regler og et skript eieren kjører selv.
- Ingen automatisk commit, sletting eller fjerning fra git. Skriptet skriver filer; eieren ser over og committer.
- Ingen påstand om at oppsettet er vanntett. Avslagsregler i Claude Code dekker filverktøyene og vanlige kommandoer, ikke alle skript, og sandkassen finnes ikke på vanlig Windows.

## Avklart mot dokumentasjonen (21.11.2026)

| Punkt | Funn |
| --- | --- |
| `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` | Slår av oppdatering, telemetri, feilrapporter, `/feedback`, utgivelsesnotater, funksjonsflagg og spørreundersøkelser. Funksjonsflagg av kan gjøre Remote Control utilgjengelig, og artefakter slås av. Derfor bare i streng profil |
| `DISABLE_TELEMETRY` | Slår også av funksjonsflagg. Ikke i standardprofilen. Bruksmålinger inneholder ifølge dokumentasjonen aldri kode, meldinger eller filstier |
| `DISABLE_ERROR_REPORTING`, `DISABLE_FEEDBACK_COMMAND`, `CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY` | Uten bivirkninger nevnt. I standardprofilen |
| Telemetrivariabler | Noen leses bare fra bruker- eller administrerte innstillinger, ikke fra prosjektet. Derfor ligger de i `~/.claude/settings.json` |
| Avslagsregler | `Read(...)` med gitignore-mønster; `~/` er hjemmemappen; et nakent navn som `.env` treffer på alle nivåer. Avslag på lesing stopper også redigering. Dekker ikke skript som åpner filen selv |
| `disableBypassPermissionsMode: "disable"` | Finnes. Stenger forbikoblingsmodus |
| `enableAllProjectMcpServers` | Finnes. Satt til `false` |
| `.claude/settings.local.json` | Claude Code legger den i global git-ignorering når den selv lager filen, ikke når den lages for hånd. Derfor også i `.gitignore` |
| Sandkasse | macOS, Linux og WSL2. Ikke vanlig Windows. Ikke med i malene; nevnt i veiledningen |
| WebFetch-sjekken | Sender bare vertsnavnet. Står på |

## Leveranse

- `plugins/forge/baseline/`: brukerinnstillinger (standard og streng), prosjektinnstillinger, `agent-rules.md`, `gitignore.txt`, pre-commit-hook, CI-arbeidsflyt med gitleaks (festet til full SHA) og veiledning på engelsk.
- `plugins/forge/scripts/harden.mjs`: `check` (endrer ingenting), `apply` (`--user`, `--strict`, `--no-ci`), `keys`.
- `plugins/forge/scripts/secret-scan.mjs`: selvstendig skanner som kopieres til `.git/hooks`. Viser aldri verdien.
- `/forge:harden`: kjører `check`, forklarer, og kjører `apply` bare etter ja fra eieren.

## Ferdig når

- `npm test` består, med tester for: sammenslåing uten å overskrive eierens verdier, ingen endring ved `check`, `apply` to ganger gir ingen endring, pre-commit stopper en falsk hemmelighet uten å vise den, fremmed pre-commit røres ikke, ødelagt JSON røres ikke, `authorized_keys`-fingeravtrykk stemmer.
- Eieren har kjørt `check` på sin egen Windows-maskin og ett repo, og forstått hver linje. **Ikke gjort ennå; eieren tester selv.**
