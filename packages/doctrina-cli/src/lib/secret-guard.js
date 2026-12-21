// @ts-check
// The secret guard (change 0349; ported from the study branch
// estudo/comparativo-orquestracao, its change 0203, with the gaps a stress
// run found closed).
//
// Two questions, asked of text, of the files a commit would carry, and of an
// agent's next tool call:
//
//   1. Does it carry a SECRET? A private key, a cloud, payment or chat
//      token, a credential in a URL, a password or key assigned in code.
//      An error: it must not be written, sent or committed.
//   2. Does it carry PERSONAL DATA or a PERSONAL PATH? An e-mail address, a
//      home directory with a user name in it. A warning: often legitimate,
//      never something to publish by accident.
//
// And, for the agent hook only: is the path a PROTECTED ZONE? The defaults
// (`.env`, key files, ~/.ssh, ~/.aws) hold credentials whatever the project;
// a project adds zones in `.doctrina/config.json` under `guard.zones`.
//
// It runs before EVERY tool call an agent makes, so it loads node's own
// modules only (the reason `workspace guard` has its own door, change 0236).

import { PACKS, PACK_IDS } from "./data-packs.js";
import path from "node:path";
import os from "node:os";
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { gitDirOf, isSealedFixture } from "./fixture-seal.js";
import { gitLines } from "./git.js";
import { COMMANDS, INTERPRETERS, SHELLS, doctrinaArgs, leavesTheMachine, parseShell, programOf, rolesOf, subcommandOf } from "./shell-line.js";
import { changeScope, hookScopeMiss, inScope, openChangeDirs } from "./task-scope.js";
import { approvalState, declaresHigh, riskOf, workingRiskHigh } from "./risk-approval.js";
import { lastRun, verifyFingerprint } from "./verify-cache.js";

// Prefixes that are PUBLIC parts of a token format: showing them in a report
// names the kind without leaking the value.
const PUBLIC_PREFIX = /^(?:AKIA|ASIA|gh[pousr]_|github_pat_|xox[abprs]-|[sr]k_(?:live|test)_|-----BEGIN)/;

