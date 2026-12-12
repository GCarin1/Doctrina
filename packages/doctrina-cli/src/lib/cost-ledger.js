// @ts-check
import path from "node:path";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";

// COST PER PROVEN CRITERION (change 0364, ADR 0044, plan item 2.3).
//
// Tokens per session reward whoever does little. Tokens per proven criterion
// measure what matters: what each behaviour that now has a proof cost. Two
// LOCAL sources, both read only when the person turns recording on
// (`"cost": "record"` in .doctrina/config.json):
//   - the agent's result events the console already receives (Claude's
//     usage and cost, Codex's usage), and
//   - a session log the agent wrote on disk, when the person names the file
//     (`metrics --cost --session <file>`; Claude Code's JSONL transcripts).
// Only numbers, the model and the change id are kept, in the git directory
// — never a request, an answer or a path. A source with no data reads "not
// measured", never zero. Nothing leaves the machine: no network, ever.

const LEDGER = "doctrina-cost.jsonl";
const CHANGE_ID = /\b(\d{4}-[a-z0-9][a-z0-9-]*)\b/;

/** Whether the project turned cost recording on. */
export function costRecording(/** @type {string} */ projectRoot) {
  try {
    return JSON.parse(readFileSync(path.join(projectRoot, ".doctrina", "config.json"), "utf8"))?.cost === "record";
  } catch {
    return false;
  }
}

/** The git directory, read from the filesystem. */
function gitDirOf(/** @type {string} */ projectRoot) {
  const dotGit = path.join(projectRoot, ".git");
  try {
    if (statSync(dotGit).isDirectory()) return dotGit;
    const m = readFileSync(dotGit, "utf8").match(/^gitdir:\s*(.+)$/m);
    return m ? path.resolve(projectRoot, m[1].trim()) : null;
  } catch {
    return null;
  }
}

/**
 * @typedef {{ at: string, source: string, session?: string, change: string | null, model: string | null,
 *   input: number, output: number, cacheRead: number, cacheWrite: number, costUsd: number | null }} CostEntry
 */

/** Append entries to the local ledger; silent when there is no git directory. */
export function recordCost(/** @type {string} */ projectRoot, /** @type {CostEntry[]} */ entries) {
  const dir = gitDirOf(projectRoot);
  if (!dir || entries.length === 0) return false;
  appendFileSync(path.join(dir, LEDGER), entries.map((e) => JSON.stringify(e)).join("\n") + "\n");
  return true;
}

