---
description: Helsesjekk av kodebasen: de tre viktigste forbedringene, forklart enkelt. Endrer ingenting
---

Gjør en helsesjekk av repoet du står i. Bare les; endre ingen filer.

1. Les `GLOSSARY.md` hvis den finnes, og README, AGENTS.md eller CLAUDE.md.
2. Se etter, med vekt på filer som er endret den siste måneden (`git log --since="1 month ago" --name-only`):
   - kode som er kopiert flere steder
   - kode som ikke brukes
   - viktige deler uten tester, eller tester som bare gjentar koden
   - navn som ikke stemmer med ordlisten, eller samme ting kalt ulike navn
   - steder som rører betaling, innlogging eller personopplysninger uten tester (en «enveisdør»)
3. Kjør testene og typesjekken hvis repoet har dem, og si hva som feilet.

Svar på eierens språk, i klarspråk, med høyst tre funn. For hvert funn: hva problemet er, hvorfor det betyr noe for produktet, og hvilken rettelse du foreslår (liten, middels eller stor). Forklar fagord første gang. Foreslå til slutt nye ord til `GLOSSARY.md`. Rett ingenting før eieren har sagt ja.
