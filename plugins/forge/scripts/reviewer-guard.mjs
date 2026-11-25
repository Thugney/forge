// PreToolUse on Bash: the plugin's reviewer subagent may only read and run the project's checks.
// Claude Code cannot narrow a plugin subagent's Bash by itself: `tools` takes whole tools only, and
// frontmatter hooks are ignored for plugin subagents (code.claude.com/docs/en/sub-agents). A plugin hook
// sees `agent_type` when it fires inside a subagent, so the rule lives here.
// Every other agent and the main session are left alone. For the reviewer the guard fails closed:
// anything it cannot read as an allowed command is denied, and so is an error in this script.
//
// It is an allow list all the way down, because a deny list of dangerous options was bypassed twice in review
// (glued short options, shortened long options, backslash escapes, brace expansion):
// - the command line is split the way the shell would, and every character the shell could expand or
//   reinterpret ($ ` \ { } ( ) ; < > ! * ? [ ] # and a leading ~) is refused outside single quotes;
// - each command is on a short list, and each option word must be on that command's own list.
// Adding a command or option is a decision: check that it cannot write a file or start another program.
//
// Known limits, which no hook can close (spec 005 T2): git status and git diff refresh .git/index; in a
// partial clone git may download objects; git settings the user already has (textconv, external diff, LFS,
// fsmonitor) can start programs; npm writes its own debug log; npm test and node --test run the project's
// own test code, which is the reviewer's job. The before-and-after git status in skill review is the second line.
import { readInput, emit, disabled, log } from './lib/io.mjs';
import { pluginName } from './lib/project.mjs';

