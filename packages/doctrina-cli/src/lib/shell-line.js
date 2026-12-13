// @ts-check
// A SHELL LINE, READ AS THE SHELL READS IT (change 0397).
//
// The guard hook cut a command at every space, semicolon and newline and
// asked of each piece whether it named a protected file. It saw no quotes,
// so a pattern (`sed 's/.*//'`) read as a file and the text of a heredoc as
// commands, while `git -C . push` and `sh -c "git push"` were not a push.
//
// This module says what a line is made of: its commands, the words of each
// with their quoting, the redirects, the heredoc bodies, the substitutions
// that run inside it, and the program a wrapper starts. It decides nothing.
//
// No module at all: the agent hook loads it before every tool call.

/**
 * @typedef {{ text: string, raw: string, quoted: boolean }} Word
 * @typedef {{ words: Word[], redirects: Array<{ op: string, target: Word }>, heredocs: string[], subs: string[], piped: boolean }} Command
 */

/** The index just past the `)` that closes the `(` before `i`, quotes skipped; -1 when none does. */
function closing(/** @type {string} */ s, /** @type {number} */ i) {
  let depth = 1;
  for (; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\") i++;
    else if (ch === "'") { i = s.indexOf("'", i + 1); if (i < 0) return -1; }
    else if (ch === '"') {
      for (i++; i < s.length && s[i] !== '"'; i++) if (s[i] === "\\") i++;
    } else if (ch === "(") depth++;
    else if (ch === ")" && --depth === 0) return i + 1;
  }
  return -1;
}

/**
 * The commands of a line, or null when its quotes or parentheses do not
 * close (the caller then reads it the cautious way).
 * @param {string} line
 * @param {{ powershell?: boolean }} [opts]
 * @returns {Command[] | null}
 */
