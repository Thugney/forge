# forge · spec 005: kontroller som holder, ikke bare instrukser (funn fra ekstern gjennomgang)

**Status:** ferdig, flettet til main. Før det: godkjent av eieren i samtale 25. november 2026 («Ja, bygg alle fem», også Oxlint i Forge); endelig godkjenning i pull requesten. **Dato:** 25. november 2026. **Kilde:** en ekstern AI-gjennomgang av Forge 3.0.0-preview.7 (karakter 7,9 av 10). Den kalte takene for lint og filstørrelse det sterkeste i Forge, og sa at Forge er bedre til å instruere agenter enn til å garantere teknisk hva de gjør. Funnene under er kontrollert mot koden på `origin/main` (f4de102) og holder.

**For eieren:** Fem hull blir tettet. En pull request skal ikke kunne svekke kontrollene som sjekker den selv; gjennomgåeren skal ikke kunne endre filer; `harden` skal si ærlig når den bare delvis fikk satt opp sikkerheten; hemmelighetsskanneren skal ikke slippe gjennom ekte nøkler fordi de inneholder ordet «test»; og Forge skal kjøre sine egne kontroller. Det koster ingenting i måneden. Ett nytt utviklingsverktøy (Oxlint) kommer inn i Forge selv og trenger ditt ja (agentregel 5). Alt kan tas bort igjen.

## Det vi ikke kan love

Du jobber alene, og agentene pusher under din GitHub-konto. GitHub lar deg ikke godkjenne din egen pull request, og en agent med din konto kan i prinsippet gjøre alt du kan. Ingen kontroll i CI kan derfor *stoppe* en agent som vil svekke kontrollene. Målet her er at det **aldri kan skje stille i samme pull request**: endringen får ikke virkning før den er flettet, den blir merket synlig, og skill `merge` krever ditt uttrykkelige ja.

Gjennomgåeren sa det samme rett ut: Forge skal ikke være den eneste sikkerhetskontrollen. Det er vi enige i, også etter denne specen. Forge er et rekkverk for agentene. De andre lagene står fortsatt: hemmelighetsskanning i CI (gitleaks), GitHubs egne innstillinger, at du ser over og sier ja før en merge, og en betalt ekspert før ekte kundedata eller penger (agentregel 15). README og skill `harden` skal si dette i klarspråk.

## Billetter

Alt i én gren og én pull request, én commit per billett. Hver billett er liten nok for én økt; blir økten lang, skrives `HANDOFF.md` og neste billett tas i en ny økt.

### T1. CI kjører kontrollskriptene fra base-grenen (P1)

**Hull:** `templates/checks/ci-node.yml` kjører `npm run lint` og `npm run check:size` fra pull requestens egen kopi. En PR kan dermed endre `lint-ratchet.mjs`, `size-ratchet.mjs`, `ratchet-common.mjs` eller skriptene i `package.json` og bli grønn. Tallene i takene er allerede vernet (taket på main vinner), skriptene er ikke.

**Løsning:**
1. Nytt steg i malen før linteren, bare på `pull_request`: for hvert av de tre skriptene i `scripts/`, hent kopien fra `origin/<base>` med `git show "origin/$BASE_REF:./scripts/<fil>"` og skriv den over PR-ens kopi. Finnes skriptet ikke på base (første gang kontrollene innføres), brukes PR-ens kopi, og T1.3 merker det.
2. CI kaller skriptene direkte (`node scripts/lint-ratchet.mjs`, `node scripts/size-ratchet.mjs`), ikke via `npm run`, så en endret `package.json` ikke kan bytte dem ut.
3. Ny mal `checks-changed.yml` som lister filene PR-en endrer i vernede stier: de tre skriptene, `scripts/hooks/`, `install-hooks.mjs`, `.github/workflows/`, linter-oppsettet (`.oxlintrc.json`, `oxlint.config.*`, `eslint.config.*`, `.eslintrc*`), `tsconfig*.json`, `checks/`, `package.json` og `package-lock.json`. Funn gir en advarsel (`::warning::`) og en liste i jobbsammendraget. Jobben blir **ikke rød**: en rød sjekk ved hver lovlig endring lærer eieren å overse rødt.
   *Endret under byggingen:* ved `pull_request` kjører GitHub arbeidsflyt-filen slik den står i PR-en, så en jobb i samme fil kunne vært fjernet av PR-en selv. Merket ligger derfor i en egen fil som kjører på `pull_request_target`: GitHub bruker base-grenens kopi, så PR-en kan ikke slå av merket eller korte ned listen. Den sjekker ikke ut og kjører ingen kode fra PR-en, og spør bare GitHub-API-et om navnene på de endrede filene (med et lesetoken). Filnavnene vaskes før de skrives ut. ([GitHub: pull_request_target](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request_target))
