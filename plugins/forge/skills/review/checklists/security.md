# Security pass

Sources: [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/), [OWASP Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html), [OWASP Top 10](https://owasp.org/www-project-top-ten/), [OWASP ASVS](https://asvs.owasp.org/), [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/). Check the OWASP pages for the current edition; category names below follow the Top 10.

## The four questions (answer each in one or two lines)

1. **What are we building?** What data comes in, where it is stored, who can reach it.
2. **What can go wrong?** Think as someone who wants another customer's data, free service, or to break it.
3. **What are we doing about it?** Point to the code or the check.
4. **Did we do a good enough job?** What is still open.

## Checklist

| Area | Look for |
| --- | --- |
| Access control | The server decides who the user is and which customer they belong to. Every read and write is limited to that customer. No id, role, price or tenant taken from the client on trust. New tables with customer data have row-level security that is forced, and the app's database role cannot bypass it |
| Payments | The server sets the amount. Payment notifications (webhooks) are verified by signature. The same notification twice does not pay twice |
| Login and sessions | No hand-made login or password storage. Tokens are verified (signature, issuer, audience, expiry). Sessions end. Rate limits on login and on anything that costs money or sends messages |
| Input and injection | Every outside input validated. Parameterised queries. No user text in HTML unescaped, in shell commands, in file paths or in URLs the server fetches |
| Secrets and cryptography | No secrets in code, logs or errors. Only the platform's standard cryptography, never home-made. HTTPS everywhere |
| Personal data | Only what the feature needs. Not in logs, URLs or analytics. A deletion path exists. Stored in the EU or EEA by Forge's default; anything else needs a valid transfer basis and the owner's yes. Synthetic data in tests |
| Misconfiguration | No debug mode, default passwords or open admin pages. CORS and cookies are strict. Error pages do not leak details |
| Dependencies and supply chain | Each new dependency is needed, maintained and from the official registry. Lockfile updated. CI actions pinned to a commit SHA |
| Failure | What happens when the database, a provider or the model is down? No customer is told "confirmed" before the system of record said yes |
| Logging | Security events (login, access denied, changes to money or access) are logged without secrets, and someone would notice |
| One-way doors | Deleting or migrating data, sending to many people, money: owner's yes, a backup and a way back (agent rule 9) |

## AI features (when the change touches a model, prompt or agent)

| Area | Look for |
| --- | --- |
| Prompt injection | Text from users, files, web pages and tools is treated as data. It cannot change what the system is allowed to do |
| Too much agency | The model can only call narrow tools. The server checks every action as if a stranger asked for it. Irreversible actions need a confirmed yes from the system of record or a human |
| Leaks | No secrets or other customers' data in prompts. The model's answer is validated before it is shown, stored or run |
| Disclosure | The user is told they are talking to an AI (EU AI Act article 50(1)). Forge's own rule: they can reach a human |
| Cost | Limits on length, calls and spend per user |
