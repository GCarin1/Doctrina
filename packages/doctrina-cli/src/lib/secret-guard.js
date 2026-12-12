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

import path from "node:path";
import os from "node:os";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { gitLines } from "./git.js";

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
  return {
    secret: compile("secret", "secrets"),
    pii: compile("pii", "pii"),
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
function placeholder(value) {
  const body = value.replace(PUBLIC_PREFIX, "");
  if (/EXAMPLE|PLACEHOLDER|REDACTED|CHANGEME|YOUR[_-]/i.test(value)) return true;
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
      for (const { id, re } of cfg[kind]) {
        const m = line.match(re);
        // An e-mail-shaped match inside a credential URL is the credential,
        // already reported as a secret.
        if (m && !secretSpans.some((s) => s.includes(m[0]))) out.push({ kind, id, line: i + 1, excerpt: mask(kind, m[0]) });
      }
    }
  });
  return out;
}

const toPosix = (/** @type {string} */ p) => String(p).split(path.sep).join("/").replace(/\\/g, "/");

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
export function readHookPayload(payload) {
  const p = payload ?? {};
  const input = p.tool_input ?? {};
  const event = p.hook_event_name ?? "";
  let tool = p.tool_name ?? "";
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
function commandPaths(command) {
  // `curl -d @.env`, `--data=@.env`, `source .env`: the "@" and the
  // "--flag=" before a path are stripped too.
  // PowerShell writes `.\\.env` and `-Path:.env`: a backslash is a separator,
  // and a parameter's value after its colon is a word of its own.
  return String(command).split(/[\s;|&<>()=,]+/)
    .map((t) => t.replace(/^-[A-Za-z]+:/, "").replace(/^['"]|['"]$/g, "").replace(/^@/, "").replace(/\\/g, "/"))
    .filter((t) => t && !t.startsWith("-"));
}

/**
 * Whether a glob names a protected zone. A glob with no literal character in
 * its last segment (`*`, `**\/*`) names every file — a shell's `*` skips the
 * dotfiles, and denying `ls *` or a search of the whole tree would stop
 * ordinary work — so only a glob that spells part of a name is matched
 * against the zones' names (`.e*`, `*.pem`, `**\/.env*`).
 * @param {string} glob
 * @param {{ zones: string[] }} cfg
 */
function globNamesZone(glob, cfg) {
  const last = toPosix(glob).split("/").filter(Boolean).pop() ?? "";
  if (!/[^*?]/.test(last)) return false;
  const re = globToRegExp(last);
  return DEFAULT_ZONES.concat(cfg.zones).some((z) => {
    const name = z.split("/").pop() ?? z;
    return re.test(name) || globToRegExp(name).test(last);
  }) && !ZONE_EXEMPT.test(last);
}

/**
 * Decide one tool call: `{ allow, reason }`.
 * @param {string} projectRoot
 * @param {any} payload
 */
export function hookDecision(projectRoot, payload, { home = os.homedir() } = {}) {
  const cfg = guardConfig(projectRoot);
  const { tool, file, command, content, searchPath, glob } = readHookPayload(payload);
  const deny = (reason) => ({ allow: false, reason });
  const zoneOf = (/** @type {string} */ target) => {
    const abs = path.isAbsolute(target) ? target : path.resolve(projectRoot, target.replace(/^~(?=\/|$)/, home));
    const homeZone = inHomeZone(abs, home);
    if (homeZone) return `~/${homeZone}`;
    const rel = toPosix(path.relative(projectRoot, abs));
    if (!rel.startsWith("..") && !path.isAbsolute(rel) && inZone(rel, cfg)) return rel;
    return null;
  };

  if (typeof command === "string" && command) {
    for (const token of commandPaths(command)) {
      // A glob a shell expands (`.e*`) is matched against the zones' names.
      const zone = /[*?]/.test(token) ? (globNamesZone(token, cfg) ? token : null) : zoneOf(token);
      if (zone) return deny(`the command reads ${zone}, a protected zone that holds credentials — read the value from the environment, or ask the person`);
    }
    const secret = scanText(command, cfg).find((f) => f.kind === "secret");
    if (secret) return deny(`the command carries a secret (${secret.id}) — read it from the environment instead`);
  }
  if (typeof file === "string" && file && (READ_TOOLS.has(tool) || WRITE_TOOLS.has(tool))) {
    const zone = zoneOf(file);
    if (zone) return deny(`${zone} is a protected zone that holds credentials (doctrina guard; add zones in .doctrina/config.json guard.zones)`);
  }
  if (SEARCH_TOOLS.has(tool)) {
    const zone = searchPath ? zoneOf(searchPath) : null;
    if (zone) return deny(`${zone} is a protected zone that holds credentials — a search there hands its lines to the model (doctrina guard)`);
    if (glob && globNamesZone(glob, cfg)) return deny(`the search filter ${glob} names a protected zone that holds credentials (doctrina guard; add zones in .doctrina/config.json guard.zones)`);
  }
  if ((WRITE_TOOLS.has(tool) || SHELL_TOOLS.has(tool)) && content) {
    const secret = scanText(content, cfg).find((f) => f.kind === "secret");
    if (secret) return deny(`the edit writes a secret (${secret.id}, line ${secret.line}) — reference an environment variable or a secret store instead`);
  }
  return { allow: true, reason: "" };
}

/** The hook's answer in the format each agent reads; null means "no objection". */
export function hookResponse(agent, decision) {
  if (agent === "cursor") {
    return decision.allow
      ? { permission: "allow" }
      : { permission: "deny", userMessage: `doctrina guard: ${decision.reason}`, agentMessage: `doctrina guard: ${decision.reason}` };
  }
  return decision.allow
    ? null
    : { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: `doctrina guard: ${decision.reason}` } };
}

/**
 * The hook's door: read the payload on stdin, answer on stdout. Fail-open on
 * a payload it cannot read — a broken guard must not stop every tool call —
 * and say why on stderr.
 * @param {string} agent
 */
export async function runSecretHook(agent) {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  let payload;
  try {
    payload = JSON.parse(raw || "{}");
  } catch {
    process.stderr.write("doctrina guard: the hook payload is not JSON — allowed\n");
    if (agent === "cursor") process.stdout.write(JSON.stringify({ permission: "allow" }) + "\n");
    return 0;
  }
  const root = findRoot(process.cwd());
  const decision = hookDecision(root, payload);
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
