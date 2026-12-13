// @ts-check
import path from "node:path";
import { existsSync, readFileSync, readdirSync } from "node:fs";

// THE MODEL PER CARD, LEARNED (change 0370, plan item 3.2).
//
// The model was set per role in a workspace: a trivial task and a hard one
// went to the same executor. Fixed tables of "which model for what" age with
// every release and reflect the market's average; this project's history
// reflects this project. A card says `Level: light | standard | strong`;
// `.doctrina/config.json` "levels" names the model of each; the card shows
// the recommendation and the agent keeps calling the model. After a second
// failure of the same Verify the tick recommends one level up, once. With
// receipts that record the level, `metrics --levels` reports the first-try
// rate per level and suggests a change only for a group of 20 tasks or more.

export const LEVELS = Object.freeze(["light", "standard", "strong"]);
/** The fewest tasks a suggestion rests on. */
export const MIN_GROUP = 20;

/** The model the project names for a level, or null. */
export function modelFor(/** @type {string} */ projectRoot, /** @type {string} */ level) {
  try {
    const cfg = JSON.parse(readFileSync(path.join(projectRoot, ".doctrina", "config.json"), "utf8"));
    const m = cfg?.levels?.[level];
    return typeof m === "string" && m.trim() ? m.trim() : null;
  } catch {
    return null;
  }
}

/** A card's level as written, normalised, or null. */
export function levelOf(/** @type {Record<string, string>} */ fields) {
  const v = String(fields.level ?? "").trim().toLowerCase().split(/\s+/)[0];
  return LEVELS.includes(v) ? v : null;
}

/** One level up, or null at the top. */
export function levelUp(/** @type {string | null} */ level) {
  const i = LEVELS.indexOf(level ?? "standard");
  return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1] : null;
}

/**
 * First-try rate per level, from every change's receipts: a task whose
 * Verify passed at its first run. A suggestion appears only with MIN_GROUP
 * tasks or more, and names how many it rests on.
 * @param {string} projectRoot
 */
export function levelReport(projectRoot) {
  const root = path.join(projectRoot, ".doctrina", "changes");
  const dirs = [];
  if (existsSync(root)) {
    for (const n of readdirSync(root)) {
      if (n === "archive") for (const a of readdirSync(path.join(root, "archive"))) dirs.push(path.join(root, "archive", a));
      else dirs.push(path.join(root, n));
    }
  }
  /** @type {Record<string, { tasks: number, firstTry: number }>} */
  const by = {};
  for (const d of dirs) {
    let receipts;
    try { receipts = JSON.parse(readFileSync(path.join(d, "receipts.json"), "utf8")).tasks ?? {}; } catch { continue; }
    for (const r of Object.values(receipts)) {
      const rec = /** @type {any} */ (r);
      if (rec.kind !== "run" || !rec.ok) continue;
      const g = (by[rec.level ?? "unset"] ??= { tasks: 0, firstTry: 0 });
      g.tasks++;
      if ((rec.runs ?? 1) === 1) g.firstTry++;
    }
  }
  return Object.entries(by).map(([level, g]) => {
    const rate = g.tasks ? g.firstTry / g.tasks : 0;
    let suggestion = null;
    if (g.tasks >= MIN_GROUP && level !== "unset") {
      if (rate >= 0.9 && level !== "light") suggestion = `${Math.round(rate * 100)}% at the first try over ${g.tasks} tasks — try one level down (${LEVELS[LEVELS.indexOf(level) - 1]})`;
      else if (rate < 0.6 && level !== "strong") suggestion = `${Math.round(rate * 100)}% at the first try over ${g.tasks} tasks — try one level up (${levelUp(level)})`;
    }
    return { level, tasks: g.tasks, firstTry: g.firstTry, rate, suggestion };
  });
}