const GIT_READ = new Set(['diff', 'log', 'show', 'status', 'blame', 'ls-files', 'rev-parse', 'merge-base']);
// Exact option words git may get. None of them writes a file, runs a program or reads another config.
const GIT_OPT = /^(-p|--patch|-s|--stat|--shortstat|--numstat|--name-only|--name-status|--oneline|--graph|--decorate|--no-color|--cached|--staged|--porcelain|--porcelain=v[12]|--short|--branch|-b|-w|--all|--merges|--no-merges|--first-parent|--reverse|--follow|--word-diff|--others|--exclude-standard|--modified|--deleted|--abbrev-ref|--show-toplevel|--verify|--is-ancestor|--check|-z|-M\d*%?|-S\S*|-\d+|-n\d*|-U\d+|-L\d+(,[-+]?\d+)?|--(unified|format|pretty|since|until|after|before|author|grep|diff-filter|max-count|abbrev|date|word-diff|stat)=.*)$/;
// Format codes that make git start another program: %G… runs gpg or ssh-keygen to verify signatures, %(describe) runs git describe.
const GIT_FORMAT_RUNS = /^--(format|pretty)=.*(%G|%\(describe)/;
// Secret files are not the reviewer's to read (the same names Claude Code's Read deny rules and the secret scan use).
// .env.example, .env.sample and .env.template only name the variables, so they stay readable.
const SECRET_PATH = /(^|[/:])(\.env(?!\.(example|sample|template)$)(\.[^/]*)?|id_(rsa|ed25519|ecdsa|dsa)[^/]*|settings\.local\.json|[^/]*\.(pem|key|pfx|p12))$/i;
// grep (not git grep), cat, head, tail, wc, ls have no option that writes or runs a program; short options only.
const READ_TOOLS = new Set(['ls', 'cat', 'head', 'tail', 'wc', 'grep']);
const SHORT_OPT = /^-[A-Za-z0-9]+$/;
const GREP_OPT = /^(-[A-Za-z0-9]+|--(include|exclude)=.+)$/;
const NPM_SCRIPT = /^(test(:[\w.-]+)?|check|typecheck|lint|check:size)$/;
// Script names that usually write: test:update, test:fix, snapshot updates.
const NPM_WRITES = /update|write|fix|snap/i;
// A test file by its own name (x.test.mjs), not by a folder on the way: tests/../scripts/seed.mjs is not a test.
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;

/** True when the plugin's own reviewer is calling (the plugin-scoped name Claude Code reports). */
export function isReviewer(input) {
  return typeof input.agent_type === 'string' && input.agent_type === `${pluginName()}:reviewer`;
}

/**
 * Splits a command line into simple commands (joined by |, && or ||) of plain words, the way the shell
 * would. Returns { cmds } or { why } when the line has anything the shell could expand or reinterpret.
 */
export function parse(command) {
  const cmds = [[]];
  let word = null;
  let quote = null;
  const end = () => {
    if (word !== null) cmds.at(-1).push(word);
    word = null;
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (quote === '"' && /[$`\\!]/.test(c)) return { why: '$, `, \\ and ! inside double quotes are not allowed' };
      else word += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      word = word ?? '';
    } else if (c === ' ' || c === '\t') {
      end();
    } else if (c === '|' || c === '&') {
      if (c === '&' && command[i + 1] !== '&') return { why: 'background jobs (&) are not allowed' };
      if (command[i + 1] === c) i++;
      end();
      cmds.push([]);
    } else if (c === '~' && !/[A-Za-z0-9^]$/.test(word ?? '')) {
      // HEAD~1 is a ref; ~ anywhere else (start of a word, after = or :) is the home folder.
      return { why: 'a ~ that is not part of a ref like HEAD~1 is not allowed' };
    } else if (/[A-Za-z0-9_./:=@,+%^~-]/.test(c)) {
      word = (word ?? '') + c;
    } else {
      return { why: `the character ${JSON.stringify(c)} is not allowed outside quotes (no redirection, variables, escapes, globs, braces, ; or several lines)` };
    }
  }
  if (quote) return { why: 'an unclosed quote' };
  end();
  if (cmds.some((c) => c.length === 0)) return { why: 'an empty command' };
  return { cmds };
}

/** Why one simple command is not allowed, or null when it is. */
function segmentProblem([cmd, ...rest]) {
  // An environment assignment in front (FOO=1 npm test) can change what a check does.
  if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(cmd)) return 'environment assignments in front of a command are not allowed';
  // Only inside the project: no absolute paths (/c/Users, C:/), no .. folder, no node_modules, no secret files.
  for (const w of rest) {
    const path = w.replace(/^--?[\w-]+=/, '');
    if (/^\/|^[A-Za-z]:/.test(path) || path.split('/').some((p) => p === '..' || p === 'node_modules')) return `the path ${w} is outside the project or in node_modules`;
    if (SECRET_PATH.test(path)) return `${w} is a secret file`;
  }
  if (cmd === 'git') {
    const args = rest[0] === '--no-pager' ? rest.slice(1) : rest;
    if (!GIT_READ.has(args[0])) return `git ${args[0] || ''} is not one of the read-only git commands`;
    const dd = args.indexOf('--');
    const opts = (dd === -1 ? args.slice(1) : args.slice(1, dd)).filter((w) => w.startsWith('-'));
    const bad = opts.find((w) => !GIT_OPT.test(w) || GIT_FORMAT_RUNS.test(w));
    return bad ? `the git option ${bad} is not on the reviewer's list (or its format code starts another program)` : null;
  }
  if (cmd === 'npm') {
    // Exactly the check and nothing after it: npm settings (--prefix, --node-options) and script
    // arguments (-- --update rewrites a ceiling) change what runs.
    if (rest.length === 1 && (rest[0] === 'test' || rest[0] === 't')) return null;
    if (rest.length === 2 && rest[0] === 'run' && NPM_SCRIPT.test(rest[1]) && !NPM_WRITES.test(rest[1])) return null;
    return 'npm may only run a check as it is: npm test, or npm run check|typecheck|lint|check:size|test*, with nothing after it';
  }
  if (cmd === 'node') {
    // Only test files after --test: any other file would run as a script, and flags can load code or write files.
    if (rest[0] === '--test' && rest.slice(1).every((w) => /^[\w./*-]+$/.test(w) && !w.startsWith('-') && TEST_FILE.test(w))) return null;
    return 'node may only run test files (node --test tests/x.test.mjs), with no other options';
  }
  if (READ_TOOLS.has(cmd)) {
    const bad = rest.filter((w) => w.startsWith('-') && w !== '-' && w !== '--').find((w) => !(cmd === 'grep' ? GREP_OPT : SHORT_OPT).test(w));
    return bad ? `the ${cmd} option ${bad} is not on the reviewer's list` : null;
  }
  return `${cmd} is not on the reviewer's read-only list`;
}

/** Why the reviewer may not run this command line, or null when it may. */
export function problem(command) {
  if (typeof command !== 'string' || !command.trim()) return 'no command';
  const parsed = parse(command);
  if (parsed.why) return parsed.why;
  for (const words of parsed.cmds) {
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
      permissionDecisionReason: `[${pluginName()}] The reviewer only reads and runs the project's checks: ${reason}. Allowed: git diff/log/show/status/blame/ls-files/rev-parse/merge-base with common read options, npm test, npm run check|typecheck|lint|check:size|test*, node --test <test files>, and ls, cat, head, tail, wc, grep with short options; joined with &&, || or |. Use the Read and Grep tools for the rest. Report what you could not check instead of working around this.`,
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
