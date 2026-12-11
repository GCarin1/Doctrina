// @ts-check
// The guard (change 0203).
//
// Three questions, asked of text, of files, and of an agent's next tool call:
//
//   1. Does it carry a SECRET?  A private key, a cloud or chat token, a
//      password assigned in code. An error: it must not be written, sent or
//      committed.
//   2. Does it carry PERSONAL DATA or a PERSONAL PATH?  An e-mail address, a
//      home directory with a user name in it. A warning: often legitimate,
//      never something to publish by accident.
//   3. Is it a PROTECTED ZONE, or outside what a human agreed to?  Paths the
//      project lists in config `guard.zones` are not read or written by an
//      agent; in a change whose Mode is plan or bounded, a write outside its
//      scope and a command outside its `commands:` are refused; and the
//      human acts — approve, unblock, waive — are never run by an agent.
//
// The built-in patterns are generic; a project adds its own in
// `.doctrina/config.json` under `guard` (`secrets`, `pii`, `paths`: regex
// strings; `allow`: globs never scanned; `zones`: protected globs).

import path from "node:path";
import { readdirSync, statSync } from "node:fs";
import { isDir, isFile, read } from "./fs-ops.js";
import { gitLines } from "./git.js";
import { loadOptions } from "./config.js";
import { globToRegExp, mayWrite, parseMode, parseScope } from "./governance.js";

