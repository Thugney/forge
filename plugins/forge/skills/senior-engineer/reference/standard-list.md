# Forge standard list

Default technology for **new** projects. This is rung 3 of the decision ladder: use it only when the project has not already decided (rung 1) and the vendor's official default does not settle it (rung 2). Existing projects keep what they have.

- **Version:** 1 (21 November 2026).
- **Review status:** written by an agent and checked against the linked sources by a second, independent agent on 21 November 2026. **Not yet reviewed by a human senior engineer.** A one-time paid review of 2 to 4 hours is recommended before the list is relied on for a product that takes money or sensitive data.
- **How to use a row:** copy the choice into a decision record (`docs/decisions/`), with ladder rung 3 and the source link. Check the source for the current version before you install anything; this list names no version numbers on purpose.
- **How to change a row:** a new decision record in the Forge repo that names the business reason. Never by taste.

## The principles behind every row

1. **Boring over new.** Tools with known problems and long support. New technology costs an "innovation token" and needs a business reason ([Choose Boring Technology](https://mcfunley.com/choose-boring-technology)).
2. **Managed over self-run.** The owner has no operations team. A provider patches, backs up and monitors.
3. **EU or EEA region whenever data about people is stored**, with a signed data processing agreement ([GDPR, Regulation (EU) 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj), articles 28 and 44 to 49).
4. **Automatic checks over judgement.** If a rule can be a type, a test or a linter, it is one.
5. **Reversible over irreversible.** Prefer open standards (SQL, OpenID Connect, OpenAPI) so a provider can be replaced.

## The list

| # | Area | Default | Why this one | Official source | Door |
| --- | --- | --- | --- | --- | --- |
| 1 | Language | TypeScript with `"strict": true` | One language for web, server and tests; strict types are the cheapest automatic check an agent can run | [TSConfig `strict`](https://www.typescriptlang.org/tsconfig/#strict) | Two-way early, one-way late |
| 2 | Second language | Python, a version that still gets security fixes, with type hints, only when the main work is data or machine learning | Widest library support for that work | [Status of Python versions](https://devguide.python.org/versions/) | Two-way |
| 3 | Runtime | Node.js, an Active LTS or Maintenance LTS release | Node's own guidance for production | [Node.js releases](https://nodejs.org/en/about/previous-releases) | Two-way |
| 4 | Web app framework | Next.js (App Router) on React | React's own documentation recommends starting with a framework and lists Next.js first | [Creating a React app](https://react.dev/learn/creating-a-react-app), [Next.js docs](https://nextjs.org/docs) | One-way late |
| 5 | Database | PostgreSQL, as a managed service, in an EU region, on a supported major version | Open source, standard SQL, every host offers it, no lock-in | [PostgreSQL versioning policy](https://www.postgresql.org/support/versioning/) | One-way late |
| 6 | Keeping customers apart | One database, a tenant id on every row, enforced in the database with row-level security | The database refuses cross-customer reads even when application code has a bug | [PostgreSQL row security policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) | One-way |
| 7 | Database changes | Numbered migration files in git, applied by CI, never by hand in production | Repeatable and reviewable | [The Twelve-Factor App: admin processes](https://12factor.net/admin-processes) | Two-way |
| 8 | Queries | Parameterised queries or a query builder. Never build SQL by joining strings | Stops SQL injection | [OWASP SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html) | Two-way |
| 9 | Login | An established identity provider that speaks OpenID Connect (the database platform's own auth, Keycloak, Microsoft Entra ID or similar). **Never hand-made login or password storage.** Multi-factor on for staff | Login is where most break-ins start; providers are tested by thousands of customers | [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [OpenID Connect](https://openid.net/developers/how-connect-works/) | One-way late |
| 10 | Payments | The payment provider's **hosted** page or SDK (for example Stripe Checkout, Vipps MobilePay). Card numbers never touch our servers. Always rule 15: expert review | Keeps the project in the smallest PCI DSS scope | [PCI Security Standards document library](https://www.pcisecuritystandards.org/document_library/), [Stripe integration security guide](https://docs.stripe.com/security/guide), [Vipps MobilePay developer docs](https://developer.vippsmobilepay.com/) | One-way |
| 11 | Hosting | A managed platform that builds and deploys from git, with the region set to the EU. No servers to patch by hand | No operations team | [The Twelve-Factor App](https://12factor.net/) | Two-way |
| 12 | Deploys | Only through CI on merge to `main`. Never from an agent's or a person's machine | Same steps every time, with a record | [DORA: continuous delivery](https://dora.dev/capabilities/continuous-delivery/) | Two-way |
| 13 | Settings and secrets | Environment variables. Secret values live in the host's and GitHub's secret stores, never in git | Same code runs everywhere; a leak in git is permanent | [Twelve-Factor: config](https://12factor.net/config), [GitHub Actions secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions) | Two-way |
| 14 | Source control | GitHub. `main` is protected: changes arrive by pull request with green checks | Review and checks cannot be skipped by accident | [About rulesets](https://docs.github.com/en/repositories/configuring-branches-and-other-settings-in-your-repository/managing-rulesets/about-rulesets) | Two-way |
| 15 | Checks on every pull request | Type check, linter, tests, secret scan, dependency review. Third-party actions pinned to a full commit SHA | Red means no merge | [Security hardening for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions), [About secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning) | Two-way |
| 16 | Dependencies | Lockfile in git, install with `npm ci`, Dependabot updates switched on, as few dependencies as possible | Known versions, and security fixes arrive as pull requests | [npm ci](https://docs.npmjs.com/cli/commands/npm-ci), [Dependabot quickstart](https://docs.github.com/en/code-security/getting-started/dependabot-quickstart-guide) | Two-way |
| 17 | Tests | The runtime's built-in test runner (`node --test`) or Vitest for units; Playwright for the browser. Tests check behaviour from the outside of a module | Fast feedback the agent can run itself | [Node.js test runner](https://nodejs.org/api/test.html), [Playwright](https://playwright.dev/docs/intro) | Two-way |
| 18 | Linting | ESLint with the typescript-eslint recommended rules | Catches known bad patterns without judgement | [typescript-eslint: getting started](https://typescript-eslint.io/getting-started/) | Two-way |
| 19 | API design | Contract first: an OpenAPI file is the source of truth. Every input is validated at the edge against a schema | Clients and server cannot drift; bad input is refused early | [OpenAPI Specification](https://spec.openapis.org/oas/latest.html), [OWASP Input Validation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html) | Two-way |
| 20 | Security requirements | OWASP ASVS: level 1 for everything, level 2 when the product holds personal data or money. OWASP Top 10 as the review checklist | A recognised, testable list instead of the agent's opinion | [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/), [OWASP Top 10](https://owasp.org/www-project-top-ten/), [NIST SP 800-218 (SSDF)](https://csrc.nist.gov/pubs/sp/800/218/final) | Two-way |
| 21 | AI features | The model vendor's official SDK, called from the server only. The user is told they are talking to an AI. Text from users, files and the web is data, never instructions. A human can take over | Prompt injection and disclosure duties | [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/), [EU AI Act, Regulation (EU) 2024/1689](https://eur-lex.europa.eu/eli/reg/2024/1689/oj) article 50 | One-way for legal duties |
| 22 | Logs | Structured logs, with no secrets and no more personal data than needed. Errors reach a human | Logs are the first place a leak hides | [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) | Two-way |
| 23 | Backups | The managed database's automatic backups, plus one **restore test** before the first real customer | A backup that was never restored is a hope, not a backup | [PostgreSQL: backup and restore](https://www.postgresql.org/docs/current/backup.html) | Two-way |
| 24 | Privacy by design | Collect only what the feature needs, give every piece of personal data a deletion rule, and do a DPIA when the law asks for one | GDPR articles 5, 25, 32 and 35 | [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj), [Datatilsynet: DPIA](https://www.datatilsynet.no/rettigheter-og-plikter/virksomhetenes-plikter/vurdere-personvernkonsekvenser/) | One-way for data already collected |
| 25 | Accessibility | WCAG 2.2 level AA for anything the public uses | Required by law for many services in Norway and the EU, and it is good design | [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [Uutilsynet](https://www.uutilsynet.no/) | Two-way |
| 26 | Devices | A responsive web app first. A native phone or tablet app only with a business reason | One codebase, no app store review | [MDN: progressive web apps](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps) | Two-way |

## Deliberately not on the list

Each of these needs rung 5: a written business reason and one line to the owner.

- Self-hosted databases, Kubernetes, or any server the owner must patch.
- Microservices for a product with one small team. Start with one deployable app with clear modules.
- Hand-made login, password storage, encryption or payment handling.
- A document or key-value database as the main store.
- A framework or library that is less than two years old, has one maintainer, or has no security policy.
- Storing card numbers, national identity numbers or health data "for later".

## Where the list stops and an expert starts

The list gives safe defaults. It does not replace the experts in agent rule 15: payments and card handling, cash register (kassasystem) and bookkeeping rules, legal advice, sensitive personal data or large scale, the first real launch, and AI that talks to the public.