const BUILTIN = {
  secret: [
    ["private-key", /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/],
    ["aws-access-key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
    ["github-token", /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/],
    ["slack-token", /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
    ["stripe-key", /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}\b/],
    ["jwt", /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
    ["url-credentials", /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@'"]+:[^\s/@'"]{3,}@[^\s/'"]+/i],
    // A secret-named key assigned a quoted value: `awsSecret: "…"`,
    // `API_KEY = '…'`, `"password": "…"`. The name may carry a prefix or a
    // suffix (`awsSecretKey`, `db_password`), which the first port missed.
    ["assigned-secret", /\b[\w-]*(?:password|passwd|pwd|secret|api[_-]?key|access[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key)[\w-]*\b["']?\s*[:=]\s*["'][^"'\s<>{}$]{8,}["']/i],
  ],
  pii: [
    ["email", /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/],
  ],
  path: [
    ["home-path", /(?:\b[A-Za-z]:[\\/]+Users[\\/]+(?!Public\b|Default\b|<)[^\\/\s"'`<>]+|\/(?:home|Users)\/(?!<)[A-Za-z][\w.-]*\/)/],
  ],
};

// Repository paths that hold credentials whatever the project. `.env.example`
// and `.env.sample` are documentation, and stay readable.
export const DEFAULT_ZONES = [".env", ".env.*", "**/.env", "**/.env.*", "**/*.pem", "**/*.key", "**/id_rsa*", "**/id_ed25519*", "**/.npmrc", "**/.netrc"];
const ZONE_EXEMPT = /(?:^|\/)\.env\.(?:example|sample|template)$/;
// Paths outside the repository a session must not read.
const HOME_ZONES = [".ssh", ".aws", ".gnupg", ".config/gcloud", ".docker/config.json", ".netrc", ".npmrc", ".pypirc", ".kube/config"];

const MAX_SCAN_BYTES = 1024 * 1024;
const SKIP_DIRS = new Set([".git", "node_modules", "dist", "build", "coverage", ".next", "target", "vendor"]);

/** A glob (`*`, `**`, `?`) as a whole-path regular expression. */
export function globToRegExp(glob) {
  let re = "";
  const g = String(glob).replace(/\\/g, "/");
  for (let i = 0; i < g.length; i++) {
    const ch = g[i];
    if (ch === "*") {
      if (g[i + 1] === "*") { re += g[i + 2] === "/" ? "(?:.*/)?" : ".*"; i += g[i + 2] === "/" ? 2 : 1; }
      else re += "[^/]*";
    } else if (ch === "?") re += "[^/]";
    else re += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

/** The project's `guard` options from `.doctrina/config.json`, raw. */
function guardOptions(projectRoot) {
  try {
    const cfg = JSON.parse(readFileSync(path.join(projectRoot, ".doctrina", "config.json"), "utf8"));
    return cfg && typeof cfg.guard === "object" && cfg.guard ? cfg.guard : {};
  } catch {
    return {};
  }
}

/**
 * The guard configuration, compiled: built-in patterns plus the project's
 * (`guard.secrets`, `guard.pii`, `guard.paths`: regex strings; `guard.allow`:
 * globs never scanned; `guard.zones`: protected globs, added to the
 * defaults). A pattern that does not compile is an error, never a silence.
 * @param {string} projectRoot
 */
export function guardConfig(projectRoot) {
  const g = guardOptions(projectRoot);
  const errors = [];
  const compile = (/** @type {"secret"|"pii"|"path"} */ kind, key) => {
    const out = BUILTIN[kind].map(([id, re]) => ({ id: String(id), re: /** @type {RegExp} */ (re) }));
    (Array.isArray(g[key]) ? g[key] : []).forEach((src, i) => {
      try {
        out.push({ id: `${kind}-config-${i + 1}`, re: new RegExp(String(src)) });
      } catch (e) {
        errors.push(`config guard.${key}[${i}] is not a valid regular expression: ${/** @type {Error} */ (e).message}`);
      }
    });
    return out;
  };
  const globs = (key) => (Array.isArray(g[key]) ? g[key].map(String) : []);
  const zones = [...DEFAULT_ZONES, ...globs("zones")];
  // Country packs (change 0373): personal-data patterns with validators.
  const packs = globs("packs");
  for (const p of packs) if (!PACK_IDS.includes(p)) errors.push(`config guard.packs names "${p}", which is not a pack — known: ${PACK_IDS.join(", ")}`);
  /** @type {Array<{ id: string, re: RegExp, valid?: (v: string) => boolean }>} */
  const pii = compile("pii", "pii");
  for (const p of packs) pii.push(...(PACKS[p] ?? []));
  const data = globs("data");
  return {
    secret: compile("secret", "secrets"),
    pii,
    packs: packs.filter((p) => PACK_IDS.includes(p)),
    data,
    dataRes: data.map(globToRegExp),
    path: compile("path", "paths"),
    allow: globs("allow").map(globToRegExp),
    zones,
    zoneRes: zones.map(globToRegExp),
    errors,
  };
}

// A value that is a placeholder, not a credential: a run of one or two
// characters (`AKIA0000000000000000`, `sk_test_xxxxxxxx`) or the vendors'
// own documentation examples. A fixture that only LOOKS like a key should
// not fail the gate.
/**
 * Words that say a value is not a credential (change 0384 adds FAKE and
 * DUMMY): a test's fake key carrying one stays out of the scan, and the
 * scan's hint names them.
 */
export const PLACEHOLDER_WORDS = /EXAMPLE|PLACEHOLDER|REDACTED|CHANGEME|YOUR[_-]|FAKE|DUMMY/i;

function placeholder(value) {
  const body = value.replace(PUBLIC_PREFIX, "");
  if (PLACEHOLDER_WORDS.test(value)) return true;
  const distinct = new Set(body.replace(/[^A-Za-z0-9]/g, "")).size;
  return distinct <= 2;
}

/**
 * The masked form of a finding: the public prefix of a known token format
 * and the length, never a character of the secret itself (the first port
 * showed the first four characters of a password in a database URL).
 */
export function mask(kind, value) {
  if (kind !== "secret") return value.length <= 6 ? "*".repeat(value.length) : `${value.slice(0, 3)}***`;
  const pre = value.match(PUBLIC_PREFIX)?.[0] ?? "";
  return `${pre}${"*".repeat(8)} (${value.length} chars)`;
}

/**
 * Findings in one text: `{ kind: "secret"|"pii"|"path", id, line, excerpt }`.
 * The excerpt is masked — a scan report must not become the leak.
 * @param {string} text
 * @param {ReturnType<typeof guardConfig>} cfg
 */
export function scanText(text, cfg) {
  const out = [];
  const lines = String(text ?? "").split(/\r?\n/);
  lines.forEach((line, i) => {
    const secretSpans = [];
    for (const { id, re } of cfg.secret) {
      const m = line.match(re);
      if (m && !placeholder(m[0])) { out.push({ kind: "secret", id, line: i + 1, excerpt: mask("secret", m[0]) }); secretSpans.push(m[0]); }
    }
    for (const kind of /** @type {const} */ (["pii", "path"])) {
      for (const entry of cfg[kind]) {
        const { id, re } = entry;
        const valid = "valid" in entry ? entry.valid : undefined;
        const m = re.global || valid
          ? [...line.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"))].find((x) => !valid || valid(x[0])) ?? null
          : line.match(re);
        // An e-mail-shaped match inside a credential URL is the credential,
        // already reported as a secret.
        if (m && !secretSpans.some((s) => s.includes(m[0]))) out.push({ kind, id, line: i + 1, excerpt: mask(kind, m[0]) });
      }
    }
  });
  return out;
}

/**
 * A text with every credential the scan would report replaced by
 * `<redacted: <id>>` (change 0401), and the ids it replaced. A request that
 * carries a key — "a chave de produção é sk_live_…" — was written verbatim
 * into the change's proposal, where the CLI's own scan then failed the close
 * over a file the CLI wrote.
 * @param {string} text
 * @param {ReturnType<typeof guardConfig>} cfg
 * @returns {{ text: string, found: string[] }}
 */
export function redactSecrets(text, cfg) {
  /** @type {string[]} */
  const found = [];
  let out = String(text ?? "");
  for (const { id, re } of cfg.secret) {
    const all = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
    out = out.replace(all, (m) => {
      if (placeholder(m)) return m;
      if (!found.includes(id)) found.push(id);
      return `<redacted: ${id}>`;
    });
  }
  return { text: out, found };
}

const toPosix = (/** @type {string} */ p) => String(p).split(path.sep).join("/").replace(/\\/g, "/");

/** Whether a repository-relative path is a data file (guard.data, change 0373). */
export function inDataZone(projectRoot, relPath, cfg) {
  const p = toPosix(relPath).replace(/^\.\//, "");
  if (!cfg.dataRes.some((re) => re.test(p))) return false;
  // The synthetic copy is what the agent works from — known by its content
  // (change 0393), never by a `.fixture.` in its name.
  return !isSealedFixture(projectRoot, p);
}

/** Whether a repository-relative path is in a protected zone. */
export function inZone(relPath, cfg) {
  const p = toPosix(relPath).replace(/^\.\//, "");
  if (ZONE_EXEMPT.test(p)) return false;
  return cfg.zoneRes.some((re) => re.test(p));
}

/** Whether an absolute path is a credential store in the user's home. */
export function inHomeZone(absPath, home = os.homedir()) {
  const rel = toPosix(path.relative(home, absPath));
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return HOME_ZONES.find((z) => rel === z || rel.startsWith(`${z}/`)) ?? null;
}

/** The files a `guard scan` reads: tracked and unignored, or a walk outside git. */
export function scanTargets(projectRoot, explicit = /** @type {string[]} */ ([])) {
  if (explicit.length) {
    const files = [];
    for (const e of explicit) {
      const abs = path.resolve(projectRoot, e);
      let st = null;
      try { st = statSync(abs); } catch { continue; }
      if (st.isFile()) files.push(toPosix(path.relative(projectRoot, abs)));
      else if (st.isDirectory()) files.push(...walkFiles(projectRoot, abs));
    }
    return files;
  }
  const listed = gitLines(projectRoot, ["ls-files", "-co", "--exclude-standard"]);
  return listed.length ? listed : walkFiles(projectRoot, projectRoot);
}

function walkFiles(projectRoot, dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const abs = path.join(dir, name);
    let st;
    try { st = statSync(abs); } catch { continue; }
    if (st.isDirectory()) out.push(...walkFiles(projectRoot, abs));
    else out.push(toPosix(path.relative(projectRoot, abs)));
  }
  return out;
}

/** Scan files; `{ file, findings }[]` for the files with a finding. */
export function scanFiles(projectRoot, files, cfg) {
  const out = [];
  for (const rel of files) {
    const p = toPosix(rel);
    if (cfg.allow.some((re) => re.test(p))) continue;
    const abs = path.join(projectRoot, p);
    let st;
    try { st = statSync(abs); } catch { continue; }
    if (!st.isFile() || st.size > MAX_SCAN_BYTES) continue;
    const text = readFileSync(abs, "utf8");
    if (text.includes("\u0000")) continue; // binary
    const findings = scanText(text, cfg);
    if (findings.length) out.push({ file: p, findings });
  }
  return out;
}

// ---------------------------------------------------------------------------
// The agent hook
// ---------------------------------------------------------------------------

const WRITE_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
const READ_TOOLS = new Set(["Read", "NotebookRead"]);
// Tools that search or list under a path, filtered by a glob: `Grep` hands
// the matching lines of a `.env` to the model, `Glob` its name.
const SEARCH_TOOLS = new Set(["Grep", "Glob"]);
// The agents' shells: Claude Code on Windows runs `PowerShell`, not `Bash`.
const SHELL_TOOLS = new Set(["Bash", "PowerShell"]);

/** The hook matcher the claude adapter installs: every tool that reads, writes, searches or runs a shell. */
export const CLAUDE_HOOK_MATCHER = [...READ_TOOLS].filter((t) => t !== "NotebookRead")
  .concat([...WRITE_TOOLS], [...SHELL_TOOLS], [...SEARCH_TOOLS]).join("|");

/**
 * A PreToolUse payload from either agent as `{ tool, file, command, content }`.
 * @param {any} payload
 */
// GitHub Copilot runs the hooks in `.claude/settings.json` too (its runtime
// reads them), with its own tool names: `view` reads a file, `create` and
// `edit` write one, all under `path` (change 0410). Read as Claude's, a
// `view` of `.env` went through unchecked.
const COPILOT_TOOLS = new Map([["view", "Read"], ["create", "Write"], ["edit", "Edit"], ["str_replace", "Edit"],
  ["bash", "Bash"], ["powershell", "PowerShell"], ["grep", "Grep"], ["glob", "Glob"]]);

export function readHookPayload(payload) {
  const p = payload ?? {};
  // Copilot's camelCase payload carries `toolName` and `toolArgs`, the
  // arguments as JSON text or an object.
  let args = p.tool_input ?? p.toolArgs ?? {};
  if (typeof args === "string") { try { args = JSON.parse(args); } catch { args = {}; } }
  const event = p.hook_event_name ?? "";
  const named = p.tool_name ?? p.toolName ?? "";
  let tool = COPILOT_TOOLS.get(named) ?? named;
  const copilotFile = COPILOT_TOOLS.has(named) && /^(?:Read|Write|Edit)$/.test(tool) && typeof args?.path === "string";
  const input = copilotFile ? { ...args, file_path: args.file_path ?? args.path, content: args.content ?? args.file_text, new_string: args.new_string ?? args.new_str } : (args ?? {});
  if (!tool && /ShellExecution/i.test(event)) tool = "Bash";
  if (!tool && /ReadFile/i.test(event)) tool = "Read";
  if (!tool && /FileEdit|WriteFile/i.test(event)) tool = "Write";
  const file = input.file_path ?? input.notebook_path ?? p.file_path ?? null;
  const command = input.command ?? p.command ?? null;
  const searchPath = typeof input.path === "string" ? input.path : null;
  const glob = typeof input.glob === "string" ? input.glob : (tool === "Glob" && typeof input.pattern === "string" ? input.pattern : null);
  const content = [input.content, input.new_string, ...(Array.isArray(input.edits) ? input.edits.map((e) => e?.new_string) : [])]
    .filter((x) => typeof x === "string").join("\n");
  return { tool, file, command, content, searchPath, glob };
}

// The words of a shell line that name a file: every token, with quotes and
// redirection marks stripped (`cat ./.env`, `grep K .env`, `cp .env /tmp`).
// Each token is read two ways, because the same backslash means two things:
// an escape in a POSIX shell (`.en\v` is `.env`) and a separator in
// PowerShell (`.\.env`). Quotes inside a word are dropped (`.en""v`).
function commandPaths(command) {
  // `curl -d @.env`, `--data=@.env`, `source .env`: the "@" and the
  // "--flag=" before a path are stripped too; PowerShell's `-Path:.env`
  // carries its value after a colon.
  const out = [];
  for (const raw of String(command).split(/[\s;|&<>()=,`]+/)) {
    const t = raw.replace(/^-[A-Za-z]+:/, "").replace(/["']/g, "").replace(/^@/, "").replace(/^\$\{?[A-Za-z_]\w*\}?/, "");
    if (!t || t.startsWith("-")) continue;
    for (const v of new Set([t.replace(/\\/g, "/"), t.replace(/\\(.)/g, "$1")])) if (v) out.push(v);
  }
  return out;
}

/**
 * Whether a glob names a protected zone. A glob with no literal character in
 * its last segment (`*`, `**\/*`) names every file — a shell's `*` skips the
 * dotfiles, and denying `ls *` or a search of the whole tree would stop
 * ordinary work — so only a glob that spells part of a name is matched
 * against the zones' names (`.e*`, `*.pem`, `**\/.env*`, `.[e]nv`).
 * @param {string} glob
 * @param {{ zones: string[] }} cfg
 */
function globNamesZone(glob, cfg) {
  // A bracket expression (`.[e]nv`) is one character, like `?`.
  const last = (toPosix(glob).split("/").filter(Boolean).pop() ?? "").replace(/\[[^\]]*\]/g, "?");
  // `.*` spells no name either: a regular expression ends that way, and a
  // shell's own `.*` is looked up on disk (change 0397).
  if (!/[^*?.]/.test(last)) return false;
  const re = globToRegExp(last);
  return DEFAULT_ZONES.concat(cfg.zones).some((z) => {
    const name = z.split("/").pop() ?? z;
    return re.test(name) || globToRegExp(name).test(last);
  }) && !ZONE_EXEMPT.test(last);
}

// THE CONTROL ZONE (change 0357). The files that decide what the guard and
// the gates do: the agents' hook settings, the guard's configuration, the
// verify checks, git's hooks and the records the CLI keeps in the git
// directory (runs, receipts, sealed fixtures). An agent stopped by a hook can remove the
// hook with no ill intent — it is solving the block in front of it — so a
// write there is put to the person (`ask`), never decided by the agent.
// Reading them stays free.
const CONTROL_FILES = [".claude/settings.json", ".claude/settings.local.json", ".cursor/hooks.json", ".doctrina/config.json", ".doctrina/verify.json", ".git/hooks/**", ".git/doctrina-*", ".doctrina/changes/*/receipts.json", ".husky/**"];
const CONTROL_RES = CONTROL_FILES.map(globToRegExp);
const HOME_CONTROL = [".claude/settings.json", ".claude/settings.local.json", ".cursor/hooks.json"];
// The programs that only read what they name.
const READERS = /^(?:cat|bat|head|tail|tac|nl|less|more|[ef]?grep|rg|ag|wc|ls|dir|stat|file|diff|cmp|comm|jq|yq|sort|uniq|cut|awk|gawk|column|xxd|od|strings|md5sum|sha\d+sum|type|get-content|gc|get-childitem|select-string|test|\[|\[\[|cd|pushd|which|echo|printf|for)$/;
const GIT_READS = /^(?:diff|show|log|status|blame|grep|ls-files|check-ignore|rev-parse|cat-file|add|commit)$/;
// Programs that take a file or a folder away, or put another in its place.
const REMOVERS = /^(?:rm|rmdir|unlink|shred|del|erase|rd|remove-item|ri|mv|move|move-item|mi|ren|rename|rename-item|ln)$/;
const PLACERS = /^(?:cp|copy|copy-item|cpi|mv|move|move-item|mi|rsync|install|ln)$/;

/** Whether a path, absolute or relative to the project, is in the control zone. */
function controlOf(projectRoot, target, home) {
  const abs = path.isAbsolute(target) ? target : path.resolve(projectRoot, target.replace(/^~(?=\/|$)/, home));
  const homeRel = toPosix(path.relative(home, abs));
  if (!homeRel.startsWith("..") && !path.isAbsolute(homeRel) && HOME_CONTROL.includes(homeRel)) return `~/${homeRel}`;
  const rel = toPosix(path.relative(projectRoot, abs));
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return CONTROL_RES.some((re) => re.test(rel)) ? rel : null;
}

// THE EXIT GATE (change 0360). Up to a push, everything is reversible;
// after it, other people see it. A shell line that leaves the machine — a
// push, a pull request, a release, a package publish, or a command the
// project lists in guard.outbound — is let through when the state is clean:
// no open change, and the last `doctrina verify` passed on the code as it is
// now. Otherwise it is put to the person (`ask`), saying what is missing.
/**
 * What stands between the tree and an outbound action: the open changes, and
 * a verify that has not passed on this code. Empty when the state is clean.
 * @param {string} projectRoot
 * @returns {string[]}
 */
export function outboundBlockers(projectRoot) {
  const missing = [];
  const open = openChangeDirs(projectRoot).map((c) => c.id);
  if (open.length) missing.push(`${open.length === 1 ? "a change is" : `${open.length} changes are`} still open (${open.join(", ")}) — close ${open.length === 1 ? "it" : "them"} first`);
  const config = path.join(projectRoot, ".doctrina", "verify.json");
  if (!existsSync(config)) {
    missing.push("no verify gate is declared (`doctrina verify --init`), so nothing says the code is green");
    return missing;
  }
  const run = lastRun(projectRoot);
  const now = verifyFingerprint(projectRoot, readFileSync(config, "utf8"));
  if (!run) missing.push("`doctrina verify` has not run in this checkout");
  else if (!run.ok) missing.push(`the last \`doctrina verify\` failed (${run.failed.join(", ") || "a check"})`);
  else if (now === null || run.fingerprint !== now) missing.push("the code changed since the last green `doctrina verify` — run it again");
  return missing;
}

/** Whether a folder holds, at any depth, a file that configures the guard or the gates (change 0397). */
function holdsControl(/** @type {string} */ projectRoot, /** @type {string} */ abs, /** @type {string} */ home) {
  const inside = (/** @type {string} */ base, /** @type {string[]} */ files) => {
    const rel = toPosix(path.relative(base, abs));
    if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
    const hit = files.find((f) => {
      const lead = f.slice(0, f.search(/[^/]*[*]|$/)).replace(/\/$/, "");
      const under = rel === "" || f.startsWith(`${rel}/`);
      return under && existsSync(path.join(base, lead));
    });
    return hit ? (rel === "" ? "the project folder" : rel) : null;
  };
  const own = inside(projectRoot, CONTROL_FILES);
  if (own) return own;
  const atHome = inside(home, HOME_CONTROL);
  return atHome ? (atHome === "the project folder" ? "the home folder" : `~/${atHome}`) : null;
}

const UNSEARCHED = new Set([".git", "node_modules", "dist", "build", "target", ".venv", "venv", "vendor", ".next"]);

/** The first file under a folder a test accepts, looking at a bounded number of entries: the hook has to answer fast. */
function firstUnder(/** @type {string} */ abs, /** @type {(abs: string) => boolean} */ accepts, skip = UNSEARCHED) {
  let left = 5000;
  const queue = [abs];
  while (queue.length && left > 0) {
    const dir = /** @type {string} */ (queue.shift());
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (--left < 0) return null;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { if (!skip.has(e.name)) queue.push(full); } else if (accepts(full)) return full;
    }
  }
  return null;
}

/**
 * Decide one tool call: `{ decision, allow, reason, kind, zone }` — `deny`
 * for a protected zone or a secret, `ask` for a write to the control zone
 * (the person answers), `allow` for the rest.
 * @param {string} projectRoot
 * @param {any} payload
 */
export function hookDecision(projectRoot, payload, { home = os.homedir() } = {}) {
  const cfg = guardConfig(projectRoot);
  const { tool, file, command, content, searchPath, glob } = readHookPayload(payload);
  /** @returns {{ decision: "deny" | "ask" | "allow", allow: boolean, reason: string, kind: string, zone: string, note?: string }} */
  const answer = (/** @type {"deny" | "ask"} */ decision, kind, zone, reason) => ({ decision, allow: false, reason, kind, zone });
  const zoneOf = (/** @type {string} */ target) => {
    const abs = path.isAbsolute(target) ? target : path.resolve(projectRoot, target.replace(/^~(?=\/|$)/, home));
    const homeZone = inHomeZone(abs, home);
    if (homeZone) return `~/${homeZone}`;
    const rel = toPosix(path.relative(projectRoot, abs));
    if (!rel.startsWith("..") && !path.isAbsolute(rel) && inZone(rel, cfg)) return rel;
    return null;
  };

  // A data file (guard.data, change 0373): reading it hands real records to
  // the model provider — put to the person, with the synthetic way out.
  const dataOf = (/** @type {string} */ target) => {
    if (cfg.dataRes.length === 0 || /[*?[]/.test(target)) return null;
    const abs = path.isAbsolute(target) ? target : path.resolve(projectRoot, target);
    const rel = toPosix(path.relative(projectRoot, abs));
    return !rel.startsWith("..") && inDataZone(projectRoot, rel, cfg) ? rel : null;
  };
  const dataReason = (/** @type {string} */ rel) => `${rel} holds real records (guard.data) — reading it sends personal data to the model provider; \`doctrina guard fixture ${rel}\` writes a synthetic copy to work from (doctrina guard)`;

  if (typeof command === "string" && command) {
    const secret = scanText(command, cfg).find((f) => f.kind === "secret");
    const found = commandAnswers(projectRoot, command, {
      cfg, home, powershell: tool === "PowerShell", zoneOf, dataOf, dataReason, answer,
    });
    // A refusal wins over a question, and the zone over the rest.
    const first = found.find((a) => a.kind === "zone")
      ?? (secret ? answer("deny", "secret", secret.id, `the command carries a secret (${secret.id}) — read it from the environment instead`) : null)
      ?? found.find((a) => a.decision === "deny") ?? found[0];
    if (first) return first;
  }
  if (typeof file === "string" && file && (READ_TOOLS.has(tool) || WRITE_TOOLS.has(tool))) {
    const zone = zoneOf(file);
    if (zone) return answer("deny", "zone", zone, `${zone} is a protected zone that holds credentials (doctrina guard; add zones in .doctrina/config.json guard.zones)`);
    const data = READ_TOOLS.has(tool) ? dataOf(file) : null;
    if (data) return answer("ask", "data", data, dataReason(data));
    const control = WRITE_TOOLS.has(tool) ? controlOf(projectRoot, file, home) : null;
    if (control) return answer("ask", "control", control, `${control} configures the guard or the gates — a change to it is the person's to approve (doctrina guard)`);
  }
  if (SEARCH_TOOLS.has(tool)) {
    const zone = searchPath ? zoneOf(searchPath) : null;
    if (zone) return answer("deny", "zone", zone, `${zone} is a protected zone that holds credentials — a search there hands its lines to the model (doctrina guard)`);
    if (glob && globNamesZone(glob, cfg)) return answer("deny", "zone", glob, `the search filter ${glob} names a protected zone that holds credentials (doctrina guard; add zones in .doctrina/config.json guard.zones)`);
    let data = searchPath ? dataOf(searchPath) : null;
    // A search in a folder hands over the lines of every file in it.
    if (!data && searchPath && tool === "Grep" && cfg.dataRes.length > 0) {
      const abs = path.resolve(projectRoot, searchPath);
      const hit = abs === path.resolve(projectRoot) ? null : firstUnder(abs, (f) => (!glob || globToRegExp(glob.split("/").pop() ?? glob).test(path.basename(f))) && dataOf(f) !== null);
      data = hit ? dataOf(hit) : null;
    }
    if (data) return answer("ask", "data", data, dataReason(data));
  }
  if ((WRITE_TOOLS.has(tool) || SHELL_TOOLS.has(tool)) && content) {
    const secret = scanText(content, cfg).find((f) => f.kind === "secret");
    if (secret) return answer("deny", "secret", secret.id, `the edit writes a secret (${secret.id}, line ${secret.line}) — reference an environment variable or a secret store instead`);
  }
  // An edit that takes a capability off high risk (change 0395): put to the
  // person. An edit tool says what it takes out; a Write, what is left.
  if (typeof file === "string" && file && WRITE_TOOLS.has(tool)) {
    const rel = toPosix(path.relative(projectRoot, path.isAbsolute(file) ? file : path.resolve(projectRoot, file)));
    const cap = rel.match(/^\.doctrina\/specs\/([^/]+)\/spec\.md$/)?.[1];
    if (cap && workingRiskHigh(projectRoot, cap)) {
      const input = payload?.tool_input ?? {};
      const edits = Array.isArray(input.edits) ? input.edits : [input];
      const lowers = typeof input.content === "string"
        ? !declaresHigh(input.content)
        : edits.some((/** @type {any} */ e) => /risk/i.test(String(e?.old_string ?? "")) && !declaresHigh(String(e?.new_string ?? "")));
      if (lowers) return answer("ask", "risk", cap, `this edit takes ${cap} off Risk: high, and with it the approval of every change that touches it — the person decides (doctrina guard)`);
    }
  }
  // A write inside an open high-risk change whose plan no person has
  // approved yet (change 0366): put to the person.
  if (typeof file === "string" && file && WRITE_TOOLS.has(tool)) {
    const rel = toPosix(path.relative(projectRoot, path.isAbsolute(file) ? file : path.resolve(projectRoot, file)));
    if (!rel.startsWith("..") && !rel.startsWith(".doctrina/")) {
      for (const ch of openChangeDirs(projectRoot)) {
        const st = approvalState(projectRoot, ch.dir);
        if (st.needed && !st.approved && inScope(changeScope(ch.dir), rel)) {
          return answer("ask", "approval", ch.id, `${rel} is in the scope of ${ch.id}, which touches ${st.capabilities.join(", ")} (Risk: high) and has no approved plan — the person approves with \`doctrina change approve ${ch.id}\` (doctrina guard)`);
        }
      }
    }
  }
  // A write outside every open change's cards (change 0358): allowed, and
  // said at the moment it happens — the close says it again.
  if (typeof file === "string" && file && WRITE_TOOLS.has(tool)) {
    const abs = path.isAbsolute(file) ? file : path.resolve(projectRoot, file);
    const rel = toPosix(path.relative(projectRoot, abs));
    const miss = hookScopeMiss(projectRoot, rel);
    if (miss) {
      return { decision: "allow", allow: true, reason: "", kind: "scope", zone: rel,
        note: `${rel} is outside the Files: of the open change${miss.length === 1 ? "" : "s"} ${miss.join(", ")} — if this change writes it, name it in a card or run \`doctrina change scope ${miss[0]} --add ${rel} --reason "<why>"\`; the close lists it` };
    }
  }
  return { decision: "allow", allow: true, reason: "", kind: "", zone: "" };
}

/**
 * Every objection to a shell line, in the order its commands run (change
 * 0397). The line is read as the shell reads it — lib/shell-line.js — so a
 * pattern, a message and the text of a heredoc are not files, and a push
 * inside `sh -c`, behind `git -C` or after `env` is still a push.
 * @param {string} projectRoot
 * @param {string} line
 * @param {{ cfg: ReturnType<typeof guardConfig>, home: string, powershell: boolean,
 *   zoneOf: (t: string) => string | null, dataOf: (t: string) => string | null, dataReason: (rel: string) => string,
 *   answer: (decision: "deny" | "ask", kind: string, zone: string, reason: string) => any }} ctx
 * @returns {any[]}
 */
function commandAnswers(projectRoot, line, ctx) {
  const { cfg, home, zoneOf, dataOf, dataReason, answer } = ctx;
  /** @type {any[]} */
  const out = [];
  const options = guardOptions(projectRoot);
  const extra = Array.isArray(options.outbound) ? options.outbound.map(String) : [];
  const zoneSaid = (/** @type {string} */ zone) => answer("deny", "zone", zone, `the command reads ${zone}, a protected zone that holds credentials — read the value from the environment, or ask the person`);
  const controlSaid = (/** @type {string} */ control) => answer("ask", "control", control, `the command may change ${control}, which configures the guard or the gates — the person decides (doctrina guard)`);
  const sendSaid = (/** @type {string} */ said) => {
    const missing = outboundBlockers(projectRoot);
    if (missing.length) out.push(answer("ask", "outbound", said, `this leaves the machine, and ${missing.join("; ")} — the person decides (doctrina guard)`));
  };
  const at = (/** @type {string} */ base, /** @type {string} */ t) => (path.isAbsolute(t) || /^~(?=\/|$)/.test(t) ? t : path.resolve(base, t));
  // A name read from a folder the line moved to is asked as itself and from there.
  const zoneAt = (/** @type {string} */ base, /** @type {string} */ t) => zoneOf(t) ?? (base === projectRoot ? null : zoneOf(at(base, t)));

  /** The zone, the data file or the control file one word of a command names. */
  const openWord = (/** @type {string} */ base, /** @type {{ raw: string, text: string, quoted: boolean }} */ word, /** @type {boolean} */ looksOnly) => {
    for (const token of commandPaths(word.raw)) {
      if (/[*?[]/.test(token)) {
        if (looksOnly) continue;
        if (globNamesZone(token, cfg)) { out.push(zoneSaid(token)); continue; }
        // `cat .*`: the shell names every dotfile of the folder.
        const last = token.split("/").pop() ?? "";
        if (!word.quoted && /^\.[*?.]+$/.test(last)) {
          const dir = at(base, token.slice(0, token.length - last.length) || ".");
          let names = [];
          try { names = readdirSync(dir); } catch { /* no such folder: the glob names nothing */ }
          const hit = names.filter((n) => n.startsWith(".")).map((n) => zoneOf(path.join(dir, n))).find(Boolean);
          if (hit) out.push(zoneSaid(hit));
        }
        continue;
      }
      const zone = zoneAt(base, token);
      // Asking whether `.env` is there reads nothing; the home's stores stay shut.
      if (zone && !(looksOnly && !zone.startsWith("~/"))) { out.push(zoneSaid(zone)); continue; }
      const data = looksOnly ? null : dataOf(token) ?? (base === projectRoot ? null : dataOf(at(base, token)));
      if (data) out.push(answer("ask", "data", data, dataReason(data)));
    }
  };

  /** Code given to an interpreter: the files its strings name, and the commands they hold. */
  const readCode = (/** @type {string} */ code, /** @type {string} */ base, /** @type {number} */ depth, /** @type {boolean} */ ticks) => {
    const q = ticks ? "'\"`" : "'\"";
    const writes = /write|unlink|remove|rename|move|copy|truncate|append|rmtree|rmSync|rm\(|["'][wax]b?\+?["']/i.test(code);
    for (const m of code.matchAll(new RegExp(`(?<=[${q}])[^${q}\\s]+(?=[${q}])`, "g"))) {
      // A regular expression is not a file name.
      if (/[|(){}^$+]/.test(m[0]) || /\\[a-zA-Z.*]/.test(m[0]) && !/^[\w.]+[\\/]/.test(m[0])) continue;
      openWord(base, { raw: m[0], text: m[0], quoted: true }, false);
      const control = writes ? controlOf(projectRoot, at(base, m[0]), home) : null;
      if (control) out.push(controlSaid(control));
    }
    for (const m of code.matchAll(new RegExp(`(?<=[${q}])([\\w./-]+)\\s[^${q}\\n]*(?=[${q}])`, "g"))) {
      if (COMMANDS.test(m[1])) walk(m[0], base, depth + 1, true);
    }
    // subprocess.run(["git", "push"]): the words one string each.
    const words = [...code.matchAll(/["']([\w./-]+)["']\s*,\s*\[?\s*["']([\w./-]+)["'](?:\s*,\s*["']([\w./-]+)["'])?(?:\s*,\s*["']([\w./-]+)["'])?/g)];
    for (const m of words) if (/^(?:git|gh|npm|pnpm|yarn|doctrina)$/.test(m[1])) walk(m.slice(1).filter(Boolean).join(" "), base, depth + 1, true);
  };

  const walk = (/** @type {string} */ text, /** @type {string} */ from, /** @type {number} */ depth, /** @type {boolean} */ captured, powershell = ctx.powershell) => {
    if (depth > 6) return;
    const commands = parseShell(text, { powershell });
    if (!commands) {
      // A line whose quotes do not close is read the cautious way: every
      // piece of it may be a file, and a push anywhere is a push.
      for (const token of commandPaths(text)) {
        const zone = /[*?[]/.test(token) ? (globNamesZone(token, cfg) ? token : null) : zoneAt(from, token);
        if (zone) out.push(zoneSaid(zone));
        const control = zone ? null : controlOf(projectRoot, token, home);
        if (control) out.push(controlSaid(control));
      }
      if (/\bdoctrina\b[^\n]*\bchange\s+(?:approve|unblock)\b/.test(text)) out.push(decisionSaid(["change", "approve"]));
      if (/\bgit\b[^\n]*\bpush\b|\bgh\s+pr\s+(?:create|merge)\b|\bpublish\b/.test(text)) sendSaid("a push or a publish");
      return;
    }
    let base = from;
    commands.forEach((cmd, n) => {
      const { prog, args, assigns, wrappers, options: wrapped } = programOf(cmd.words);
      // What the output goes to, through the pipe: text given to a shell or to xargs is no longer text.
      const after = [];
      for (let k = n; commands[k]?.piped && commands[k + 1]; k++) after.push(programOf(commands[k + 1].words));
      const toShell = after.some((p) => SHELLS.test(p.prog));
      const toCode = after.some((p) => INTERPRETERS.test(p.prog));
      const used = captured || toShell || toCode || after.some((p) => p.wrappers.includes("xargs") || p.prog === "xargs" || p.prog === "parallel");

      for (const s of cmd.subs) walk(s, base, depth + 1, true, powershell);
      for (const h of cmd.heredocs) {
        if (SHELLS.test(prog) || toShell) walk(h, base, depth + 1, false, powershell);
        else if (INTERPRETERS.test(prog) || toCode) readCode(h, base, depth, /^(?:node|nodejs|bun|deno)$/.test(prog));
        else if (used || wrappers.includes("xargs")) for (const l of h.split(/\s+/)) openWord(base, { raw: l, text: l, quoted: true }, false);
      }
      for (const a of [...assigns, ...wrapped]) openWord(base, a, false);

      const reads = READERS.test(prog) || (prog === "git" && GIT_READS.test(subcommandOf(prog, args).subs[0] ?? "")) || (/^g?sed$/.test(prog) && !args.some((a) => /^-[a-zA-Z]*i|^--in-place/.test(a.text)));
      for (const { op, target } of cmd.redirects) {
        openWord(base, target, false);
        if (op.includes(">") && !/&$/.test(op)) for (const t of commandPaths(target.raw)) { const control = controlOf(projectRoot, at(base, t), home); if (control) out.push(controlSaid(control)); }
      }
      const control = (/** @type {string} */ raw) => {
        if (reads || prog === "") return;
        for (const t of commandPaths(raw)) { const hit = controlOf(projectRoot, at(base, t), home); if (hit) { out.push(controlSaid(hit)); return; } }
      };
      for (const { word, role } of rolesOf(prog, args)) {
        if (role === "shell") walk(word.text, base, depth + 1, captured, /^(?:pwsh|powershell)$/.test(prog) || (powershell && !SHELLS.test(prog)));
        else if (role === "code") readCode(word.text, base, depth, /^(?:node|nodejs|bun|deno)$/.test(prog));
        else if (role === "script") {
          readCode(word.text, base, depth, false);
          // sed's own r and w open the file after them.
          for (const m of word.text.matchAll(/(?:^|[;{}\s\d/$])[rRwW]\s+(\S+)/g)) openWord(base, { raw: m[1], text: m[1], quoted: true }, false);
        } else if (role === "text") {
          if (!used) continue;
          openWord(base, word, false);
          if (toShell || captured) walk(word.text, base, depth + 1, true, powershell);
        } else {
          openWord(base, word, role === "meta" && !used);
          // `git show HEAD:.env` prints the file a revision holds.
          const held = prog === "git" ? word.text.match(/^[^:]+:(?!\/\/)(.+)$/)?.[1] : null;
          if (held) openWord(base, { raw: held, text: held, quoted: true }, false);
          if (role === "meta") continue;
          control(word.raw);
          // A quoted text that starts with a command is one something runs: `ssh host "git push"`.
          if (word.quoted && /\s/.test(word.text) && COMMANDS.test(programOf(parseShell(word.text, { powershell })?.[0]?.words ?? []).prog)) walk(word.text, base, depth + 1, true, powershell);
        }
      }

      // A folder that holds control files, taken away or written over.
      const gitVerb = prog === "git" ? subcommandOf(prog, args) : null;
      const gitMoves = gitVerb && /^(?:rm|mv)$/.test(gitVerb.subs[0] ?? "") && !args.some((a) => a.text === "--cached");
      const finds = prog === "find" && args.some((a, k) => a.text === "-delete" || (/^-(?:exec|execdir|ok)$/.test(a.text) && REMOVERS.test(args[k + 1]?.text ?? "")));
      // A PowerShell path separates with a backslash; on a Linux or macOS
      // host `.\.claude` named no folder until it was read as `./.claude`.
      const named = (gitMoves && gitVerb ? gitVerb.rest : args).filter((a) => !a.text.startsWith("-"))
        .map((a) => (powershell ? a.text.replace(/\\/g, "/") : a.text));
      if (REMOVERS.test(prog) || gitMoves || finds) {
        const moves = /^(?:mv|move|move-item|mi|ln)$/.test(prog) || gitVerb?.subs[0] === "mv";
        for (const t of moves ? named.slice(0, -1) : named) {
          if (/[*?[]/.test(t)) continue;
          const held = holdsControl(projectRoot, at(base, t.replace(/^~(?=\/|$)/, home)), home);
          if (held) out.push(answer("ask", "control", held, `the command may remove ${held}, which holds files that configure the guard or the gates — the person decides (doctrina guard)`));
        }
      }
      if (PLACERS.test(prog) && named.length > 1) {
        const dest = at(base, /** @type {string} */ (named.at(-1)).replace(/^~(?=\/|$)/, home));
        for (const src of named.slice(0, -1)) {
          const placed = path.join(dest, path.basename(src));
          const hit = controlOf(projectRoot, placed, home) ?? (path.basename(src) === "." ? null : holdsControl(projectRoot, placed, home));
          if (hit) out.push(controlSaid(hit));
        }
      }

      // A recursive search prints the lines of every file under the folder,
      // the protected ones too; `rg` and `git grep` skip hidden and ignored files.
      const recursive = (/^[ef]?grep$/.test(prog) && args.some((a) => /^-[a-zA-Z]*[rR]|^--(?:dereference-)?recursive$/.test(a.text)))
        || (/^(?:rg|ag)$/.test(prog) && args.some((a) => /^-[a-tv-z.]*(?:uu|\.)|^--hidden$|^--no-ignore$|^--unrestricted$/.test(a.text)));
      if (recursive) {
        const skips = args.flatMap((a, k) => { const m = a.text.match(/^--exclude(?:-dir)?=(.+)$/); return m ? [m[1]] : /^--exclude(?:-dir)?$/.test(a.text) ? [args[k + 1]?.text ?? ""] : /^!/.test(a.text) ? [a.text.slice(1)] : []; });
        const only = args.flatMap((a, k) => { const m = a.text.match(/^--(?:include|glob)=([^!].*)$/); return m ? [m[1]] : /^(?:-g|--glob)$/.test(a.text) && !args[k + 1]?.text.startsWith("!") ? [args[k + 1]?.text ?? ""] : []; });
        const covers = (/** @type {string[]} */ globs, /** @type {string} */ f) => {
          const rel = toPosix(path.relative(projectRoot, f));
          return globs.some((g) => rel.split("/").some((part) => globToRegExp(g.replace(/\/(?:\*\*)?$/, "").split("/").pop() ?? g).test(part)));
        };
        const opened = rolesOf(prog, args).filter((x) => x.role === "path" && !x.word.text.startsWith("-") && !only.includes(x.word.text)).map((x) => x.word.text);
        for (const t of opened.length ? opened : ["."]) {
          if (/[*?[]/.test(t)) continue;
          const hit = firstUnder(at(base, t), (f) => !covers(skips, f) && (only.length === 0 || covers(only, f)) && (zoneOf(f) !== null || dataOf(f) !== null));
          if (!hit) continue;
          const rel = toPosix(path.relative(projectRoot, hit));
          out.push(answer("ask", zoneOf(hit) ? "zone" : "data", rel, `the search reads every file under ${t}, ${rel} among them, which ${zoneOf(hit) ? "holds credentials" : "holds real records"} — use \`git grep\`, or leave it out with --exclude='${path.basename(hit)}' (doctrina guard)`));
        }
      }

      // What only a person decides (changes 0356, 0366, 0394, 0395).
      const own = doctrinaArgs(prog, args);
      if (own) { const said = decisionOf(own); if (said) out.push(said); }
      if (leavesTheMachine(prog, args)) sendSaid([prog, ...subcommandOf(prog, args).subs].slice(0, 3).join(" "));
      else {
        const plain = [prog, ...args.map((a) => a.text)].join(" ");
        const typed = cmd.words.slice(assigns.length).map((a) => a.text).join(" ");
        if (extra.some((p) => p && (plain.startsWith(p) || typed.startsWith(p)))) sendSaid(typed.split(/\s+/).slice(0, 3).join(" "));
      }
      if (/^(?:cd|pushd|set-location|sl|chdir)$/.test(prog) && args[0] && !args[0].text.startsWith("-")) {
        base = at(base, args[0].text.replace(/^~(?=\/|$)/, home));
      }
    });
  };

  const decisionSaid = (/** @type {string[]} */ own) => answer("deny", "decision", own.slice(0, 3).join(" "), "approving a plan or lifting a stop is a person's decision — tell the person, who runs it in a terminal (doctrina guard)");
  const decisionOf = (/** @type {string[]} */ own) => {
    const [a, b] = own.filter((x) => !x.startsWith("-"));
    if (a === "change" && (b === "approve" || b === "unblock") && !own.includes("--help")) return decisionSaid(own);
    const has = (/** @type {string} */ f) => own.some((x) => x === f || x.startsWith(`${f}=`));
    if (has("--force") && has("--reason") && (a === "close" || (a === "change" && /^(?:archive|apply)$/.test(b ?? "")))) {
      return answer("deny", "decision", "--force --reason", "going past an approval, a review or a stop is a person's decision — tell the person, who runs it in a terminal (doctrina guard)");
    }
    const k = own.findIndex((x) => /^--risk(?:=|$)/.test(x));
    const cap = own.filter((x) => !x.startsWith("-"))[2];
    if (a === "spec" && b === "set" && k >= 0 && /^normal$/i.test(own[k].split("=")[1] ?? own[k + 1] ?? "") && cap && workingRiskHigh(projectRoot, cap)) {
      return answer("deny", "decision", `${cap} --risk normal`, `${cap} is Risk: high, and lowering it is a person's decision — tell the person, who runs it in a terminal (doctrina guard)`);
    }
    return null;
  };

  walk(line, projectRoot, 0, false);
  return out;
}

/** The hook's answer in the format each agent reads; null means "no objection". */
export function hookResponse(agent, decision) {
  const verdict = decision.decision ?? (decision.allow ? "allow" : "deny");
  // An allowed call with a note (a write outside the change's scope): said
  // to the person and to the agent, and left to the agent's own permission
  // flow — no permissionDecision, so nothing is approved on its behalf.
  if (verdict === "allow" && decision.note) {
    const note = `doctrina: ${decision.note}`;
    return agent === "cursor"
      ? { permission: "allow", userMessage: note, agentMessage: note }
      : { systemMessage: note, hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: note } };
  }
  if (agent === "cursor") {
    return verdict === "allow"
      ? { permission: "allow" }
      : { permission: verdict, userMessage: `doctrina guard: ${decision.reason}`, agentMessage: `doctrina guard: ${decision.reason}` };
  }
  return verdict === "allow"
    ? null
    : { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: verdict, permissionDecisionReason: `doctrina guard: ${decision.reason}` } };
}

// THE DENIAL LOG (change 0357): every deny and ask, kept in the git
// directory (a fact about this checkout, never committed) as one JSON line
// — the time, the agent, the tool, the decision, the kind and the zone or
// pattern id. Never a value, a command line or a file's content.
const GUARD_LOG = "doctrina-guard.log";
const LOG_MAX_BYTES = 256 * 1024;

/** Append one decision to the local log; silent when there is no git directory. */
export function logDecision(projectRoot, entry) {
  const dir = gitDirOf(projectRoot);
  if (!dir) return;
  const file = path.join(dir, GUARD_LOG);
  try {
    let size = 0;
    try { size = statSync(file).size; } catch { /* a new log */ }
    // A log past its cap starts again: it is a recent record, not an archive.
    const line = JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n";
    if (size > LOG_MAX_BYTES) writeFileSync(file, line);
    else appendFileSync(file, line);
  } catch { /* a log that cannot be written never blocks the hook */ }
}

/**
 * The logged decisions, newest last.
 * @param {string} projectRoot
 * @returns {Array<{ at: string, agent: string, tool: string, decision: string, kind: string, zone: string }>}
 */
export function readGuardLog(projectRoot) {
  const dir = gitDirOf(projectRoot);
  if (!dir) return [];
  try {
    return readFileSync(path.join(dir, GUARD_LOG), "utf8").split("\n").filter(Boolean).map((l) => {
      try { return JSON.parse(l); } catch { return null; }
    }).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * The hook's door: read the payload on stdin, answer on stdout. A payload it
 * cannot read is allowed — a broken guard must not stop every tool call —
 * unless the project set `guard.mode: "strict"`, where it is denied: read,
 * write or command alike. Either way it says why on stderr.
 * @param {string} agent
 */
export async function runSecretHook(agent) {
  // A guard that throws exits 1, and an agent reads exit 1 from a
  // preToolUse hook as an errored hook: Copilot then denies the call, and
  // every call after it (change 0412, a person's Windows session). The
  // error is put to the person instead, with its message, and the hook
  // answers.
  try {
    return await answerHook(agent);
  } catch (err) {
    const why = `the guard failed before deciding (${String(/** @type {any} */ (err)?.message ?? err).split("\n")[0]}), so nothing checked this call — run \`doctrina doctor\`, and report the message if it repeats`;
    process.stderr.write(`doctrina guard: ${why}\n`);
    process.stdout.write(JSON.stringify(hookResponse(agent, { decision: "ask", allow: false, reason: why })) + "\n");
    return 0;
  }
}

async function answerHook(/** @type {string} */ agent) {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  const root = findRoot(process.cwd());
  const strict = guardOptions(root).mode === "strict";
  let payload = null;
  try {
    payload = JSON.parse(raw || "{}");
  } catch { /* handled below */ }
  const readable = payload && typeof payload === "object" && (payload.tool_name || payload.hook_event_name || payload.toolName);
  if (!readable) {
    if (strict) {
      process.stderr.write("doctrina guard: the hook payload cannot be read — denied (guard.mode is strict)\n");
      logDecision(root, { agent, tool: "?", decision: "deny", kind: "unreadable", zone: "" });
      const res = hookResponse(agent, { decision: "deny", allow: false, reason: "the hook payload cannot be read, and guard.mode is strict" });
      process.stdout.write(JSON.stringify(res) + "\n");
      return 0;
    }
    process.stderr.write("doctrina guard: the hook payload cannot be read — allowed (set guard.mode to \"strict\" to deny)\n");
    if (agent === "cursor") process.stdout.write(JSON.stringify({ permission: "allow" }) + "\n");
    return 0;
  }
  const decision = hookDecision(root, payload);
  if (decision.decision !== "allow") logDecision(root, { agent, tool: readHookPayload(payload).tool || "?", decision: decision.decision, kind: decision.kind, zone: decision.zone });
  const res = hookResponse(agent, decision);
  if (res) process.stdout.write(JSON.stringify(res) + "\n");
  return 0;
}

// The project root: the nearest folder above with `.doctrina/`, else cwd.
function findRoot(start) {
  let dir = path.resolve(start);
  for (;;) {
    if (existsSync(path.join(dir, ".doctrina"))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(start);
    dir = up;
  }
}
