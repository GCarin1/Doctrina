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
  if (!/[^*?]/.test(last)) return false;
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
// The first word of a shell segment that only reads what it names.
const READ_VERBS = /^(?:cat|head|tail|less|more|grep|rg|egrep|wc|ls|stat|file|diff|jq|bat|type|get-content|gc|select-string|test|\[|git(?:\s+(?:diff|show|log|status|blame))?)$/i;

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
const OUTBOUND = /^(?:git\s+push|gh\s+(?:pr\s+(?:create|merge)|release\s+create)|(?:npm|pnpm)\s+publish|yarn\s+(?:npm\s+)?publish)\b/i;

/** Whether a shell segment leaves the machine (built-in, or the project's guard.outbound prefixes). */
function outbound(/** @type {string} */ segment, /** @type {string[]} */ extra) {
  const words = segment.trim().replace(/^(?:[A-Za-z_]\w*=\S*\s+)+/, "");
  return OUTBOUND.test(words) || extra.some((p) => p && words.startsWith(p));
}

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
    for (const token of commandPaths(command)) {
      // A glob a shell expands (`.e*`) is matched against the zones' names.
      const zone = /[*?[]/.test(token) ? (globNamesZone(token, cfg) ? token : null) : zoneOf(token);
      if (zone) return answer("deny", "zone", zone, `the command reads ${zone}, a protected zone that holds credentials — read the value from the environment, or ask the person`);
    }
    const secret = scanText(command, cfg).find((f) => f.kind === "secret");
    if (secret) return answer("deny", "secret", secret.id, `the command carries a secret (${secret.id}) — read it from the environment instead`);
    for (const token of commandPaths(command)) {
      const data = dataOf(token);
      if (data) return answer("ask", "data", data, dataReason(data));
    }
    // A person's decision is not the agent's to take (changes 0356, 0366):
    // approving a high-risk plan or lifting a stop, run by the agent, is denied.
    for (const segment of String(command).split(/&&|\|\||[;|\n]/)) {
      if (/\b(?:doctrina|index\.js)\b[^\n]*\bchange\s+(?:approve|unblock)\b/.test(segment)) {
        return answer("deny", "decision", segment.trim().split(/\s+/).slice(-3).join(" "), "approving a plan or lifting a stop is a person's decision — tell the person, who runs it in a terminal (doctrina guard)");
      }
    }
    // So is taking a capability off high risk (change 0395).
    for (const segment of String(command).split(/&&|\|\||[;|\n]/)) {
      const m = segment.match(/\b(?:doctrina|index\.js)\b[^\n]*\bspec\s+set\s+([a-z][a-z0-9-]*)\b[^\n]*--risk[=\s]+["']?normal\b/i);
      if (m && workingRiskHigh(projectRoot, m[1])) return answer("deny", "decision", `${m[1]} --risk normal`, `${m[1]} is Risk: high, and lowering it is a person's decision — tell the person, who runs it in a terminal (doctrina guard)`);
    }
    // An exception to a person's decision is a person's too (change 0394).
    for (const segment of String(command).split(/&&|\|\||[;|\n]/)) {
      if (/\b(?:doctrina|index\.js)\b[^\n]*\b(?:close|change\s+(?:archive|apply))\b/.test(segment) && /\s--force\b/.test(segment) && /\s--reason\b/.test(segment)) {
        return answer("deny", "decision", "--force --reason", "going past an approval, a review or a stop is a person's decision — tell the person, who runs it in a terminal (doctrina guard)");
      }
    }
    // A segment that leaves the machine (change 0360).
    const extra = Array.isArray(guardOptions(projectRoot).outbound) ? guardOptions(projectRoot).outbound.map(String) : [];
    for (const segment of String(command).split(/&&|\|\||[;|\n]/)) {
      if (!outbound(segment, extra)) continue;
      const missing = outboundBlockers(projectRoot);
      if (missing.length) return answer("ask", "outbound", segment.trim().split(/\s+/).slice(0, 3).join(" "), `this leaves the machine, and ${missing.join("; ")} — the person decides (doctrina guard)`);
    }
    // A segment that names a control file with anything but a read verb.
    for (const segment of String(command).split(/&&|\|\||[;|\n]/)) {
      const words = segment.trim().split(/\s+/);
      const verb = /^git$/i.test(words[0] ?? "") ? `git ${words[1] ?? ""}`.trim() : (words[0] ?? "");
      const writes = /[^<]>/.test(` ${segment}`) || !READ_VERBS.test(verb);
      if (!writes) continue;
      for (const token of commandPaths(segment)) {
        const control = controlOf(projectRoot, token, home);
        if (control) return answer("ask", "control", control, `the command may change ${control}, which configures the guard or the gates — the person decides (doctrina guard)`);
      }
    }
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
    const data = searchPath ? dataOf(searchPath) : null;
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
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  const root = findRoot(process.cwd());
  const strict = guardOptions(root).mode === "strict";
  let payload = null;
  try {
    payload = JSON.parse(raw || "{}");
  } catch { /* handled below */ }
  const readable = payload && typeof payload === "object" && (payload.tool_name || payload.hook_event_name);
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
