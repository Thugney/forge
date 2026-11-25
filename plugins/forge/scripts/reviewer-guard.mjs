// PreToolUse on Bash: the plugin's reviewer subagent may only read and run the project's checks.
// Claude Code cannot narrow a plugin subagent's Bash by itself: `tools` takes whole tools only, and
// frontmatter hooks are ignored for plugin subagents (code.claude.com/docs/en/sub-agents). A plugin hook
// sees `agent_type` when it fires inside a subagent, so the rule lives here.
// Every other agent and the main session are left alone. For the reviewer the guard fails closed:
// anything it cannot read as an allowed command is denied, and so is an error in this script.
import { readInput, emit, disabled, log } from './lib/io.mjs';
import { pluginName } from './lib/project.mjs';

// Kept short on purpose: every entry is a command that cannot write files or start another program
// with the arguments it gets here. Options that could (git grep -O, --output, npm settings, node flags)
// are refused below. Adding a command is a decision: check its options for writing and running first.
const GIT_READ = new Set(['diff', 'log', 'show', 'status', 'blame', 'ls-files', 'rev-parse', 'merge-base', 'grep']);
const READ_TOOLS = new Set(['ls', 'cat', 'head', 'tail', 'wc', 'grep']);
const NPM_SCRIPT = /^(test(:[\w.-]+)?|check|typecheck|lint|check:size)$/;
// git options that write a file, run a program or read another config: --output, --ext-diff, --textconv,
// -O / --open-files-in-pager (git grep runs the given program), -c / -C / --git-dir / --work-tree / --exec-path.
const GIT_BAD = /^(--output|--ext-diff|--textconv|-O|--open-files-in-pager|-c$|-C$|--git-dir|--work-tree|--exec-path|--config-env)/;

/** True when the reviewer is the one calling: the plugin-scoped name, or the bare name (spec 005 T2.1). */
export function isReviewer(input) {
  return typeof input.agent_type === 'string' && (input.agent_type === `${pluginName()}:reviewer` || input.agent_type === 'reviewer');
}

/** Why one simple command is not allowed, or null when it is. `words` is the command split on spaces. */
function segmentProblem(words) {
  const [cmd, ...rest] = words;
  if (!cmd) return 'an empty command';
  if (cmd === 'git') {
    if (rest.some((w) => GIT_BAD.test(w))) return 'git with -O, -c, -C, --output, --ext-diff, --textconv or another git folder can write files or run programs';
    const sub = rest[0] === '--no-pager' ? rest[1] : rest[0];
    return GIT_READ.has(sub) ? null : `git ${sub || ''} is not a read-only git command`;
  }
  if (cmd === 'npm') {
    // Exactly the check and nothing after it: npm settings (--prefix, --node-options) and script
    // arguments (-- --update rewrites a ceiling) change what runs.
    if (rest.length === 1 && (rest[0] === 'test' || rest[0] === 't')) return null;
    if (rest.length === 2 && rest[0] === 'run' && NPM_SCRIPT.test(rest[1])) return null;
    return 'npm may only run a check as it is: npm test, or npm run check|typecheck|lint|check:size|test*, with nothing after it';
  }
  if (cmd === 'node') {
    // Only test files or globs after --test: flags like --import or --test-reporter-destination run code or write files.
    return rest[0] === '--test' && rest.slice(1).every((w) => !w.startsWith('-')) ? null : 'node may only run the tests (node --test with test files, no other options)';
  }
  return READ_TOOLS.has(cmd) ? null : `${cmd} is not on the reviewer's read-only list`;
}

/** Why the reviewer may not run this command line, or null when it may. */
export function problem(command) {
  if (typeof command !== 'string' || !command.trim()) return 'no command';
  // Redirection, command substitution, background jobs and several lines can write or hide what runs.
  if (/[`<>\n\r]|\$\(|(^|[^&])&($|[^&])/.test(command)) return 'redirection (> <), command substitution, background jobs (&) and several lines are not allowed';
  for (const part of command.split(/&&|\|\||;|\|/)) {
    // Spaces inside quotes stay in one word (a private-use character stands in for them while splitting).
    const words = part.trim().replace(/(["'])(.*?)\1/g, (_, q, s) => s.replace(/\s/g, '')).split(/\s+/).filter(Boolean)
      .map((w) => w.replace(//g, ' '));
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
      permissionDecisionReason: `[${pluginName()}] The reviewer only reads and runs the project's checks: ${reason}. Allowed: git diff/log/show/status/blame/ls-files/rev-parse/merge-base/grep, npm test, npm run check|typecheck|lint|check:size|test*, node --test <files>, and ls, cat, head, tail, wc, grep; joined with &&, || or |. Report what you could not check instead of working around this.`,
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