const BUILTIN = {
  secret: [
    ["private-key", /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/],
    ["aws-access-key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
    ["github-token", /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/],
    ["slack-token", /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
    ["jwt", /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
    ["assigned-secret", /\b(?:password|passwd|pwd|secret|api[_-]?key|access[_-]?token|client[_-]?secret)\b["']?\s*[:=]\s*["'][^"'\s<>{}$]{8,}["']/i],
  ],
  pii: [
    ["email", /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/],
  ],
  path: [
    ["home-path", /(?:\b[A-Za-z]:[\\/]+Users[\\/]+(?!Public\b|Default\b|<)[^\\/\s"'`<>]+|\/(?:home|Users)\/(?!<)[A-Za-z][\w.-]*\/)/],
  ],
};

// Files larger than this are not scanned: generated bundles, lockfiles and
// fixtures, where a regex pass costs more than it finds.
const MAX_SCAN_BYTES = 1024 * 1024;
const SKIP_DIRS = new Set([".git", "node_modules", "dist", "build", "coverage", ".next", "target", "vendor"]);

/** The project's guard configuration, compiled. Bad regexes become errors. */
export function guardConfig(projectRoot) {
  const opts = loadOptions(projectRoot);
  const g = opts.guard ?? {};
  const errors = [];
  const compile = (kind) => {
    const extra = Array.isArray(g[kind === "secret" ? "secrets" : kind]) ? g[kind === "secret" ? "secrets" : kind] : [];
    const out = BUILTIN[kind].map(([id, re]) => ({ id, re }));
    extra.forEach((src, i) => {
      try {
        out.push({ id: `${kind}-config-${i + 1}`, re: new RegExp(String(src)) });
      } catch (e) {
        errors.push(`config guard.${kind === "secret" ? "secrets" : kind}[${i}] is not a valid regular expression: ${/** @type {Error} */ (e).message}`);
      }
    });
    return out;
  };
  const globs = (key) => (Array.isArray(g[key]) ? g[key].map(String) : []);
  return {
    secret: compile("secret"),
    pii: compile("pii"),
    path: compile("path"),
    allow: globs("allow").map(globToRegExp),
    zones: globs("zones"),
    zoneRes: globs("zones").map(globToRegExp),
    errors,
  };
}

/**
 * Findings in one text: `{ kind: "secret"|"pii"|"path", id, line, excerpt }`.
 * The excerpt is masked — a scan report must not become the leak.
 */
export function scanText(text, cfg) {
  const out = [];
  const lines = String(text ?? "").split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const kind of /** @type {const} */ (["secret", "pii", "path"])) {
      for (const { id, re } of cfg[kind]) {
        const m = line.match(re);
        if (m) out.push({ kind, id, line: i + 1, excerpt: mask(m[0]) });
      }
    }
  });
  return out;
}

const mask = (s) => (s.length <= 6 ? "*".repeat(s.length) : `${s.slice(0, 4)}${"*".repeat(Math.min(12, s.length - 4))}`);

/** Whether a repository-relative path is in a protected zone. */
export function inZone(relPath, cfg) {
  const p = toPosix(relPath);
  return cfg.zoneRes.some((re) => re.test(p));
}

/** The files a `guard scan` reads: tracked and unignored, or a walk outside git. */
export function scanTargets(projectRoot, explicit = []) {
  if (explicit.length) {
    const files = [];
    for (const e of explicit) {
      const abs = path.resolve(projectRoot, e);
      if (isFile(abs)) files.push(toPosix(path.relative(projectRoot, abs)));
      else if (isDir(abs)) files.push(...walkFiles(projectRoot, abs));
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
    if (isDir(abs)) out.push(...walkFiles(projectRoot, abs));
    else out.push(toPosix(path.relative(projectRoot, abs)));
  }
  return out;
}

/** Scan files; returns `{ file, findings }[]` for files with a finding. */
export function scanFiles(projectRoot, files, cfg) {
  const out = [];
  for (const rel of files) {
    const p = toPosix(rel);
    if (cfg.allow.some((re) => re.test(p))) continue;
    const abs = path.join(projectRoot, p);
    if (!isFile(abs)) continue;
    let size = 0;
    try { size = statSync(abs).size; } catch { continue; }
    if (size > MAX_SCAN_BYTES) continue;
    const text = read(abs);
    if (text.includes("\u0000")) continue; // binary
    const findings = scanText(text, cfg);
    if (findings.length) out.push({ file: p, findings });
  }
  return out;
}

// ---------------------------------------------------------------------------
// The agent hook
// ---------------------------------------------------------------------------

const HUMAN_ACT = /\bdoctrina(?:\.js)?\s+change\s+(approve|unblock|waive)\b/;
const WRITE_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
// Commands a bounded change may always run: they read, they do not change.
const READ_ONLY_COMMANDS = [/^doctrina\b/, /^git\s+(status|diff|log|show|blame)\b/, /^(ls|pwd|cat|head|tail|grep|rg|find|wc|echo)\b/];

/** The governed open changes: their mode and scope, for plan and bounded only. */
function governedChanges(projectRoot) {
  const dir = path.join(projectRoot, ".doctrina", "changes");
  if (!isDir(dir)) return [];
  const out = [];
  for (const id of readdirSync(dir)) {
    if (id === "archive") continue;
    const proposal = path.join(dir, id, "proposal.md");
    if (!isFile(proposal)) continue;
    const text = read(proposal);
    const { mode } = parseMode(text);
    if (mode === "plan" || mode === "bounded") out.push({ id, mode, scope: parseScope(text) });
  }
  return out;
}

/**
 * Normalise a PreToolUse payload from either agent into
 * `{ tool, file, command, content }`.
 */
export function readHookPayload(payload) {
  const p = payload ?? {};
  const input = p.tool_input ?? {};
  const event = p.hook_event_name ?? "";
  let tool = p.tool_name ?? "";
  if (!tool && /ShellExecution/i.test(event)) tool = "Bash";
  if (!tool && /ReadFile/i.test(event)) tool = "Read";
  if (!tool && /FileEdit|WriteFile/i.test(event)) tool = "Write";
  const file = input.file_path ?? input.notebook_path ?? input.path ?? p.file_path ?? null;
  const command = input.command ?? p.command ?? null;
  const content = [input.content, input.new_string, ...(Array.isArray(input.edits) ? input.edits.map((e) => e?.new_string) : [])]
    .filter((x) => typeof x === "string").join("\n");
  return { tool, file, command, content };
}

/**
 * Decide one tool call. Returns `{ allow: boolean, reason: string }`.
 * @param {string} projectRoot
 * @param {any} payload
 */
export function hookDecision(projectRoot, payload) {
  const cfg = guardConfig(projectRoot);
  const { tool, file, command, content } = readHookPayload(payload);
  const rel = file ? relativeTo(projectRoot, file) : null;
  const deny = (reason) => ({ allow: false, reason });

  if (typeof command === "string" && command) {
    const human = command.match(HUMAN_ACT);
    if (human) return deny(`\`doctrina change ${human[1]}\` is a human act — ask the person to run it in their terminal`);
    for (const z of cfg.zones) {
      const prefix = z.split(/[*?{[]/)[0];
      if (prefix.length >= 3 && command.includes(prefix)) return deny(`the command touches the protected zone ${z}`);
    }
    const secret = scanText(command, cfg).find((f) => f.kind === "secret");
    if (secret) return deny(`the command carries a secret (${secret.id}) — read it from the environment instead`);
    const bounded = governedChanges(projectRoot).filter((g) => g.mode === "bounded" && g.scope.commands.length);
    if (bounded.length) {
      const cmd = command.trim();
      const allowed = READ_ONLY_COMMANDS.some((re) => re.test(cmd)) ||
        bounded.some((g) => g.scope.commands.some((c) => cmd === c || cmd.startsWith(`${c} `)));
      if (!allowed) return deny(`the command is outside the approved scope of ${bounded.map((g) => g.id).join(", ")} (commands: ${bounded.flatMap((g) => g.scope.commands).join(", ")})`);
    }
  }
  if (rel !== null && rel !== undefined && inZone(rel, cfg)) {
    return deny(`${rel} is in a protected zone (config guard.zones)`);
  }
  if (WRITE_TOOLS.has(tool) && rel) {
    const governed = governedChanges(projectRoot);
    if (governed.length && !governed.some((g) => mayWrite(g.mode, g.scope, rel))) {
      return deny(`${rel} is outside what ${governed.map((g) => `${g.id} (${g.mode})`).join(", ")} may write`);
    }
  }
  if ((WRITE_TOOLS.has(tool) || tool === "Bash") && content) {
    const secret = scanText(content, cfg).find((f) => f.kind === "secret");
    if (secret) return deny(`the edit writes a secret (${secret.id}, line ${secret.line}) — reference an environment variable or a secret store instead`);
  }
  return { allow: true, reason: "" };
}

/** The hook's answer in the format each agent reads. */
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

function relativeTo(projectRoot, file) {
  const abs = path.isAbsolute(file) ? file : path.resolve(projectRoot, file);
  const rel = path.relative(projectRoot, abs);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return toPosix(rel);
}

const toPosix = (p) => String(p).split(path.sep).join("/").replace(/\\/g, "/");