export function parseShell(line, { powershell = false } = {}) {
  const s = String(line).replace(/\r\n/g, "\n");
  const esc = powershell ? "`" : "\\";
  /** @type {Command[]} */
  const out = [];
  /** @returns {Command} */
  const empty = () => ({ words: [], redirects: [], heredocs: [], subs: [], piped: false });
  let cmd = empty();
  /** @type {Word | null} */
  let word = null;
  /** @type {string | null} */
  let redirect = null;
  /** @type {Array<{ cmd: Command, delim: string, expands: boolean, tabs: boolean }>} */
  const pending = [];
  const w = () => (word ??= { text: "", raw: "", quoted: false });
  const endWord = () => {
    if (!word) return;
    if (redirect !== null) { cmd.redirects.push({ op: redirect, target: word }); redirect = null; } else cmd.words.push(word);
    word = null;
  };
  const endCommand = (piped = false) => {
    endWord();
    cmd.piped = piped;
    if (cmd.words.length || cmd.redirects.length || cmd.subs.length || cmd.heredocs.length || pending.some((p) => p.cmd === cmd)) out.push(cmd);
    cmd = empty();
  };
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    const two = s.slice(i, i + 2);
    if (ch === esc) {
      if (s[i + 1] === "\n") { i += 2; continue; }
      const cur = w();
      cur.text += s[i + 1] ?? "";
      cur.raw += two;
      i += 2;
    } else if (powershell && (two === "@'" || two === '@"') && s[i + 2] === "\n") {
      const end = s.indexOf(`\n${two[1]}@`, i + 2);
      if (end < 0) return null;
      const cur = w();
      cur.text += s.slice(i + 3, end); cur.raw += s.slice(i, end + 3); cur.quoted = true;
      i = end + 3;
    } else if (ch === "'") {
      const end = s.indexOf("'", i + 1);
      if (end < 0) return null;
      const cur = w();
      cur.text += s.slice(i + 1, end); cur.raw += s.slice(i, end + 1); cur.quoted = true;
      i = end + 1;
    } else if (ch === '"') {
      const cur = w();
      cur.quoted = true;
      const from = i;
      for (i++; i < s.length && s[i] !== '"';) {
        if (s[i] === esc) { cur.text += /["$`\\\n]/.test(s[i + 1] ?? "") ? (s[i + 1] === "\n" ? "" : s[i + 1]) : s.slice(i, i + 2); i += 2; }
        else if (s[i] === "$" && s[i + 1] === "(") {
          const end = closing(s, i + 2);
          if (end < 0) return null;
          cmd.subs.push(s.slice(i + 2, end - 1));
          cur.text += "$()";
          i = end;
        } else if (!powershell && s[i] === "`") {
          const end = s.indexOf("`", i + 1);
          if (end < 0) return null;
          cmd.subs.push(s.slice(i + 1, end));
          cur.text += "$()";
          i = end + 1;
        } else cur.text += s[i++];
      }
      if (i >= s.length) return null;
      i++;
      cur.raw += s.slice(from, i);
    } else if (!powershell && ch === "`") {
      const end = s.indexOf("`", i + 1);
      if (end < 0) return null;
      cmd.subs.push(s.slice(i + 1, end));
      const cur = w();
      cur.text += "$()"; cur.raw += "$()";
      i = end + 1;
    } else if ((two === "$(" || ((two === "<(" || two === ">(") && !powershell))) {
      const end = closing(s, i + 2);
      if (end < 0) return null;
      cmd.subs.push(s.slice(i + 2, end - 1));
      const cur = w();
      cur.text += "$()"; cur.raw += "$()";
      i = end;
    } else if (ch === "#" && !word) {
      const end = s.indexOf("\n", i);
      i = end < 0 ? s.length : end;
    } else if (ch === "\n") {
      endCommand();
      i++;
      for (const h of pending.splice(0)) {
        const body = [];
        for (;;) {
          if (i >= s.length) break;
          const nl = s.indexOf("\n", i);
          const l = s.slice(i, nl < 0 ? s.length : nl);
          i = nl < 0 ? s.length : nl + 1;
          if ((h.tabs ? l.replace(/^\t+/, "") : l) === h.delim) break;
          body.push(l);
        }
        const text = body.join("\n");
        h.cmd.heredocs.push(text);
        // An unquoted delimiter lets the shell run what the body substitutes.
        if (h.expands) {
          for (const m of text.matchAll(/(?<!\\)\$\(/g)) { const end = closing(text, m.index + 2); if (end > 0) h.cmd.subs.push(text.slice(m.index + 2, end - 1)); }
          for (const m of text.matchAll(/(?<!\\)`([^`\n]+)(?<!\\)`/g)) h.cmd.subs.push(m[1]);
        }
      }
    } else if (/\s/.test(ch)) {
      endWord();
      i++;
    } else if (s.startsWith("<<<", i)) {
      endWord();
      redirect = "<<<";
      i += 3;
    } else if (two === "<<" && !powershell) {
      endWord();
      i += 2;
      const tabs = s[i] === "-";
      if (tabs) i++;
      const m = s.slice(i).match(/^[ \t]*(?:'([^'\n]*)'|"([^"\n]*)"|(\\?)([^\s;|&<>()'"]+))/);
      if (!m) return null;
      pending.push({ cmd, delim: m[1] ?? m[2] ?? m[4], expands: m[4] !== undefined && !m[3], tabs });
      i += m[0].length;
    } else if (ch === ">" || ch === "<" || two === "&>") {
      // `2>` — the digits before it are the descriptor, not a word.
      const held = /** @type {Word | null} */ (word);
      if (held && /^\d+$/.test(held.raw)) word = null;
      endWord();
      const op = s.slice(i).match(/^(?:&>>?|>>|>\||>&|<>|<&|>|<)/)?.[0] ?? ch;
      redirect = op;
      i += op.length;
    } else if (two === "&&" || two === "||") { endCommand(); i += 2; }
    else if (ch === "|") { endCommand(true); i += s[i + 1] === "&" ? 2 : 1; }
    else if (ch === ";" || ch === "&" || ch === "(" || ch === ")") { endCommand(); i++; }
    else { const cur = w(); cur.text += ch; cur.raw += ch; i++; }
  }
  endCommand();
  return out;
}

const KEYWORDS = new Set(["if", "then", "else", "elif", "do", "while", "until", "!", "{", "}", "fi", "done", "time"]);
// Programs that start the one named after them, and their options that take a value.
const WRAPPERS = /** @type {Record<string, RegExp>} */ ({
  env: /^-(?:u|C|S)$|^--(?:unset|chdir)$/, command: /^$/, builtin: /^$/, exec: /^-a$/, nohup: /^$/, sudo: /^-[ugphCDRrtT]$/, doas: /^-[uC]$/,
  nice: /^-n$/, ionice: /^-[cnp]$/, timeout: /^-[ks]$/, stdbuf: /^-[ioe]$/, setsid: /^$/, winpty: /^$/, xargs: /^-[nILPdEsa]$/,
  npx: /^(?:-p|--package)$/, bunx: /^$/, start: /^$/,
});

const nameOf = (/** @type {string} */ t) => (t.replace(/\\/g, "/").split("/").pop() ?? "").toLowerCase().replace(/\.(?:exe|cmd|bat)$/, "");

/**
 * The program a command runs, past assignments, keywords and wrappers, with
 * its arguments, the assignments before it and the wrappers' own words.
 * @param {Word[]} words
 * @returns {{ prog: string, args: Word[], assigns: Word[], wrappers: string[], options: Word[] }}
 */
export function programOf(words) {
  /** @type {Word[]} */
  const assigns = [];
  /** @type {string[]} */
  const wrappers = [];
  /** @type {Word[]} */
  const options = [];
  let i = 0;
  while (i < words.length) {
    const { raw, text } = words[i];
    if (/^[A-Za-z_]\w*\+?=/.test(raw)) { assigns.push(words[i++]); continue; }
    if (KEYWORDS.has(text) && !words[i].quoted) { i++; continue; }
    const name = nameOf(text);
    const takes = Object.hasOwn(WRAPPERS, name) ? WRAPPERS[name] : null;
    // `command -v git` asks where git is; it runs nothing.
    if (!takes || (name === "command" && /^-[vV]$/.test(words[i + 1]?.text ?? ""))) break;
    wrappers.push(name);
    i++;
    while (i < words.length && words[i].text.startsWith("-")) {
      const n = takes.test(words[i].text) ? 2 : 1;
      options.push(...words.slice(i, i + n));
      i += n;
    }
    if (name === "timeout") i++;
  }
  return { prog: i < words.length ? nameOf(words[i].text) : "", args: words.slice(i + 1), assigns, wrappers, options };
}

// Options of these programs that come before the subcommand and take a value.
const GLOBAL_VALUE = /** @type {Record<string, RegExp>} */ ({
  git: /^(?:-C|-c|--git-dir|--work-tree|--namespace|--exec-path|--super-prefix|--config-env)$/,
  gh: /^(?:-R|--repo|--hostname)$/,
  npm: /^(?:-w|--workspace|--prefix|--registry|--userconfig|--tag|--otp|--access)$/,
  pnpm: /^(?:-F|--filter|-C|--dir|--registry|--tag|--otp|--access)$/,
  yarn: /^(?:--cwd|--registry)$/,
});

/** The subcommand words of git, gh or a package manager, its global options skipped, and what follows the first. */
export function subcommandOf(/** @type {string} */ prog, /** @type {Word[]} */ args) {
  const takes = GLOBAL_VALUE[prog] ?? /^$/;
  /** @type {string[]} */
  const subs = [];
  let first = -1;
  for (let i = 0; i < args.length && subs.length < 3; i++) {
    const t = args[i].text;
    if (t.startsWith("-")) { if (takes.test(t)) i++; continue; }
    if (first < 0) first = i;
    subs.push(t);
  }
  return { subs, rest: first < 0 ? [] : args.slice(first + 1) };
}

/** Whether a program, as started, sends something off the machine: a push, a pull request, a release, a publish. */
export function leavesTheMachine(/** @type {string} */ prog, /** @type {Word[]} */ args) {
  const { subs } = subcommandOf(prog, args);
  const [a, b] = subs;
  if (prog === "git") return a === "push" || (a === "subtree" && b === "push") || args.some((x, i) => /^alias\./.test(x.text) && args[i - 1]?.text === "-c");
  if (prog === "gh") return (a === "pr" && (b === "create" || b === "merge")) || (a === "release" && b === "create");
  if (prog === "npm" || prog === "pnpm") return a === "publish" || subs.includes("publish") && a !== "run" && a !== "help" && a !== "run-script";
  if (prog === "yarn") return a === "publish" || (a === "npm" && b === "publish");
  return false;
}

/** The arguments given to Doctrina's own CLI, or null when the program is not it. */
export function doctrinaArgs(/** @type {string} */ prog, /** @type {Word[]} */ args) {
  if (prog === "doctrina") return args.map((a) => a.text);
  if (prog !== "node") return null;
  const at = args.findIndex((a) => !a.text.startsWith("-"));
  return at >= 0 && /(?:^|[\\/])(?:index\.js|doctrina)$/.test(args[at].text) ? args.slice(at + 1).map((a) => a.text) : null;
}

export const SHELLS = /^(?:sh|bash|zsh|dash|ksh|ash|pwsh|powershell|cmd)$/;
export const INTERPRETERS = /^(?:python[\d.]*|py|node|nodejs|bun|deno|ruby|perl|php)$/;
/** Programs a quoted text has to start with to be read as a command. */
export const COMMANDS = /^(?:cat|bat|less|more|head|tail|tac|nl|cp|mv|rm|ln|tee|dd|scp|rsync|curl|wget|source|\.|e?grep|rg|sed|awk|cut|sort|base64|xxd|od|strings|tar|zip|type|get-content|gc|sh|bash|zsh|pwsh|powershell|cmd|eval|git|gh|npm|pnpm|yarn|npx|doctrina|node|python3?|sudo|env|cd|export|xargs|find|docker|ssh)$/;

/**
 * What each argument of a program is: a `path` it opens, `text` or a
 * `pattern` it does not open, `shell` or `code` it runs, or a name it only
 * looks at (`meta`).
 * @param {string} prog
 * @param {Word[]} args
 * @returns {Array<{ word: Word, role: "path" | "text" | "shell" | "code" | "script" | "meta" }>}
 */
export function rolesOf(prog, args) {
  /** @type {ReturnType<typeof rolesOf>} */
  const out = [];
  const all = (/** @type {"path" | "text" | "shell" | "meta"} */ role) => args.map((word) => ({ word, role }));
  if (/^(?:echo|printf|write-output|write-host)$/.test(prog)) return all("text");
  if (prog === "eval") return all("shell");
  if (/^(?:ls|dir|test|\[|\[\[|stat|which|command)$/.test(prog)) return all("meta");
  if (SHELLS.test(prog) || INTERPRETERS.test(prog)) {
    const shell = SHELLS.test(prog);
    const flag = shell ? /^(?:-[a-z]*c|-Command|\/c)$/i : prog === "php" ? /^-r$/ : /^(?:node|nodejs|bun)$/.test(prog) ? /^(?:-p?e|-p|--eval|--print)$/ : /^-[a-zA-Z]*[ceE]$/;
    let next = false;
    let done = false;
    for (const word of args) {
      const eq = word.text.match(/^--(?:eval|print)=/);
      if (next) { out.push({ word, role: shell ? "shell" : "code" }); next = false; done = true; }
      else if (eq && !shell) out.push({ word, role: "code" });
      else {
        out.push({ word, role: "path" });
        // The first one names the code; after a script's name a flag is the script's.
        if (!done && flag.test(word.text)) next = true;
        if (!word.text.startsWith("-") && !word.text.startsWith("/c")) done = true;
      }
    }
    return out;
  }
  if (/^(?:[ef]?grep|zgrep|rg|ag|ack|select-string|sls|findstr|sed|gsed|awk|gawk|mawk|jq|yq)$/.test(prog)) {
    const search = /grep$|^(?:rg|ag|ack|select-string|sls|findstr)$/.test(prog);
    const ps = /^(?:select-string|sls)$/.test(prog);
    /** @type {"text" | "script"} */
    const asks = search || /^[jy]q$/.test(prog) ? "text" : "script";
    // Given by an option, the pattern is not the first argument.
    const takesPattern = ps ? /^-pattern$/i : /^[jy]q$/.test(prog) ? /^$/ : /^(?:-[A-Za-z]*e|--regexp|--expression)$/;
    let given = args.some((a) => takesPattern.test(a.text) || (!ps && /^(?:-[A-Za-z]*f|--(?:regexp|file|expression)(?:=.*)?|--from-file)$/.test(a.text)));
    for (let i = 0; i < args.length; i++) {
      const t = args[i].text;
      if (takesPattern.test(t)) {
        out.push({ word: args[i], role: "text" });
        if (args[i + 1]) out.push({ word: args[++i], role: asks });
      } else if (/^(?:--(?:regexp|expression)=|--exclude|--ignore|-[mABC]\d*$)/.test(t)) out.push({ word: args[i], role: "text" });
      else if (/^(?:-g|--glob|--iglob)$/.test(t) && args[i + 1]?.text.startsWith("!")) { out.push({ word: args[i], role: "text" }, { word: args[++i], role: "text" }); }
      else if (!t.startsWith("-") && !given) { given = true; out.push({ word: args[i], role: asks }); }
      else out.push({ word: args[i], role: "path" });
    }
    return out;
  }
  if (prog === "git" || prog === "gh") {
    const { subs } = subcommandOf(prog, args);
    if (prog === "git" && (/^(?:check-ignore|ls-files|status)$/.test(subs[0] ?? "") || (subs[0] === "rm" && args.some((a) => a.text === "--cached")))) return all("meta");
    const value = prog === "gh" ? /^(?:-b|--body|-t|--title|-n|--notes|--subject)$/ : subs[0] === "grep" ? /^-e$/ : /^(?:-[a-z]*m|--message|--grep|-S|-G|--author|--format|--pretty)$/;
    const eq = /^--(?:message|grep|author|format|pretty|body|title|notes|subject)=/;
    let pattern = prog === "git" && subs[0] === "grep" && !args.some((a) => a.text === "-e");
    let seen = false;
    for (let i = 0; i < args.length; i++) {
      const t = args[i].text;
      if (value.test(t)) { out.push({ word: args[i], role: "text" }); if (args[i + 1]) out.push({ word: args[++i], role: "text" }); }
      else if (eq.test(t)) out.push({ word: args[i], role: "text" });
      else if (pattern && seen && !t.startsWith("-")) { pattern = false; out.push({ word: args[i], role: "text" }); }
      else { if (t === "grep") seen = true; out.push({ word: args[i], role: "path" }); }
    }
    return out;
  }
  const own = doctrinaArgs(prog, args);
  if (own) {
    // What Doctrina is told in prose is never opened; `guard check` answers about a path without reading it.
    const asksOnly = own[0] === "guard" && own[1] === "check";
    return args.map((word) => ({ word, role: asksOnly || /\s/.test(word.text) ? "text" : "path" }));
  }
  return all("path");
}
