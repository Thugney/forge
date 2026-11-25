// Helsesjekk: målbare fakta om repoet. Endrer ingenting. `--json` gir maskinlesbart svar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectFacts, gitRoot, BIG_FILE_LINES } from './lib/facts.mjs';
import { pluginName } from './lib/project.mjs';
import { feedbackStatus, FEEDBACK_FILE } from './lib/session.mjs';

/** Gjør fakta om til linjer: [ok], [fix] (bør rettes), [info]. */
export function report(f) {
  const name = pluginName();
  const out = [];
  const say = (kind, text) => out.push(`[${kind}] ${text}`);

  out.push('Foundations');
  if (f.rules.file && f.rules.current) say('ok', `Agent rules are current (${f.rules.file}).`);
  else if (f.rules.file) say('fix', `Agent rules in ${f.rules.file} are an older version. Update with /${name}:harden.`);
  else say('fix', `No agent rules in AGENTS.md or CLAUDE.md. Add them with /${name}:harden.`);
  say(f.enrolled ? 'ok' : 'fix', f.enrolled ? 'Project is enrolled (forge.json).' : `Project is not enrolled, so prompts are not routed. Run /${name}:onboard.`);
  say(f.glossary ? 'ok' : 'fix', f.glossary ? 'GLOSSARY.md exists.' : 'No GLOSSARY.md: agents and owner have no shared words.');
  if (f.decisions > 0) say('ok', `${f.decisions} decision record(s) in docs/decisions/.`);
  else say('fix', 'No decision records in docs/decisions/: agents cannot see why things are the way they are.');
  say(f.standards ? 'ok' : 'fix', f.standards ? 'Written standards exist (docs/engineering/standards.md).' : 'No written standards (docs/engineering/standards.md): reviews have nothing to check against.');
  if (f.ui.files > 0) say(f.ui.design ? 'ok' : 'fix', f.ui.design ? 'The design system is written down (DESIGN.md).' : `No DESIGN.md, but ${f.ui.files} UI file(s): agents have no design system to follow. Run /${name}:ui to write down the design that is already there.`);
  const fb = feedbackStatus(f.root);
  if (!fb.exists) say('fix', `No feedback log (${FEEDBACK_FILE}): agents have nowhere to note what went wrong and what worked. Run /${name}:onboard.`);
  else if (fb.due) say('fix', `The feedback log has ${fb.open} note(s) not yet reviewed, the oldest ${fb.oldestDays} days old. Read it together with /${name}:retro.`);
  else say('ok', `Feedback log exists (${fb.open} note(s) since the last review).`);
  say(f.prTemplate ? 'ok' : 'fix', f.prTemplate ? 'Pull request template exists.' : 'No pull request template: evidence and merge risk are not asked for.');

  out.push('', 'Automatic checks');
  if (!f.ci.workflows) say('fix', 'No CI workflows in .github/workflows: nothing is checked automatically on a pull request.');
  else {
    say('ok', `${f.ci.workflows} CI workflow(s).`);
    say(f.ci.runsTests ? 'ok' : 'fix', f.ci.runsTests ? 'CI runs tests.' : 'CI does not seem to run any tests.');
    say(f.ci.secretScan ? 'ok' : 'fix', f.ci.secretScan ? 'CI scans for secrets.' : `CI does not scan for secrets. Add it with /${name}:harden.`);
    if (f.ci.unpinnedActions) say('fix', `${f.ci.unpinnedActions} CI action(s) are not pinned to a full commit SHA (supply-chain risk).`);
    if (f.ci.onPush) say('info', `CI runs on every push, not only on pull requests. On a private repo each run spends Actions minutes (GitHub Free includes about 2,000 a month); the template from /${name}:checks runs on pull requests and by hand.`);
  }
  say(f.dependencyUpdates ? 'ok' : 'fix', f.dependencyUpdates ? 'Automatic dependency updates are configured.' : 'No Dependabot or Renovate: security fixes in dependencies do not arrive by themselves.');
  if (f.ecosystems.some((e) => !['github-actions', 'docker'].includes(e.eco))) {
    say(f.lockfile.length ? 'ok' : 'fix', f.lockfile.length ? `Lockfile in git (${f.lockfile.join(', ')}).` : 'No lockfile in git: installs are not repeatable.');
  }
  if (f.node) {
    say(f.node.test ? 'ok' : 'fix', f.node.test ? 'package.json has a test script.' : 'package.json has no test script.');
    say(f.node.lint ? 'ok' : 'fix', f.node.lint ? `package.json has a lint script${f.linter ? ` (${f.linter === 'oxlint' ? 'Oxlint' : f.linter === 'eslint' ? 'ESLint' : f.linter})` : ''}.` : `package.json has no lint script (no linter). Set one up with /${name}:checks.`);
    if (f.tsStrict !== null) say(f.node.typecheck ? 'ok' : 'fix', f.node.typecheck ? 'package.json runs the type check.' : 'TypeScript is used, but no script runs the type check (tsc).');
    say(f.checks.script ? 'ok' : 'fix', f.checks.script ? 'package.json has a check script (type check, linter and file size in one command).' : `No "check" script: there is no single fast command to run before a push. Add it with /${name}:checks.`);
    if (f.checks.lintBaseline) say('ok', 'Old lint findings have a ceiling that can only go down (checks/lint-baseline.json).');
    if (f.checks.sizeBaseline) say('ok', 'Big files have a ceiling and cannot grow (checks/size-baseline.json).');
    else if (f.size.bigFiles) say('fix', `${f.size.bigFiles} big file(s) and no size ceiling (checks/size-baseline.json): they can keep growing. Add it with /${name}:checks.`);
    if (f.checks.prePush === 'ours') say('ok', 'The check before push is installed, for every worktree of this repo.');
    else if (f.checks.prePush === 'other') say('info', `A pre-push hook exists that did not come from /${name}:checks. Make sure it runs npm run check.`);
    else if (f.checks.installer) say('fix', 'The check before push is not installed. Ask the owner to run: npm run hooks:install (agents are not allowed to install git hooks).');
    else say('fix', `No check before push: broken code can reach GitHub before anything stops it. Set it up with /${name}:checks; the owner installs it.`);
  } else if (f.size.codeFiles >= 10) {
    say(f.lintConfig ? 'ok' : 'fix', f.lintConfig ? 'A linter is configured.' : `No linter configuration found. Set one up with /${name}:checks.`);
  }
  if (f.tsStrict === true) say('ok', 'TypeScript strict mode is on.');
  else if (f.tsStrict === 'unknown') say('info', 'TypeScript settings come from a shared configuration; could not tell whether strict mode is on.');
  else if (f.tsStrict === false) say('fix', 'TypeScript is used without "strict": true: the type checker misses most mistakes.');
  if (f.size.codeFiles && !f.envExample) say('info', 'No .env.example: agents cannot see which settings exist without reading secrets.');

  out.push('', 'Size and shape');
  const s = f.size;
  say('info', `${s.codeFiles}${s.capped ? '+' : ''} code file(s), about ${s.lines} lines, ${s.testFiles} test file(s).`);
  if (s.codeFiles >= 10 && s.testFiles === 0) say('fix', 'No test files found.');
  else if (s.codeFiles >= 20 && s.testFiles / s.codeFiles < 0.1) say('fix', `Few tests: ${s.testFiles} test file(s) for ${s.codeFiles} code files.`);
  if (s.bigFiles) {
    say('fix', `${s.bigFiles} file(s) over ${BIG_FILE_LINES} lines. Large files fill an agent's context and hide duplication. Largest:`);
    for (const b of s.largest.filter((x) => x.lines > BIG_FILE_LINES)) out.push(`       ${b.file} (${b.lines} lines)`);
  } else if (s.codeFiles) say('ok', `No code file over ${BIG_FILE_LINES} lines.`);
  if (s.escapes) say(s.escapes > 20 ? 'fix' : 'info', `${s.escapes} place(s) switch a check off (any, @ts-ignore, eslint-disable, skipped tests). This number should only go down.`);
  if (s.todos) say('info', `${s.todos} TODO/FIXME marker(s) in code.`);

  const fixes = out.filter((l) => l.startsWith('[fix]')).length;
  out.push('', fixes ? `${fixes} thing(s) to improve. Nothing was changed.` : 'Nothing to improve in the measurable part. Nothing was changed.');
  return out.join('\n');
}

export function run(argv, { cwd = process.cwd() } = {}) {
  const json = argv.includes('--json');
  const target = argv.find((a) => !a.startsWith('--'));
  const start = path.resolve(cwd, target || process.env.CLAUDE_PROJECT_DIR || '.');
  const root = gitRoot(start);
  if (!root) return { code: 1, text: `Not a git repo: ${start}. Open the project folder, or run git init first.` };
  const facts = collectFacts(root);
  return { code: 0, text: json ? JSON.stringify(facts, null, 2) : `Health check of ${root}\n\n${report(facts)}` };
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
    process.stderr.write(`health failed: ${err && err.message ? err.message : err}\n`);
    process.exit(1);
  }
}
