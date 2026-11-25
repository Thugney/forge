// PreToolUse on Bash: the plugin's reviewer subagent may only read and run the project's checks.
// Claude Code cannot narrow a plugin subagent's Bash by itself: `tools` takes whole tools only, and
// frontmatter hooks are ignored for plugin subagents (code.claude.com/docs/en/sub-agents). A plugin hook
// sees `agent_type` when it fires inside a subagent, so the rule lives here.
// Every other agent and the main session are left alone. For the reviewer the guard fails closed:
// anything it cannot read as an allowed command is denied, and so is an error in this script.
import { readInput, emit, disabled, log } from './lib/io.mjs';
import { pluginName } from './lib/project.mjs';

const GIT_READ = new Set(['diff', 'log', 'show', 'status', 'blame', 'ls-files', 'rev-parse', 'merge-base', 'grep', 'cat-file', 'shortlog', 'describe', 'rev-list', 'ls-tree']);
const READ_TOOLS = new Set(['ls', 'cat', 'head', 'tail', 'wc', 'grep', 'rg', 'sort', 'uniq', 'pwd', 'diff', 'cd', 'echo', 'find']);
const NPM_SCRIPT = /^(test(:[\w.-]+)?|check|typecheck|lint|check:size)$/;

/** True when the reviewer is the one calling. The plugin-scoped name, as Claude Code reports it. */
export function isReviewer(input) {
  return typeof input.agent_type === 'string' && input.agent_type === `${pluginName()}:reviewer`;
}

/** Why one simple command is not allowed, or null when it is. `words` is the command split on spaces. */
function segmentProblem(words) {
  const [cmd, ...rest] = words;
  if (!cmd) return 'an empty command';
  if (cmd === 'git') {
    let i = 0;
    while (rest[i] === '--no-pager' || rest[i] === '-C') i += rest[i] === '-C' ? 2 : 1;
    const sub = rest[i];
    if (!GIT_READ.has(sub)) return `git ${sub || ''} is not a read-only git command`.replace('  ', ' ');
    if (rest.some((w) => /^--(output|ext-diff)\b/.test(w))) return 'git with --output or --ext-diff can write files or run programs';
    return null;
  }
  if (cmd === 'npm') {
    if (rest[0] === 'test' || rest[0] === 't') return null;
    if (rest[0] === 'run' && NPM_SCRIPT.test(rest[1] || '')) return null;
    return `npm ${rest.slice(0, 2).join(' ')} is not one of the checks (test, check, typecheck, lint, check:size)`;
  }
  if (cmd === 'node') return rest[0] === '--test' ? null : 'node may only run the tests (node --test)';
  if (cmd === 'npx') return rest[0] === 'tsc' && rest.includes('--noEmit') ? null : 'npx may only run the type check (npx tsc --noEmit)';
  if (READ_TOOLS.has(cmd)) {
    if (cmd === 'find' && rest.some((w) => /^-(delete|exec|execdir|ok|okdir|fprint\w*|fls)$/.test(w))) return 'find with -delete, -exec or -fprint can change files';
    return null;
  }
  return `${cmd} is not on the reviewer's read-only list`;
}

/** Why the reviewer may not run this command line, or null when it may. */
export function problem(command) {
  if (typeof command !== 'string' || !command.trim()) return 'no command';
  // Redirection, command substitution, background jobs and several lines can write or hide what runs.
  if (/[`<>\n\r]|\$\(|(^|[^&])&($|[^&])/.test(command)) return 'redirection (> <), command substitution, background jobs (&) and several lines are not allowed';
  for (const part of command.split(/&&|\|\||;|\|/)) {
    const words = part.trim().replace(/(["'])(.*?)\1/g, (_, q, s) => s.replace(/\s/g, '\u0000')).split(/\s+/).filter(Boolean)
      .map((w) => w.replace(/\u0000/g, ' '));
    // An environment assignment in front (FOO=1 npm test) can change what a check does.
    if (words[0] && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[0])) return 'environment assignments in front of a command are not allowed';
    const why = segmentProblem(words);
    if (why) return why;
  }
  return null;
}

function deny(reason) {
  emit({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `[${pluginName()}] The reviewer only reads and runs the project's checks: ${reason}. Allowed: git diff/log/show/status/blame/ls-files/rev-parse/merge-base/grep, npm test, npm run check|typecheck|lint|test*, node --test, npx tsc --noEmit, and ls, cat, head, tail, wc, grep, rg, find, sort, uniq, diff. Report what you could not check instead of working around this.`,
    },
  });
}

let reviewer = false;

function main() {
  if (disabled()) return;
  const input = readInput();
  if (input.__invalid || !isReviewer(input)) return;
  reviewer = true;
  if (input.tool_name && input.tool_name !== 'Bash') return;
  const why = problem(input.tool_input && input.tool_input.command);
  if (why) deny(why);
}

try {
  main();
} catch (err) {
  // Fail closed only for the reviewer; everyone else is never blocked by a bug here.
  log(`reviewer-guard: ${err && err.stack ? err.stack : err}`);
  if (reviewer) {
    try {
      deny('the guard could not check this command');
    } catch {
      // nothing more to do
    }
  }
}
process.exit(0);