/** The ledger, newest last; a session recorded twice counts once (its last recording). */
export function readCost(/** @type {string} */ projectRoot) {
  const dir = gitDirOf(projectRoot);
  if (!dir || !existsSync(path.join(dir, LEDGER))) return /** @type {CostEntry[]} */ ([]);
  /** @type {CostEntry[]} */
  const all = readFileSync(path.join(dir, LEDGER), "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const lastAt = new Map();
  for (const e of all) if (e.session) lastAt.set(e.session, e.at);
  return all.filter((e) => !e.session || lastAt.get(e.session) === e.at);
}

/** The usage a console result event carries, as an entry (no change yet). */
export function usageOfEvent(/** @type {any} */ e) {
  const u = e?.usage;
  if (!u || typeof u !== "object") return null;
  return {
    model: typeof e.model === "string" ? e.model : null,
    input: Number(u.input_tokens ?? 0) || 0,
    output: Number(u.output_tokens ?? 0) || 0,
    cacheRead: Number(u.cache_read_input_tokens ?? u.cached_input_tokens ?? 0) || 0,
    cacheWrite: Number(u.cache_creation_input_tokens ?? 0) || 0,
    costUsd: typeof e.total_cost_usd === "number" ? e.total_cost_usd : null,
  };
}

/**
 * A Claude Code session transcript (JSONL), split by the change each turn
 * worked on: the change id the latest `doctrina` command named (work --id,
 * change …, close …) is the one the turns after it are charged to; turns
 * before any are charged to none.
 * @param {string} text
 * @returns {{ entries: Array<Omit<CostEntry, "at" | "source" | "session">>, lines: number, measured: number }}
 */
export function parseClaudeSession(text) {
  /** @type {Map<string, Omit<CostEntry, "at" | "source" | "session">>} */
  const by = new Map();
  let current = /** @type {string | null} */ (null);
  let lines = 0;
  let measured = 0;
  for (const line of String(text).split("\n")) {
    if (!line.trim()) continue;
    lines++;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    const msg = e?.message;
    if (e?.type !== "assistant" || !msg) continue;
    for (const part of Array.isArray(msg.content) ? msg.content : []) {
      const cmd = part?.type === "tool_use" ? String(part.input?.command ?? "") : "";
      const m = /\bdoctrina\b[^\n]*?\b(?:work|change|close|delivery)\b[^\n]*/.exec(cmd);
      const id = m ? (m[0].match(/--id\s+(\S+)/)?.[1] ?? m[0].match(CHANGE_ID)?.[1]) : null;
      if (id) current = id;
    }
    const u = msg.usage;
    if (!u) continue;
    measured++;
    const key = `${current ?? ""}\u0000${msg.model ?? ""}`;
    const acc = by.get(key) ?? { change: current, model: msg.model ?? null, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costUsd: null };
    acc.input += Number(u.input_tokens ?? 0) || 0;
    acc.output += Number(u.output_tokens ?? 0) || 0;
    acc.cacheRead += Number(u.cache_read_input_tokens ?? 0) || 0;
    acc.cacheWrite += Number(u.cache_creation_input_tokens ?? 0) || 0;
    by.set(key, acc);
  }
  return { entries: [...by.values()], lines, measured };
}

/** A stable id for a session file, so recording it again replaces it. */
export function sessionKey(/** @type {string} */ file) {
  return createHash("sha256").update(path.resolve(file)).digest("hex").slice(0, 16);
}

/**
 * What each change proved, read from its folder (open or archived): the
 * criteria its deltas write or cite as [verified], the tasks accepted at the
 * first run of their Verify, and its lane.
 * @param {string} projectRoot
 */
export function changeOutcomes(projectRoot) {
  const root = path.join(projectRoot, ".doctrina", "changes");
  const dirs = [];
  if (existsSync(root)) {
    for (const n of readdirSync(root)) {
      if (n === "archive") for (const a of readdirSync(path.join(root, "archive"))) dirs.push({ folder: a, dir: path.join(root, "archive", a) });
      else dirs.push({ folder: n, dir: path.join(root, n) });
    }
  }
  /** @type {Map<string, { lane: string, criteria: number, tasks: number, firstTry: number }>} */
  const out = new Map();
  for (const { folder, dir } of dirs) {
    if (!existsSync(path.join(dir, "proposal.md"))) continue;
    const id = folder.replace(/^\d{4}-\d{2}-\d{2}-/, "");
    const proposal = readFileSync(path.join(dir, "proposal.md"), "utf8");
    const lane = (proposal.match(/^- \*\*Lane:\*\*\s*(\S+)/m)?.[1] ?? "product").toLowerCase();
    let criteria = 0;
    const specs = path.join(dir, "specs");
    if (existsSync(specs)) {
      for (const cap of readdirSync(specs)) {
        const delta = path.join(specs, cap, "delta.md");
        if (!existsSync(delta)) continue;
        const text = readFileSync(delta, "utf8");
        criteria += (text.match(/^(?:append-criterion|replace-criterion \d+:|cite-criterion \d+:)\s*\[verified\]/gim) ?? []).length;
        // An ADDED spec states its criteria in the body.
        if (/\*\*Operation:\*\*\s*ADDED/.test(text)) criteria += (text.match(/^\d+\.\s+\[verified\]/gm) ?? []).length;
      }
    }
    let tasks = 0;
    let firstTry = 0;
    try {
      const receipts = JSON.parse(readFileSync(path.join(dir, "receipts.json"), "utf8")).tasks ?? {};
      for (const r of Object.values(receipts)) {
        if (/** @type {any} */ (r).kind !== "run") continue;
        tasks++;
        if (/** @type {any} */ (r).ok && (/** @type {any} */ (r).runs ?? 1) === 1) firstTry++;
      }
    } catch { /* no receipts: nothing ran */ }
    out.set(id, { lane, criteria, tasks, firstTry });
  }
  return out;
}

/**
 * The cost report: per change with data, and per lane — tokens, tokens per
 * proven criterion, first-try rate. Changes with no cost data are counted
 * as not measured, never as zero.
 * @param {CostEntry[]} entries
 * @param {ReturnType<typeof changeOutcomes>} outcomes
 */
export function costReport(entries, outcomes) {
  /** @type {Map<string, { tokens: number, costUsd: number | null, models: Set<string> }>} */
  const perChange = new Map();
  let unattributed = 0;
  for (const e of entries) {
    const tokens = e.input + e.output + e.cacheRead + e.cacheWrite;
    if (!e.change || !outcomes.has(e.change)) { unattributed += tokens; continue; }
    const acc = perChange.get(e.change) ?? { tokens: 0, costUsd: null, models: new Set() };
    acc.tokens += tokens;
    if (e.costUsd !== null && e.costUsd !== undefined) acc.costUsd = (acc.costUsd ?? 0) + e.costUsd;
    if (e.model) acc.models.add(e.model);
    perChange.set(e.change, acc);
  }
  const rows = [...perChange.entries()].map(([id, c]) => {
    const o = /** @type {NonNullable<ReturnType<typeof outcomes.get>>} */ (outcomes.get(id));
    return { id, lane: o.lane, tokens: c.tokens, costUsd: c.costUsd, models: [...c.models], criteria: o.criteria, perCriterion: o.criteria ? Math.round(c.tokens / o.criteria) : null, tasks: o.tasks, firstTry: o.firstTry };
  });
  /** @type {Record<string, { changes: number, tokens: number, criteria: number, perCriterion: number | null, tasks: number, firstTry: number }>} */
  const byLane = {};
  for (const r of rows) {
    const l = (byLane[r.lane] ??= { changes: 0, tokens: 0, criteria: 0, perCriterion: null, tasks: 0, firstTry: 0 });
    l.changes++; l.tokens += r.tokens; l.criteria += r.criteria; l.tasks += r.tasks; l.firstTry += r.firstTry;
  }
  for (const l of Object.values(byLane)) l.perCriterion = l.criteria ? Math.round(l.tokens / l.criteria) : null;
  const notMeasured = [...outcomes.keys()].filter((id) => !perChange.has(id)).length;
  return { rows, byLane, unattributed, notMeasured };
}
