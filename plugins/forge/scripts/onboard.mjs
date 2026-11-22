// Onboarding av et prosjekt: `check` (standard, endrer ingenting) og `apply` (lager bare filer som mangler).
// Skriver aldri over en fil, committer aldri, og rører ikke koden.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectFacts, gitRoot } from './lib/facts.mjs';
import { pluginRoot, pluginVersion, pluginName } from './lib/project.mjs';

function localDate() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function template(rel) {
  return fs.readFileSync(path.join(pluginRoot(), rel), 'utf8');
}

/** Dependabot-oppsett for økosystemene som finnes. Ukentlig, gruppert, så eieren ikke druknes. */
export function dependabotYaml(ecosystems) {
  const seen = new Set();
  const blocks = [];
  for (const e of ecosystems) {
    const key = `${e.eco} ${e.dir}`;
    if (seen.has(key)) continue;
    seen.add(key);
    blocks.push([
      `  - package-ecosystem: "${e.eco}"`,
      `    directory: "${e.dir}"`,
      '    schedule:',
      '      interval: "weekly"',
      '    open-pull-requests-limit: 5',
      '    groups:',
      '      minor-and-patch:',
      '        update-types: ["minor", "patch"]',
    ].join('\n'));
  }
  return `# Automatic dependency updates. Docs: https://docs.github.com/en/code-security/dependabot\nversion: 2\nupdates:\n${blocks.join('\n')}\n`;
}

/** Filene onboarding vil lage. Hver: rel, hvorfor, innhold (lat). */
function plan(root, facts) {
  const items = [];
  const add = (rel, why, content, skip = false) => {
    if (!skip && !fs.existsSync(path.join(root, rel))) items.push({ rel, why, content });
  };
  add('forge.json', 'enrolls the project so prompts are routed to the right skills',
    () => `${JSON.stringify({ enrolled: localDate(), forgeVersion: pluginVersion(), frameworks: [] }, null, 2)}\n`);
  add('GLOSSARY.md', 'one shared word for each thing, for owner and agents', () => template('templates/glossary.md'), facts.glossary);
  add('docs/decisions/README.md', 'explains how decision records work', () => template('templates/decisions-readme.md'));
  add('docs/decisions/0000-template.md', 'the template every decision record is copied from',
    () => template('skills/senior-engineer/templates/decision-record.md'));
  add('docs/engineering/standards.md', 'the written rules a reviewer checks against', () => template('templates/standards.md'), facts.standards);
  add('docs/engineering/feedback-log.md', 'where agents note what went wrong and what worked, for a monthly review with the owner', () => template('templates/feedback-log.md'));
  add('.github/pull_request_template.md', 'asks every pull request for evidence and merge risk', () => template('templates/pull-request.md'), facts.prTemplate);
  if (facts.ecosystems.length) {
    add('.github/dependabot.yml', 'security fixes in dependencies arrive as pull requests',
      () => dependabotYaml(facts.ecosystems), facts.dependencyUpdates);
  }
  return items;
}

export function run(argv, { cwd = process.cwd() } = {}) {
  const args = [...argv];
  const cmd = ['check', 'apply'].includes(args[0]) ? args.shift() : 'check';
  const target = args.find((a) => !a.startsWith('--'));
  const start = path.resolve(cwd, target || process.env.CLAUDE_PROJECT_DIR || '.');
  const root = gitRoot(start);
  if (!root) return { code: 1, text: `Not a git repo: ${start}. Open the project folder, or run git init first.` };

  const name = pluginName();
  const facts = collectFacts(root);
  const items = plan(root, facts);
  const out = [cmd === 'apply' ? `Onboarding ${root}` : `Onboarding check of ${root}. Nothing is changed.`, ''];

  if (!items.length) out.push('[ok] All onboarding files are already here.');
  for (const it of items) {
    if (cmd === 'apply') {
      const file = path.join(root, it.rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      // 'wx': feiler hvis fila dukket opp i mellomtiden. Vi skriver aldri over.
      try {
        fs.writeFileSync(file, it.content(), { flag: 'wx' });
        out.push(`[done] ${it.rel}: created (${it.why}).`);
      } catch (err) {
        out.push(`[info] ${it.rel}: left alone (${err && err.code === 'EEXIST' ? 'already exists' : 'could not write'}).`);
      }
    } else out.push(`[fix] ${it.rel} is missing: ${it.why}.`);
  }

  const kind = facts.size.codeFiles > 0 ? 'existing' : 'new';
  out.push('', `Project type: ${kind} (${facts.size.codeFiles} code file(s), ${facts.decisions} decision record(s)).`);
  if (!facts.rules.file || !facts.rules.current) out.push(`[fix] Agent rules are ${facts.rules.file ? 'an older version' : 'missing'}. Run /${name}:harden (it asks before changing anything).`);
  if (facts.ui.files > 0 && !facts.ui.design) out.push(`[fix] No DESIGN.md, but ${facts.ui.files} UI file(s). Run /${name}:ui so the design that is already there gets written down (it asks the owner before saving).`);
  if (cmd === 'apply') {
    out.push('', 'Nothing was committed and no code was touched. Review with: git status');
    out.push(kind === 'existing'
      ? 'Next: write "as-is" decision records for what the project already uses (status Recorded), then run the health check.'
      : 'Next: ask the owner the business brief, then write the first decision records from the standard list.');
  } else if (items.length) out.push('', 'To create the missing files: run this again with apply. Existing files are never overwritten.');
  return { code: 0, text: out.join('\n') };
}

/** True when this file was started directly. Real paths, so symlinks, junctions and drive-letter case do not matter. */
function startedDirectly() {
  try {
    const norm = (p) => (process.platform === 'win32' ? fs.realpathSync(p).toLowerCase() : fs.realpathSync(p));
    return Boolean(process.argv[1]) && norm(process.argv[1]) === norm(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedDirectly()) {
  try {
    const r = run(process.argv.slice(2));
    process.stdout.write(`${r.text}\n`);
    process.exit(r.code);
  } catch (err) {
    process.stderr.write(`onboard failed: ${err && err.message ? err.message : err}\n`);
    process.exit(1);
  }
}
