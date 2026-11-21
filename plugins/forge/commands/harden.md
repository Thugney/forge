---
description: Sjekk at agentene kjører trygt her (innstillinger, hemmeligheter, regler) og rett det som mangler
---

Kjør `node "${CLAUDE_PLUGIN_ROOT}/scripts/harden.mjs" check` i prosjektroten. Kommandoen endrer ingenting.

Forklar resultatet på enkelt språk, på språket eieren skriver på:

- `[risk]` først, med hva eieren bør gjøre. Står det at en fil med hemmeligheter er sporet i git, si at hemmeligheten må byttes, ikke bare filen fjernes.
- Så `[fix]`: hva som mangler og hva `apply` vil endre.
- `[ok]` og `[info]` kort.

Kjør aldri `apply` uten at eieren har sagt ja i denne økten. Spør om brukerinnstillingene også skal endres (`--user`) og om den strenge profilen er ønsket (`--strict`), og forklar avveiningene fra `${CLAUDE_PLUGIN_ROOT}/baseline/README.md` (blant annet at streng profil kan slå av Remote Control og automatiske oppdateringer). Med ja: kjør `node "${CLAUDE_PLUGIN_ROOT}/scripts/harden.mjs" apply [--user] [--strict]`, vis resultatet, og minn om at ingenting er committet.
