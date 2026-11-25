# Engineering standards

The written rules a reviewer checks every change against. They come from official sources, not from an agent's taste. Each rule says how it is checked: **auto** (a tool fails the build) or **review** (the reviewer looks for it). A `review` rule that keeps coming back should become an `auto` rule (see "Rules this project has learned").

Started from the Forge base standards, version 1 (21 November 2026).

## 1. Every project

| # | Rule | Checked by | Source |
| --- | --- | --- | --- |
| S1 | No secret values in git, logs, error messages or test data | auto: secret scan | [OWASP Secrets Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html) |
| S2 | Settings come from environment variables; `.env.example` lists every name with a fake value | review | [Twelve-Factor: config](https://12factor.net/config) |
| S3 | Every input from outside (forms, API calls, files, webhooks, model output) is validated before use | review, tests | [OWASP Input Validation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html) |
| S4 | Database queries use parameters, never joined strings | review, linter where available | [OWASP SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html) |
| S5 | The server decides who the user is and what they may see. Never trust an id, role or price sent by the client | review, tests | [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) |
| S6 | Errors are handled or passed on with context. Never swallowed, never shown raw to a customer | review | [OWASP Error Handling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html) |
| S7 | Logs hold no secrets and no more personal data than needed | review | [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) |
| S8 | New behaviour comes with a test that checks it from the outside of the module. A test that only repeats the code does not count | review | [Software Engineering at Google, ch. 12](https://abseil.io/resources/swe-book/html/ch12.html) |
| S9 | A change does one thing and is small enough to review in one sitting | review | [Google: small CLs](https://google.github.io/eng-practices/review/developer/small-cls.html) |
| S10 | Names in code, database and messages use the words in `GLOSSARY.md` | review | Evans, *Domain-Driven Design* (ubiquitous language) |
| S11 | No copied blocks of logic. Shared behaviour lives in one module with a small, clear entrance | review, health check | Ousterhout, *A Philosophy of Software Design* (deep modules) |
| S12 | No dead code, no commented-out code, no `TODO` without an issue number | review | Forge rule, for code health ([Google code review: what to look for](https://google.github.io/eng-practices/review/reviewer/looking-for.html)) |
| S13 | A new dependency needs the owner's yes, an active maintainer and a licence that allows commercial use | review, dependency review | [OpenSSF Scorecard](https://securityscorecards.dev/) |
| S14 | Dependencies are installed from the lockfile, and the lockfile is in git | auto: CI install step | [npm ci](https://docs.npmjs.com/cli/commands/npm-ci) |
| S15 | Deploys happen in CI only. Nothing is changed by hand in production | review | [DORA: continuous delivery](https://dora.dev/capabilities/continuous-delivery/) |
| S16 | Anything the public uses meets WCAG 2.2 level AA: keyboard, contrast, labels | review, browser test | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| S17 | Text the user sees lives in language files, not in components, when the product has more than one language. Sentences are never built from fragments | review | Forge rule ([W3C: internationalisation quick tips](https://www.w3.org/International/quicktips/)) |
| S18 | Nobody switches a check off to get green: no skipped or `only` tests, no `eslint-disable`, no lowered thresholds, no raised lint or size ceilings, no `--no-verify`. A real exception has a comment that says why and an issue number | auto: guard hook and linter; review | Forge rule ([DORA: test automation](https://dora.dev/capabilities/test-automation/)) |
| S19 | The whole check run (types, linter, tests) stays fast: `npm run check` before a push in about 20 seconds, under about five minutes in CI, and the tests for one module in seconds | review, CI time limit | [DORA: continuous integration](https://dora.dev/capabilities/continuous-integration/) |
| S20 | Anything that costs money or can be abused has a limit: login attempts, SMS, email, model calls | review, tests | [OWASP API Security: unrestricted resource consumption](https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/) |
| S21 | Performance is measured, not guessed: no query inside a loop over rows, lists are paged, and a slow path gets a measurement before and after | review | Forge rule |
| S22 | UI uses only the colours, type, spacing and components in `DESIGN.md`. Every UI change is looked at in a real browser at phone and desktop width, in each state, before review, and the screenshots are in the pull request | review, browser test | Forge rule, agent rule 20 ([WCAG 2.2: reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)) |

## 2. TypeScript and JavaScript

| # | Rule | Checked by | Source |
| --- | --- | --- | --- |
| T1 | `"strict": true` in `tsconfig.json` | auto: type check | [TSConfig `strict`](https://www.typescriptlang.org/tsconfig/#strict) |
| T2 | No `any`, no `@ts-ignore`, no `@ts-nocheck`. Use `unknown` and narrow it | auto: linter, as errors | [typescript-eslint `no-explicit-any`](https://typescript-eslint.io/rules/no-explicit-any/), [`ban-ts-comment`](https://typescript-eslint.io/rules/ban-ts-comment/) |
| T3 | Promises are awaited or handled | auto: linter with type information (`recommendedTypeChecked`) | [typescript-eslint `no-floating-promises`](https://typescript-eslint.io/rules/no-floating-promises/) |
| T4 | User-controlled text is never put into HTML unescaped (`dangerouslySetInnerHTML`, `innerHTML`) | review, linter | [OWASP Cross Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) |

## 3. Python

| # | Rule | Checked by | Source |
| --- | --- | --- | --- |
| P1 | Type hints on public functions, checked in CI | auto: type checker | [Python typing documentation](https://typing.python.org/) |
| P2 | Follow PEP 8, enforced by a formatter and linter | auto: linter | [PEP 8](https://peps.python.org/pep-0008/) |
| P3 | Dependencies pinned in a lock or requirements file | auto: CI install step | [Python Packaging User Guide](https://packaging.python.org/) |

## 4. SQL and PostgreSQL

| # | Rule | Checked by | Source |
| --- | --- | --- | --- |
| D1 | Every new table that holds customer data gets row-level security in the same migration, with `FORCE ROW LEVEL SECURITY`, and a test that one customer cannot read another's rows | review, test | [PostgreSQL row security policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) |
| D2 | A migration that deletes or rewrites data is a one-way door: owner's yes, a backup, and a tested way back | review | Agent rule 9 |
| D3 | The application connects with a role that has only the rights it needs: it does not own the tables and has no `BYPASSRLS` | review | [OWASP Database Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Database_Security_Cheat_Sheet.html) |

## 5. Other languages

For a language not listed here, use the language's own official style guide and its most widely used linter with the recommended rule set, and write the choice in a decision record.

## 6. Rules this project has learned

Added by the retro (`/forge:retro`). One line each: the rule, the date, what went wrong, and how it is checked. Prefer `auto`.

| # | Rule | Added | Because | Checked by |
| --- | --- | --- | --- | --- |