4. Skill `pr` krever en del «Endrer kontrollene» når jobben har funn, og skill `merge` stopper og ber om eierens uttrykkelige ja for slike PR-er (med en sjekk av `gh pr diff --name-only` mot samme liste). Guard-hooken sier allerede fra ved redigering av skriptene.
5. Tester i `tests/checks-templates.test.mjs`: malen henter fra base, kaller skriptene direkte, og har `checks-changed` med hele listen.

**Ikke dekket, og sagt i malen:** typesjekk og tester kjører fortsatt fra PR-en (tester skal kunne endres), og en endring i linter-oppsettet virker i samme PR. Begge merkes av T1.3.

### T2. Gjennomgåeren kan bare lese (P1)

**Hull:** `agents/reviewer.md` har `tools: Read, Grep, Glob, Bash`. Bash kan skrive filer, committe og pushe.

**Hva Claude Codes dokumentasjon tillater** ([sub-agents](https://code.claude.com/docs/en/sub-agents.md), [hooks](https://code.claude.com/docs/en/hooks.md)): `tools` tar bare hele verktøy, ikke mønstre som `Bash(git diff *)`. Hooks i en subagents frontmatter blir ignorert for subagenter fra en plugin. Men en hook i pluginens `hooks.json` får feltet `agent_type` (for oss `forge:reviewer`) når den kjører inne i en subagent.

**Løsning:**
1. Ny `PreToolUse`-hook `reviewer-guard.mjs` på `Bash`. Når `agent_type` er `forge:reviewer` (eller `reviewer`), slipper den bare gjennom en kort liste: `git diff|log|show|status|blame|ls-files|rev-parse|merge-base|grep`, `npm test`, `npm run check|typecheck|lint|check:size|test*`, `node --test`, `ls`, `cat`, `head`, `wc`. Ingen `;`, `&&`, `|` til annet enn lesende kommandoer, `>`, `$(…)` eller backticks. Alt annet blokkeres (exit 2) med en forklaring. For alle andre agenter gjør hooken ingenting.
   *Endret etter to gjennomganger:* en sperreliste over farlige valg ble gått rundt to ganger (sammenklistrede og forkortede valg, `\`, klammer `{}` og `$'…'` som skallet utvider). Vakten er derfor en tillatelsesliste helt ned: kommandolinjen deles opp slik skallet gjør, og alle tegn skallet kan utvide (`$ \` \ { } ( ) ; < > ! * ? [ ] #` og `~` først i et ord) avvises utenfor enkle anførselstegn. Hver kommando har sin egen liste over lovlige valg. `git grep` er tatt ut (gjennomgåeren har Grep-verktøyet); `grep`, `tail` er lagt til med bare korte valg. Ingenting etter npm-skriptets navn, og ikke skript med `update`, `write`, `fix` eller `snap` i navnet. Bare testfiler etter `node --test`. Vakten gjelder bare `forge:reviewer`: en agent som bare heter `reviewer`, er prosjektets egen og skal ikke stoppes. Avslaget gis som `permissionDecision: deny`.
2. `reviewer.md` sier at Bash er begrenset av hooken og hvorfor.
3. Skill `review`: kjør `git status --porcelain` (og `git rev-parse HEAD`) før og etter gjennomgangen, og rapporter enhver forskjell til eieren som et funn.
4. Tester i `tests/hooks.test.mjs`: lov og forbudt for gjennomgåeren, og at andre agenter ikke påvirkes.

**Grense:** hvis Claude Code en dag slutter å sende `agent_type`, slipper hooken alt gjennom; da fanger T2.3 endringen etterpå. Testene låser formatet vi bygger på. Dette kan ingen hook stenge, og det står i vaktens hode: `git status` og `git diff` oppdaterer `.git/index`; i en delvis klone kan git laste ned objekter; git-innstillinger brukeren allerede har (textconv, ekstern diff, LFS, fsmonitor) kan starte programmer; npm skriver sin egen logg; og `npm test` og `node --test` kjører prosjektets egen testkode, som er gjennomgåerens jobb.
*Etter tredje gjennomgang:* `node --test` godtar bare filer som selv heter `*.test.*` eller `*.spec.*`; stier utenfor prosjektet (`/`, `C:`, `..`), `node_modules` og hemmelige filer (`.env`, nøkler, `settings.local.json`; ikke `.env.example`) avvises for alle kommandoer; formatkodene `%G…` og `%(describe)`, som starter gpg eller git describe, avvises.

### T3. `harden apply` sier ærlig hvordan det gikk (P1)

**Hull:** `mergeSettings()` beholder brukerens innstillinger som strider mot grunnmuren (det er riktig og beholdes), men `harden apply` melder likevel suksess. I repo-delen blir konfliktene i `.claude/settings.json` ikke vist i det hele tatt.

**Løsning:**
1. Sluttstatus på siste linje: `HARDENED` (grunnmuren er på plass og kontrollert etterpå), `PARTIAL` (noe står igjen; hver konflikt eller hver ting som mangler listes), `FAILED` (kunne ikke skrive eller kontrollere, for eksempel ugyldig JSON).
2. Exit-koder: 0 HARDENED, 3 PARTIAL, 1 FAILED. `check` får samme status uten å endre noe.
3. Etter `apply` leses filene på nytt og sjekkes mot grunnmuren (ikke bare «vi skrev»).
4. Statuslogikken legges i en ny fil `scripts/lib/harden-state.mjs`, så `harden.mjs` (566 linjer) ikke vokser over taket fra T5. *Under byggingen:* `mergeSettings` og `readJsonFile` er flyttet dit også; `harden.mjs` er nå 550 linjer.
6. *Etter gjennomgangen:* `apply` som ikke sjekket noe (ikke et git-repo, uten `--user`) gir FAILED, og en privat SSH-nøkkel uten passord gir PARTIAL. `--no-ci` er eierens eget valg og gir ikke PARTIAL.
5. Skill `harden` forklarer de tre statusene i klarspråk. Tester i `tests/harden.test.mjs` for alle tre.

### T4. Hemmelighetsskanneren godtar ikke ekte nøkler som inneholder «test» (P2)

**Hull:** `PLACEHOLDER` i `scripts/secret-scan.mjs` (linje 48) godtar enhver verdi som inneholder `test`, `fake`, `example`, `sample` og lignende hvor som helst, for eksempel `sk_live_…latest…` eller et passord med «contest» i.

**Løsning:**
1. Plassholder bare når **hele verdien** er en plassholder, eller har et tydelig merke: miljøvariabel (`${…}`, `$(…)`, `$NAVN`, `process.env`, `os.environ`, `getenv`), `<…>`, `%…%`, bare `x`/`*`/`.`, eller verdien består av plassholderord og skilletegn (`your-api-key-here`, `changeme`, `test-token`, `example_secret`, `dummy`, `redacted`). *Etter gjennomgangen:* minst ett av ordene må være et rent plassholderord (your, example, sample, placeholder, changeme, replace, insert, dummy, fake, test, mock, redacted, here, todo, tbd, demo, xxx), så `Password2024!` og `production2024` fortsatt stoppes.
2. Tester for ekte-lignende nøkler med ordene inni (`aB3…test…9Zq`, `contest2026!Pw`, `sampleRate…`), og for at dagens plassholdere fortsatt godtas.

### T5. Forge kjører sine egne kontroller (P3)

**Hull:** Forges `package.json` har bare `test`.

**Løsning:**
1. Oxlint (vanlig JavaScript-modus; Forge har ingen TypeScript) som `devDependency` med låst versjon og `package-lock.json`, `.oxlintrc.json` fra malen, `scripts/` med de tre takskriptene kopiert fra malen.
2. Tak for dagens funn (`checks/lint-baseline.json`) og filstørrelse (`checks/size-baseline.json`, `harden.mjs` på 566 linjer står der og kan bare krympe).
3. `npm run check` (lint + størrelse) og `npm test`. Forges CI kjører `npm ci`, `node scripts/…` fra base slik som i T1, og testene.
4. En test som sjekker at Forges kopi av takskriptene er lik malen.

**Rekkefølge:** T3 før T5, så taket måles etter at `harden.mjs` er ferdig endret.

## Notert, ikke bygget nå

- **Styringsdata er mest Markdown.** Oppgaver, beslutninger og bevis står som tekst agenten skriver; ingenting maskinlest kontrollerer dem. En senere spec kan gi dem en fast form (JSON-skjema eller frontmatter) som en test leser.
- **Kontrollene er sterkest for TypeScript.** Guard-hooken og `checks` dekker TypeScript best; Python, PHP og Go har få regler. Bør utvides når et ekte prosjekt i et slikt språk kommer.
- **Modellnavn er hardkodet** i agentene og `model-router`. Bytter Anthropic navn, må filene endres for hånd. Kan samles ett sted senere.

## Ikke-mål

- Ingen endring i Eriteach Vert eller andre prosjekter. Prosjektene får T1 neste gang `checks` kjøres der.
- Ingen ny avhengighet i hook-skriptene eller malene (bare Node-innebygd). Oxlint er bare et utviklingsverktøy i Forge selv.
- Ingen utgivelse: versjonsnummer og release tas etter eierens ja.

## Bevis

- `npm test` i Forge: 137 tester, 136 bestått. Den ene som feiler er tidsmålingen «p95 under 300 ms», som også feiler på uendret main når maskinen er travel (målt to ganger av gjennomgåeren, og av byggeren). Kjørt alene består den (reviewer-guard p95 245 ms).
- `npm run check`: `Lint ok (oxlint): 1 old finding(s), ceiling 1.` og `File size ok: 2 old big file(s), none has grown.` `claude plugin validate .`: bestått.
- Uavhengig gjennomgang med en fersk `forge:reviewer`: «rett først», med tre må-rettes (omveier rundt vakten, HARDENED når ingenting ble sjekket, svake passord sluppet gjennom) og seks bør-rettes (navnet `reviewer`, omdøpte filer i `checks-changed`, rekkefølgen i CI-malen, nye funn i lint-taket, lesing etter `apply` for alle filer, for lang liste). Rettet, med tester.
- Andre ferske gjennomgang av rettingene: harden, hemmelighetsskanneren, CI-malene og takene bekreftet rettet, men fire kommandoer kom fortsatt forbi vakten og kjørte et program eller skrev en fil i et kasterepo. Vakten er skrevet om til en tillatelsesliste (se T2.1), og alle fire står nå som tester som må avvises, sammen med klammer, `$'…'` og `\`. Også rettet: en test som ikke kunne feile, og at Oxlint tillater kommentarer i oppsettet. Valgt å beholde: «test» og «demo» er plassholderord, så `Test1234!` og `Demo2024!` regnes som plassholdere, som T4 sier; og `npm run test:*` kjører prosjektets egne testskript (det er gjennomgåerens jobb), mens `git status` før og etter fanger endrede filer.
- Tredje ferske gjennomgang, bare av vakten: oppdelingen av kommandolinjen holdt mot alt som ble prøvd. Den fant at `node --test tests/../scripts/x.mjs` kjørte et vanlig skript (bevist i et kasterepo), og at `%G?` i `--format` starter gpg. Begge er rettet, og sammen med sperringen av hemmelige filer og stier utenfor står de som tester. Etter dette: `npm test` 137 av 137 bestått, `npm run check` grønn, `claude plugin validate .` bestått.
- Små funn som ikke er rettet: `checks-changed` gir støy i Forge selv fordi `checks/` også treffer malmappene, og Forges egne vakter (`hooks.json`, `*-guard.mjs`) står ikke på listen; vakten slipper gjennom når plugin-navnet ikke kan leses.
- Ikke testet: malen i en ekte GitHub Actions-kjøring (Actions stopper på betaling, 24.11), og `agent_type` i en ekte subagent-kjøring (testene bruker innsendt JSON).

**Dør:** toveis. **Tillit:** høy for T3–T5, middels for T1 og T2 (bygger på GitHub- og Claude Code-oppførsel vi bare kan teste lokalt).
