// @ts-check
import path from "node:path";
import process from "node:process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { captureOutput } from "./json-out.js";

// THE CONTEXT BUDGET THAT FAILS (change 0362, plan item 3.1).
//
// The context pack was cut to a ceiling, but nothing failed when it grew:
// this repository had raised its ceiling to 50 000 tokens and the full pack
// sat around it. Context grows a paragraph at a time, each one reasonable;
// only a limit that fails shows the sum. Four scenarios are measured — what
// a session opens with, the files an agent loads on every turn, the largest
// task card of an open change, the largest capability pack — each against a
// limit declared in `.doctrina/config.json` "context_limits". A limit comes
// down when the use does (`--write`), and goes up only with a reason on the
// record (`--raise`).
//
// Measured in process, through the commands themselves: no subprocess.

/** chars / 4, the estimate `doctrina context` uses. */
export const estimate = (/** @type {string} */ text) => Math.round(String(text).replace(/\r\n/g, "\n").length / 4);

export const SCENARIOS = /** @type {const} */ ([
  { id: "session", what: "what a session opens with (`prime --hook claude`)" },
  { id: "always", what: "the files an agent loads every turn (AGENTS.md, CLAUDE.md)" },
  { id: "card", what: "the largest task card of an open change" },
  { id: "pack", what: "the largest capability pack (`context <capability> --concat`)" },
]);

/** Headroom a limit written by `--write` leaves over the measured size. */
const HEADROOM = 1.1;

/**
 * Run a command module in this process and keep its stdout.
 * @param {string} name  the command
 * @param {string[]} positional
 * @param {Array<[string, string | boolean]>} [flags]
 */
async function measureCommand(projectRoot, name, positional, flags = []) {
  const cwd = process.cwd();
  try {
    process.chdir(projectRoot);
    const mod = await import(`../commands/${name}.js`);
    const { stdout } = await captureOutput(() => mod.run(positional, new Map(flags)));
    const text = stdout.join("\n");
    // A card that did not render (no task written yet) is not a card.
    if (name === "change" && !/^# Task card/m.test(text)) return null;
    return estimate(text);
  } catch {
    return null;
  } finally {
    process.chdir(cwd);
  }
}

/**
 * The four measurements; null where there is nothing to measure (no open
 * change has a card). `largest` names the card or capability that set it.
 * @param {string} projectRoot
 * @returns {Promise<Record<string, { tokens: number | null, largest?: string }>>}
 */
export async function measureContext(projectRoot) {
  /** @type {Record<string, { tokens: number | null, largest?: string }>} */
  const out = {};
  out.session = { tokens: await measureCommand(projectRoot, "prime", [], [["hook", "claude"]]) };
  let always = 0;
  for (const f of ["AGENTS.md", "CLAUDE.md"]) {
    const p = path.join(projectRoot, f);
    if (existsSync(p)) always += estimate(readFileSync(p, "utf8"));
  }
  out.always = { tokens: always };

  let card = /** @type {{ tokens: number | null, largest?: string }} */ ({ tokens: null });
  const changesDir = path.join(projectRoot, ".doctrina", "changes");
  const open = existsSync(changesDir) ? readdirSync(changesDir).filter((n) => n !== "archive" && existsSync(path.join(changesDir, n, "tasks.md"))) : [];
  for (const id of open) {
    const t = await measureCommand(projectRoot, "change", ["card", id]);
    if (t !== null && (card.tokens === null || t > card.tokens)) card = { tokens: t, largest: id };
  }
  out.card = card;

  let pack = /** @type {{ tokens: number | null, largest?: string }} */ ({ tokens: null });
  const specsDir = path.join(projectRoot, ".doctrina", "specs");
  const caps = existsSync(specsDir) ? readdirSync(specsDir).filter((n) => existsSync(path.join(specsDir, n, "spec.md"))) : [];
  for (const cap of caps) {
    const t = await measureCommand(projectRoot, "context", [cap], [["concat", true]]);
    if (t !== null && (pack.tokens === null || t > pack.tokens)) pack = { tokens: t, largest: cap };
  }
  out.pack = pack;
  return out;
}

const configFile = (/** @type {string} */ projectRoot) => path.join(projectRoot, ".doctrina", "config.json");

/**
 * The declared limits: `{ session: { limit, reason?, raised? }, ... }`.
 * @param {string} projectRoot
 * @returns {Record<string, { limit: number, reason?: string, raised?: string }>}
 */
export function readLimits(projectRoot) {
  try {
    const cfg = JSON.parse(readFileSync(configFile(projectRoot), "utf8"));
    const l = cfg?.context_limits;
    return l && typeof l === "object" ? l : {};
  } catch {
    return {};
  }
}

function writeLimits(projectRoot, /** @type {Record<string, any>} */ limits) {
  let cfg = {};
  try { cfg = JSON.parse(readFileSync(configFile(projectRoot), "utf8")); } catch { /* a new config */ }
  writeFileSync(configFile(projectRoot), JSON.stringify({ ...cfg, context_limits: limits }, null, 2) + "\n");
}

/**
 * Each scenario against its limit.
 * @param {Awaited<ReturnType<typeof measureContext>>} measured
 * @param {ReturnType<typeof readLimits>} limits
 */
export function judge(measured, limits) {
  return SCENARIOS.map((s) => {
    const m = measured[s.id] ?? { tokens: null };
    const limit = limits[s.id]?.limit ?? null;
    const over = m.tokens !== null && limit !== null && m.tokens > limit;
    return { id: s.id, what: s.what, tokens: m.tokens, largest: m.largest, limit, over };
  });
}

/**
 * Write the limits a scenario lacks, and LOWER the ones its use has fallen
 * under — except a limit raised with a reason; never raise one. Returns
 * what moved.
 * @param {string} projectRoot
 * @param {Awaited<ReturnType<typeof measureContext>>} measured
 */
export function tightenLimits(projectRoot, measured) {
  const limits = { ...readLimits(projectRoot) };
  const moved = [];
  for (const s of SCENARIOS) {
    const t = measured[s.id]?.tokens;
    if (t === null || t === undefined) continue;
    const target = Math.ceil((t * HEADROOM) / 100) * 100;
    const cur = limits[s.id]?.limit;
    if (cur === undefined) { limits[s.id] = { limit: target }; moved.push({ id: s.id, from: null, to: target }); }
    // A limit a person raised with a reason is theirs: --write does not
    // take it back down (a quiet tree under-measures what they planned for).
    else if (target < cur && !limits[s.id]?.reason) { limits[s.id] = { ...limits[s.id], limit: target }; moved.push({ id: s.id, from: cur, to: target }); }
  }
  if (moved.length) writeLimits(projectRoot, limits);
  return moved;
}

/**
 * Raise one limit, with the reason kept beside it.
 * @param {string} projectRoot
 * @param {string} id
 * @param {number} limit
 * @param {string} reason
 */
export function raiseLimit(projectRoot, id, limit, reason) {
  const limits = { ...readLimits(projectRoot) };
  limits[id] = { limit, reason, raised: new Date().toISOString().slice(0, 10) };
  writeLimits(projectRoot, limits);
}
