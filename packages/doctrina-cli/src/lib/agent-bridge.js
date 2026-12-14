// @ts-check
import process from "node:process";
import path from "node:path";
import { createHash } from "node:crypto";
import { accessSync, chmodSync, constants, mkdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import { isDir, isFile, read } from "./fs-ops.js";
import { doctrinaHome } from "./workspace-locate.js";

// THE AGENT THE CONSOLE TALKS TO (change 0257, ADR 0032).
//
// The CLI never calls a model (ADR 0005) and still does not. What a human
// types into the console as a request goes to the AI agent they already
// use, through that agent's own non-interactive mode: the same binary, the
// same account, the same rules and hooks the IDE session reads. Doctrina
// starts it with the prompt, relays what it prints, and remembers the
// session id so the next prompt continues the conversation.
//
// It is the same agent, not the same window: there is no public door into a
// chat pane that is already open in an IDE, so the console's conversation
// is its own session of that agent, in the same repository.
//
// Each agent is described by what its documentation states: the binary, how
// a prompt is passed, the output it streams, how a session resumes. Nothing
// here widens what the agent may do. No flag that skips its approvals is
// ever passed; the person adds flags of their own in DOCTRINA_AGENT_ARGS.

/**
 * @typedef {{ type: "session", id: string }
 *   | { type: "text", text: string }
 *   | { type: "tool", name: string, detail: string }
 *   | { type: "result", ok: boolean, turns: number | null, ms: number | null, denials: string[], rules?: string[], error: string,
 *       usage?: { model: string | null, input: number, output: number, cacheRead: number, cacheWrite: number, costUsd: number | null } }
 *   | { type: "model", name: string }
 *   | { type: "raw", text: string }} AgentEvent
 */

/**
 * @typedef {{
 *   id: string, label: string, bins: string[], exercised: boolean,
 *   stdin: boolean,
 *   about: string,
 *   model: string[] | null,
 *   models: string[],
 *   listing: string,
 *   custom?: boolean,
 *   args: (prompt: string, opts: { session: string | null, extra: string[], allowed?: string[] }) => string[],
 *   allows?: boolean | string[],
 *   parse: (line: string) => AgentEvent[],
 * }} AgentSpec
 *
 * `about` says which product the binary belongs to; `model` is how a model
 * is named on its command line (`{model}` is replaced), or null when it
 * takes none; `models` are names it is known to accept — examples for the
 * list `/model` completes from, never a limit on what may be typed;
 * `listing` is how the agent itself shows the models an account has.
 * `allows` says the agent takes the calls a person approved in the console
 * on its command line (`allowed`), as Claude Code and Copilot do — or, as a
 * list, the only approvals it takes (Cursor: `trust`).
 */

const clip = (/** @type {unknown} */ v, n = 160) => {
  const s = String(v ?? "").replace(/\s+/g, " ").trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

/** One line that says what a tool call does, from its input. */
function toolDetail(input) {
  if (input === null || typeof input !== "object") return clip(input);
  const o = /** @type {Record<string, unknown>} */ (input);
  for (const key of ["command", "file_path", "path", "pattern", "url", "query", "description", "prompt"]) {
    if (typeof o[key] === "string" && o[key] !== "") return clip(o[key]);
  }
  const first = Object.values(o).find((v) => typeof v === "string" && v !== "");
  return first ? clip(first) : "";
}

function json(line) {
  const text = line.trim();
  if (!text.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

const rawOf = (/** @type {string} */ line) => (line.trim() === "" ? [] : [{ type: /** @type {const} */ ("raw"), text: line.replace(/\s+$/, "") }]);

/** Claude Code's and Cursor's `stream-json`: one event per line. */
function parseStreamJson(line) {
  const e = json(line);
  if (!e) return rawOf(line);
  /** @type {AgentEvent[]} */
  const out = [];
  if (e.type === "system" && e.subtype === "init" && typeof e.session_id === "string") {
    out.push({ type: "session", id: e.session_id });
    // The model the agent says it is running: shown, never assumed.
    if (typeof e.model === "string" && e.model !== "") out.push({ type: "model", name: e.model });
  } else if (e.type === "assistant") {
    for (const part of Array.isArray(e.message?.content) ? e.message.content : []) {
      if (part?.type === "text" && typeof part.text === "string" && part.text.trim() !== "") out.push({ type: "text", text: part.text });
      else if (part?.type === "tool_use") out.push({ type: "tool", name: String(part.name ?? "tool"), detail: toolDetail(part.input) });
    }
  } else if (e.type === "tool_call" && e.subtype === "started") {
    // Cursor names the tool by the key it nests the call under.
    const call = e.tool_call && typeof e.tool_call === "object" ? e.tool_call : {};
    const key = Object.keys(call)[0] ?? "tool";
    const body = call[key] ?? {};
    const name = key === "function" ? String(body.name ?? "tool") : key.replace(/ToolCall$/, "").replace(/^./, (ch) => ch.toUpperCase());
    out.push({ type: "tool", name, detail: toolDetail(key === "function" ? body.arguments : body.args) });
  } else if (e.type === "result") {
    if (typeof e.session_id === "string") out.push({ type: "session", id: e.session_id });
    const refused = Array.isArray(e.permission_denials) ? e.permission_denials : [];
    const denials = refused.map((/** @type {any} */ d) => `${d?.tool_name ?? "tool"}(${toolDetail(d?.tool_input)})`);
    // The rule that would let each one through, as Claude Code writes its
    // permission rules: what a person approves with /allow (change 0265).
    const rules = refused.map((/** @type {any} */ d) => permissionRule(d?.tool_name, d?.tool_input)).filter(Boolean);
    const ok = e.is_error !== true && (e.subtype === undefined || e.subtype === "success");
    // What the turn consumed (change 0364): numbers only, for `metrics
    // --cost` when the project records cost. The model is the first key of
    // modelUsage when the event names one.
    const model = e.modelUsage && typeof e.modelUsage === "object" ? Object.keys(e.modelUsage)[0] ?? null : null;
    out.push({
      type: "result", ok,
      ...(e.usage ? { usage: { model, input: e.usage.input_tokens ?? 0, output: e.usage.output_tokens ?? 0, cacheRead: e.usage.cache_read_input_tokens ?? 0, cacheWrite: e.usage.cache_creation_input_tokens ?? 0, costUsd: typeof e.total_cost_usd === "number" ? e.total_cost_usd : null } } : {}),
      turns: typeof e.num_turns === "number" ? e.num_turns : null,
      ms: typeof e.duration_ms === "number" ? e.duration_ms : null,
      denials: [...new Set(denials)],
      rules: [...new Set(rules)],
      error: ok ? "" : clip(e.result ?? e.subtype ?? "the agent reported an error", 300),
    });
  }
  return out;
}

/** `codex exec --json`: JSON Lines of thread, turn and item events. */
function parseCodex(line) {
  const e = json(line);
  if (!e) return rawOf(line);
  /** @type {AgentEvent[]} */
  const out = [];
  if (e.type === "thread.started" && typeof e.thread_id === "string") out.push({ type: "session", id: e.thread_id });
  else if (e.type === "item.completed" && e.item && typeof e.item === "object") {
    const kind = String(e.item.type ?? "");
    if (/agent_?message/i.test(kind) && typeof e.item.text === "string") out.push({ type: "text", text: e.item.text });
    else if (/command/i.test(kind)) out.push({ type: "tool", name: "Shell", detail: clip(e.item.command) });
    else if (/file/i.test(kind)) out.push({ type: "tool", name: "Edit", detail: toolDetail(e.item) });
  } else if (e.type === "turn.completed") {
    const u = e.usage;
    out.push({ type: "result", ok: true, turns: null, ms: null, denials: [], error: "",
      ...(u ? { usage: { model: null, input: u.input_tokens ?? 0, output: u.output_tokens ?? 0, cacheRead: u.cached_input_tokens ?? 0, cacheWrite: 0, costUsd: null } } : {}) });
  }
  else if (e.type === "turn.failed" || e.type === "error") {
    out.push({ type: "result", ok: false, turns: null, ms: null, denials: [], error: clip(e.error?.message ?? e.message ?? "the agent reported an error", 300) });
  }
  return out;
}

/**
 * The approval Cursor asks for before it runs in a folder: Workspace Trust.
 * In print mode it cannot ask, so it exits 1 and advises `--trust`,
 * `--yolo` or `-f` (change 0270). Only `--trust` is the person's answer to
 * that question; `--yolo` and `-f` run every command unasked, and the
 * console never passes them.
 */
export const TRUST_RULE = "trust";
const TRUST_ADVICE = /\bPass --trust\b/;

/** True when an agent's output is Cursor refusing an untrusted folder. */
export const isTrustRefusal = (/** @type {string} */ text) => TRUST_ADVICE.test(text) || /Workspace Trust Required/i.test(text);

/**
 * Cursor's stream-json, with its refusal of an untrusted folder read as a
 * refused approval: `/allow` trusts the folder, never its `--yolo` advice.
 * @param {string} line
 * @returns {AgentEvent[]}
 */
function parseCursor(line) {
  if (!json(line) && TRUST_ADVICE.test(line)) {
    return [{ type: "result", ok: false, turns: null, ms: null, denials: [], rules: [TRUST_RULE], error: "Cursor runs only in a folder you trust" }];
  }
  return parseStreamJson(line);
}

/** Plain text: every line is something the agent said. */
const parseText = (/** @type {string} */ line) => (line.trim() === "" ? [] : [{ type: /** @type {const} */ ("text"), text: line.replace(/\s+$/, "") }]);

/**
 * The permission rule that lets a refused call through, in Claude Code's
 * grammar: the exact command for Bash, the domain for WebFetch, the tool's
 * name otherwise. An exact command, not a prefix: approving `npm test` does
 * not approve `npm publish`.
 * @param {unknown} tool
 * @param {any} input
 */
export function permissionRule(tool, input) {
  const name = typeof tool === "string" && tool.trim() !== "" ? tool.trim() : "";
  if (!name) return "";
  if (name === "Bash" && typeof input?.command === "string" && input.command.trim() !== "") return `Bash(${input.command.trim()})`;
  if (name === "WebFetch" && typeof input?.url === "string") {
    try {
      return `WebFetch(domain:${new URL(input.url).hostname})`;
    } catch {
      return name;
    }
  }
  return name;
}

/** @type {AgentSpec[]} */
export const AGENTS = [
  { id: "claude", label: "Claude Code", bins: ["claude"], exercised: true, stdin: true,
    about: "also what the Claude extensions for VS Code and JetBrains run",
    model: ["--model", "{model}"], models: ["opus", "sonnet", "haiku"], listing: "`/model` inside `claude`",
    // The prompt goes in on stdin: no length limit, and nothing a person
    // typed is ever an argument. Edits are accepted and `doctrina` may run —
    // the cycle needs both; every other command still asks, which in print
    // mode means it is refused and reported.
    // A call the person approved from the console (/allow) is one more
    // allowed rule — never a mode that skips the approvals (change 0265).
    args: (_prompt, { session, extra, allowed = [] }) => ["-p", "--output-format", "stream-json", "--verbose",
      "--permission-mode", "acceptEdits", "--allowedTools", "Bash(doctrina:*)", ...allowed,
      ...(session ? ["--resume", session] : []), ...extra],
    allows: true,
    parse: parseStreamJson },
  { id: "cursor", label: "Cursor", bins: ["cursor-agent", "agent"], exercised: false, stdin: false,
    about: "the agent of the Cursor IDE",
    model: ["--model", "{model}"], models: [], listing: "`agent models`",
    // A folder the person trusted from the console (/allow trust) is passed
    // as `--trust`: Cursor's own answer to its Workspace Trust question.
    // Never `--yolo`/`-f`, which skip every approval (change 0270).
    args: (prompt, { session, extra, allowed = [] }) => ["-p", "--output-format", "stream-json",
      ...(allowed.includes(TRUST_RULE) ? ["--trust"] : []),
      ...(session ? ["--resume", session] : []), ...extra, prompt],
    allows: [TRUST_RULE],
    parse: parseCursor },
  { id: "copilot", label: "GitHub Copilot", bins: ["copilot"], exercised: false, stdin: false,
    about: "the agent of GitHub Copilot, as in VS Code",
    model: ["--model={model}"], models: [], listing: "`/model` inside `copilot`",
    // Its programmatic mode documents no session to resume: each request
    // starts a conversation. It may write files and run `doctrina`.
    args: (prompt, { extra, allowed = [] }) => ["-p", prompt, "-s", `--allow-tool=${["write", "shell(doctrina:*)", ...allowed].join(", ")}`, ...extra],
    allows: true,
    parse: parseText },
  { id: "codex", label: "Codex", bins: ["codex"], exercised: false, stdin: false,
    about: "also what the Codex extension for VS Code runs",
    model: ["--model", "{model}"], models: [], listing: "`codex debug models`",
    args: (prompt, { session, extra }) => ["exec", ...(session ? ["resume", session] : []),
      "--json", "--sandbox", "workspace-write", ...extra, prompt],
    parse: parseCodex },
  { id: "gemini", label: "Gemini CLI", bins: ["gemini"], exercised: false, stdin: true,
    about: "also behind Gemini Code Assist in VS Code",
    model: ["--model", "{model}"], models: ["auto", "pro", "flash", "flash-lite"], listing: "`/model` inside `gemini`",
    // Plain text out carries no session id, so each request starts a conversation.
    args: (_prompt, { extra }) => ["--approval-mode", "auto_edit", ...extra],
    parse: parseText },
  { id: "opencode", label: "opencode", bins: ["opencode"], exercised: false, stdin: false,
    about: "",
    // Only `opencode run "<prompt>"` is on the page Doctrina was built from:
    // a model goes in DOCTRINA_AGENT_ARGS, as that CLI names it.
    model: null, models: [], listing: "",
    args: (prompt, { extra }) => ["run", ...extra, prompt],
    parse: parseText },
];

// AN AGENT OF THE PERSON'S OWN (change 0258).
//
// The catalog above is the agents Doctrina knows how to start. A person who
// uses another — or a wrapper of their own — declares it once, in
// `$DOCTRINA_HOME/agents.json`, as the command line they would type:
//
//   { "agents": [ { "id": "mine", "label": "My agent", "command": "mycli",
//       "args": ["run", "{prompt}"], "model": ["--model", "{model}"],
//       "resume": ["--session", "{session}"], "models": ["small", "large"] } ] }
//
// `{prompt}` is where the request goes; with no `{prompt}` it goes in on
// stdin. Its output is read as plain text, or as `stream-json` when
// `"output"` says so. It is the person's file, never the project's.
export const CUSTOM_AGENTS_FILE = "agents.json";

const isStrings = (/** @type {unknown} */ v) => Array.isArray(v) && v.every((x) => typeof x === "string");

/**
 * The agents `$DOCTRINA_HOME/agents.json` declares, and what is wrong with it.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {{ specs: AgentSpec[], errors: string[] }}
 */
export function customAgents(env = process.env) {
  const file = path.join(doctrinaHome(env), CUSTOM_AGENTS_FILE);
  /** @type {AgentSpec[]} */
  const specs = [];
  /** @type {string[]} */
  const errors = [];
  if (!isFile(file)) return { specs, errors };
  let data;
  try {
    data = JSON.parse(read(file));
  } catch (err) {
    return { specs, errors: [`${file} is not valid JSON: ${/** @type {Error} */ (err).message}`] };
  }
  const list = Array.isArray(data?.agents) ? data.agents : null;
  if (!list) return { specs, errors: [`${file}: expected { "agents": [ … ] }`] };
  list.forEach((/** @type {any} */ a, /** @type {number} */ i) => {
    const where = `${file}: agents[${i}]`;
    if (!a || typeof a !== "object") return errors.push(`${where} is not an object`);
    if (typeof a.id !== "string" || !/^[a-z][a-z0-9-]*$/.test(a.id)) return errors.push(`${where}.id must be lowercase letters, digits and hyphens`);
    if (AGENTS.some((b) => b.id === a.id) || specs.some((b) => b.id === a.id)) return errors.push(`${where}.id "${a.id}" is already an agent`);
    if (typeof a.command !== "string" || a.command.trim() === "") return errors.push(`${where}.command names the binary to run`);
    for (const key of ["args", "model", "resume", "models"]) {
      if (a[key] !== undefined && !isStrings(a[key])) return errors.push(`${where}.${key} must be an array of strings`);
    }
    /** @type {string[]} */
    const args = a.args ?? [];
    /** @type {string[]} */
    const resume = a.resume ?? [];
    const inArgs = args.some((x) => x.includes("{prompt}"));
    return specs.push({
      id: a.id, label: typeof a.label === "string" && a.label.trim() !== "" ? a.label : a.id,
      bins: [a.command], exercised: false, stdin: !inArgs, custom: true,
      about: "your own, from agents.json",
      model: a.model ?? null, models: a.models ?? [], listing: "",
      args: (prompt, { session, extra }) => [
        ...args.map((x) => x.replaceAll("{prompt}", prompt)),
        ...(session ? resume.map((x) => x.replaceAll("{session}", session)) : []),
        ...extra,
      ],
      parse: a.output === "stream-json" ? parseStreamJson : parseText,
    });
  });
  return { specs, errors };
}

/** Every agent the console can start: the catalog, then the person's own. */
export const agentSpecs = (/** @type {NodeJS.ProcessEnv} */ env = process.env) => [...AGENTS, ...customAgents(env).specs];

export const agentById = (/** @type {string} */ id, /** @type {NodeJS.ProcessEnv} */ env = process.env) => agentSpecs(env).find((a) => a.id === id) ?? null;

/** The file a command name resolves to on PATH, or null. */
export function findOnPath(bin, env = process.env, platform = process.platform) {
  // On Windows only what PATHEXT names runs. npm also writes an extensionless
  // `claude` beside `claude.cmd` — a script for Git Bash — and taking it
  // first left the agent unstartable (change 0266).
  const exts = platform === "win32" && path.extname(bin) === "" ? String(env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";").filter(Boolean) : [""];
  for (const dir of String(env.PATH ?? env.Path ?? "").split(path.delimiter)) {
    if (dir === "") continue;
    for (const ext of exts) {
      const file = path.join(dir, bin + ext);
      try {
        if (!statSync(file).isFile()) continue;
        if (platform !== "win32") accessSync(file, constants.X_OK);
        return file;
      } catch { /* not here */ }
    }
  }
  return null;
}

/**
 * Every agent the console knows, installed or not, the one it would use
 * first on top. The order is the person's: `DOCTRINA_AGENT`, then the IDE
 * whose terminal this is, then the adapters the project installed, then the
 * catalog's; what is not installed comes last.
 * @param {{ env?: NodeJS.ProcessEnv, cwd?: string, platform?: NodeJS.Platform }} [opts]
 * @returns {{ id: string, label: string, file: string | null, bins: string[], exercised: boolean, about: string, models: string[], listing: string, takesModel: boolean, custom: boolean, allows: boolean | string[] }[]}
 */
export function agentCatalog({ env = process.env, cwd = process.cwd(), platform = process.platform } = {}) {
  const pinned = String(env.DOCTRINA_AGENT ?? "").trim().toLowerCase();
  const inCursor = Boolean(env.CURSOR_TRACE_ID) || /cursor/i.test(String(env.VSCODE_GIT_ASKPASS_MAIN ?? ""));
  const hasCursor = isDir(path.join(cwd, ".cursor"));
  const all = agentSpecs(env).map((spec) => {
    // `agent` is too common a name to trust on its own: it counts as Cursor's
    // only where Cursor is in use.
    const bins = spec.id === "cursor" && !(inCursor || hasCursor) ? spec.bins.filter((b) => b !== "agent") : spec.bins;
    const file = bins.map((b) => (/[\\/]/.test(b) ? (isFile(b) ? b : null) : findOnPath(b, env, platform))).find(Boolean) ?? null;
    return { id: spec.id, label: spec.label, file, bins: spec.bins, exercised: spec.exercised, about: spec.about, models: spec.models, listing: spec.listing, takesModel: spec.model !== null, custom: spec.custom === true, allows: Array.isArray(spec.allows) ? [...spec.allows] : spec.allows === true };
  });
  const rank = (/** @type {{ id: string, file: string | null }} */ a) => {
    if (!a.file) return 9;
    if (a.id === pinned) return 0;
    if (a.id === "cursor" && inCursor) return 1;
    if (a.id === "claude" && env.CLAUDECODE) return 1;
    if (a.id === "cursor" && hasCursor) return 2;
    if (a.id === "claude" && (isDir(path.join(cwd, ".claude")) || isFile(path.join(cwd, "CLAUDE.md")))) return 2;
    if (a.id === "copilot" && isFile(path.join(cwd, ".github", "copilot-instructions.md"))) return 2;
    if (a.id === "gemini" && isFile(path.join(cwd, "GEMINI.md"))) return 2;
    return 3;
  };
  return all.map((a, i) => ({ a, i })).sort((x, y) => rank(x.a) - rank(y.a) || x.i - y.i).map((x) => x.a);
}

/**
 * The agents installed on this machine, the one the console would use first.
 * `DOCTRINA_AGENT=none` finds none.
 * @param {{ env?: NodeJS.ProcessEnv, cwd?: string, platform?: NodeJS.Platform }} [opts]
 * @returns {{ id: string, label: string, file: string, exercised: boolean }[]}
 */
export function detectAgents(opts = {}) {
  const pinned = String((opts.env ?? process.env).DOCTRINA_AGENT ?? "").trim().toLowerCase();
  if (pinned === "none" || pinned === "off") return [];
  return agentCatalog(opts).flatMap((a) => (a.file ? [{ id: a.id, label: a.label, file: a.file, exercised: a.exercised }] : []));
}

/** Split DOCTRINA_AGENT_ARGS the way a shell would, quotes included. */
export function splitArgs(text) {
  const out = [];
  let cur = "";
  let quote = "";
  let open = false;
  for (const ch of String(text ?? "")) {
    if (quote) {
      if (ch === quote) quote = "";
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      open = true;
    } else if (/\s/.test(ch)) {
      if (cur !== "" || open) out.push(cur);
      cur = "";
      open = false;
    } else cur += ch;
  }
  if (cur !== "" || open) out.push(cur);
  return out;
}

/**
 * How to start an agent with a prompt: the file, its arguments, and what to
 * write to its stdin. `refused` says why it cannot be started safely.
 * @param {{ id: string, file: string }} agent
 * @param {string} prompt
 * @param {{ session?: string | null, model?: string | null, allowed?: string[], env?: NodeJS.ProcessEnv, platform?: NodeJS.Platform }} [opts]
 */
export function agentInvocation(agent, prompt, { session = null, model = null, allowed = [], env = process.env, platform = process.platform } = {}) {
  const spec = agentById(agent.id, env);
  if (!spec) return { refused: `unknown agent "${agent.id}"`, file: "", args: /** @type {string[]} */ ([]), stdin: null, shell: false, verbatim: false };
  // The model the person chose, the way this agent names one; then their own flags.
  const chosen = model && spec.model ? spec.model.map((x) => x.replaceAll("{model}", model)) : [];
  const extra = [...chosen, ...splitArgs(env.DOCTRINA_AGENT_ARGS)];
  const takes = Array.isArray(spec.allows) ? allowed.filter((r) => /** @type {string[]} */ (spec.allows).includes(r)) : (spec.allows ? allowed : []);
  const args = spec.args(prompt, { session, extra, allowed: takes });
  // A .cmd launcher on Windows (change 0266). Through cmd.exe as it was, the
  // arguments went unquoted — a rule with a space split, a `|` or `&` ran —
  // a prompt as an argument was refused (Cursor's whole way in), and esc
  // killed cmd.exe while the agent behind it went on. The launcher is read:
  // what it runs is started directly. Only one that cannot be read goes
  // through cmd.exe, every argument escaped for it.
  if (platform === "win32" && /\.(cmd|bat)$/i.test(agent.file)) {
    const direct = resolveLauncher(agent.file);
    if (direct) return { refused: "", file: direct.file, args: [...direct.prefix, ...args], stdin: spec.stdin ? prompt : null, shell: false, verbatim: false };
    let reparsed = true;
    try {
      reparsed = /%\*/.test(readFileSync(agent.file, "utf8"));
    } catch { /* unreadable: escape for the worst case */ }
    const line = [cmdCommand(agent.file), ...args.map((a) => cmdArgument(a.replace(/\r?\n/g, " "), reparsed))].join(" ");
    return { refused: "", file: env.ComSpec || env.COMSPEC || "cmd.exe", args: ["/d", "/s", "/c", `"${line}"`], stdin: spec.stdin ? prompt : null, shell: false, verbatim: true };
  }
  return { refused: "", file: agent.file, args, stdin: spec.stdin ? prompt : null, shell: false, verbatim: false };
}

/**
 * The prompt an agent receives: what was typed, where each mentioned
 * artifact lives — so `@spec:auth` is a file the agent opens and not a
 * guess — and what it needs to know about the other consoles: that it may
 * hand one a task, or that this request came from one and its last message
 * is the report.
 * @param {string} text
 * @param {{ kind: string, id: string, path: string }[]} mentions
 * @param {{ peers?: { name: string, busy: boolean, listening: boolean }[], origin?: string | null }} [room]
 */
export function agentPrompt(text, mentions, { peers = [], origin = null } = {}) {
  const named = [];
  for (const m of String(text).matchAll(/(?<![\w@])@([a-z]+):([A-Za-z0-9._-]+)/g)) {
    const hit = mentions.find((x) => x.kind === m[1] && x.id === m[2]);
    if (hit && !named.includes(hit)) named.push(hit);
  }
  let out = text;
  if (named.length > 0) {
    out += `\n\nDoctrina artifacts mentioned above:\n${named.map((m) => `- @${m.kind}:${m.id} — ${m.path}${m.kind === "skill" ? " (a project skill: follow its procedure)" : ""}`).join("\n")}`;
  }
  if (origin) {
    out += `\n\nThis request was sent by the Doctrina console "${origin}", open in another terminal. Do the work here, in this repository; do not hand it to another console. Your last message is sent back to "${origin}" as the report: make it say what you did and what is left.`;
  } else {
    const open = peers.filter((p) => p.listening);
    if (open.length > 0) {
      out += `\n\nOther Doctrina consoles are open in other terminals: ${open.map((p) => `${p.name} (${p.busy ? "busy" : "idle"})`).join(", ")}. `
        + "To hand one a task and wait for its report, run: doctrina ui --send <name> \"<the task, self-contained>\". Its agent works in its own repository; only do that when the task belongs there.";
    }
  }
  return out;
}

// WINDOWS LAUNCHERS (change 0266).

/**
 * What a Windows `.cmd` launcher runs, read from it: npm's and similar
 * shims name a script beside them (`"%dp0%\\node_modules\\…\\cli.js" %*`,
 * `"%~dp0index.js"`) run by node, or an `.exe`. Null when it names neither.
 * @param {string} file
 * @returns {{ file: string, prefix: string[] } | null}
 */
export function resolveLauncher(file) {
  let text = "";
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return null;
  }
  const dir = path.dirname(file);
  /** @type {string[]} */
  const named = [];
  for (const m of text.matchAll(/"([^"\r\n]*%~?dp0%?[^"\r\n]*)"|(%~?dp0%?[^\s"&|<>]+)/gi)) {
    const raw = (m[1] ?? m[2]).replace(/%~?dp0%?[\\/]?/i, "");
    named.push(path.join(dir, ...raw.split(/[\\/]+/).filter(Boolean)));
  }
  const exists = (/** @type {string} */ f) => {
    try {
      return statSync(f).isFile();
    } catch {
      return false;
    }
  };
  const script = [...named].reverse().find((f) => /\.[cm]?js$/i.test(f) && exists(f));
  if (script) {
    const node = named.find((f) => /(^|[\\/])node(\.exe)?$/i.test(f) && exists(f));
    return { file: node ?? process.execPath, prefix: [script] };
  }
  const exe = [...named].reverse().find((f) => /\.exe$/i.test(f) && !/(^|[\\/])node\.exe$/i.test(f) && exists(f));
  return exe ? { file: exe, prefix: [] } : null;
}

// cmd.exe's own metacharacters, escaped with ^ once its line is quoted; a
// launcher that passes %* on reads the line a second time, so twice then.
const CMD_META = /([()\][%!^"`<>&|;, *?])/g;

/** The command of a cmd.exe line. @param {string} file */
export function cmdCommand(file) {
  return file.replace(CMD_META, "^$1");
}

/**
 * One argument of a cmd.exe line, read back verbatim by the program it
 * starts: quoted for the program's parser, then each metacharacter escaped
 * for cmd.exe (https://qntm.org/cmd).
 * @param {string} arg
 * @param {boolean} [twice]
 */
export function cmdArgument(arg, twice = true) {
  let a = String(arg).replace(/(\\*)"/g, '$1$1\\"').replace(/(\\*)$/, "$1$1");
  a = `"${a}"`.replace(CMD_META, "^$1");
  return twice ? a.replace(CMD_META, "^$1") : a;
}

// THE AGENT RUNS THE CONSOLE'S OWN `doctrina` (console audit, change 0264).
//
// The console runs its commands as the CLI that opened it, but the agent it
// starts inherited the PATH as it was. Opened through `npx doctrina-cli`, a
// project's devDependency or a checkout, `doctrina` was not on that PATH at
// all: Claude Code spent six turns and a `find /` looking for it before it
// answered "command not found". With an older copy first on PATH, the agent
// ran another version than the console. A launcher for the console's own CLI
// now goes first on the agent's PATH.

/**
 * The agent's environment with a `doctrina` that runs `cli` under `execPath`
 * first on its PATH. The launcher lives under `$DOCTRINA_HOME/console-bin/`,
 * one folder per CLI, and is rewritten on every start.
 * @param {NodeJS.ProcessEnv} env
 * @param {{ execPath: string, cli: string, platform?: NodeJS.Platform }} at
 * @returns {NodeJS.ProcessEnv}
 */
export function withConsoleCli(env, { execPath, cli, platform = process.platform }) {
  const hash = createHash("sha256").update(`${execPath}\0${cli}`).digest("hex").slice(0, 12);
  // Never inside the project the command runs in (change 0383): a
  // DOCTRINA_HOME pointing at it put a launcher with the host's paths in
  // the tree, which the secret scan then reported.
  const home = doctrinaHome(env);
  // Real paths on both sides: on macOS the temporary folder is reached as
  // /var/… and /private/var/…, and the plain comparison read one inside
  // the other as outside it.
  const real = (/** @type {string} */ p) => { try { return realpathSync(p); } catch { return path.resolve(p); } };
  const rel = path.relative(real(process.cwd()), real(home));
  const inProject = rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
  const dir = path.join(inProject ? path.join(os.tmpdir(), "doctrina-home") : home, "console-bin", hash);
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (platform === "win32") {
      writeLauncher(path.join(dir, "doctrina.cmd"), `@"${execPath}" "${cli}" %*\r\n`);
      // Claude Code on Windows runs its commands in Git Bash, which finds no
      // `.cmd` by its bare name: the script npm itself writes beside one (change 0266).
      const sq = (/** @type {string} */ v) => `'${v.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`;
      writeLauncher(path.join(dir, "doctrina"), `#!/bin/sh\nexec ${sq(execPath)} ${sq(cli)} "$@"\n`);
    } else {
      const sq = (/** @type {string} */ v) => `'${v.replace(/'/g, "'\\''")}'`;
      writeLauncher(path.join(dir, "doctrina"), `#!/bin/sh\nexec ${sq(execPath)} ${sq(cli)} "$@"\n`, 0o755);
    }
  } catch {
    return env; // a home that cannot be written: the agent keeps the PATH it had
  }
  const key = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  const rest = env[key];
  return { ...env, [key]: rest ? `${dir}${path.delimiter}${rest}` : dir };
}

/**
 * Write a launcher only when it differs, whole or not at all (change 0383):
 * verify writes it in every process it starts, and a parallel test run had
 * one process read the file while another truncated it.
 * @param {string} file
 * @param {string} content
 * @param {number} [mode]
 */
function writeLauncher(file, content, mode) {
  try { if (readFileSync(file, "utf8") === content) return; } catch { /* absent: write it */ }
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, content);
  if (mode !== undefined) chmodSync(tmp, mode);
  renameSync(tmp, file);
}
