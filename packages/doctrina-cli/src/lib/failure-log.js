// @ts-check
import path from "node:path";
import { appendFileSync, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";

// A RECURRING FAILURE BECOMES A LOCK (change 0367, plan item 4.1).
//
// `skill suggest` looked for lessons in history, and someone had to
// remember to run it and write the skill. A memory of lessons grows, ages
// and depends on the model paying attention; a test does not (ADR 0003
// still defers a memory folder). So every failed task Verify and every
// close that stops is logged locally — in the git directory, a fact about
// this checkout — under a SIGNATURE: the text with change ids, paths,
// numbers and quoted values taken out. The same signature in two different
// changes is a recurring failure, and `next` proposes the strongest fix
// that fits, in order: a test, a verify check, a forbidden-pattern rule
// (.doctrina/rules.json), a skill. A person records what was done — or why
// nothing will be — in `.doctrina/recurring.json`, which is versioned, so
// the team sees each one settled once.

const LOG = "doctrina-failures.jsonl";
const RESOLVED = ".doctrina/recurring.json";
const LOG_MAX = 512 * 1024;

/** The strongest fix first. */
export const LADDER = Object.freeze(["test", "check", "rule", "skill"]);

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

/** The failure with what varies between occurrences taken out. */
export function signature(/** @type {string} */ text) {
  return String(text)
    .replace(/\x1b\[[0-9;]*m/g, "")
    .toLowerCase()
    .replace(/\b\d{4}-[a-z0-9][a-z0-9-]*\b/g, "<change>")
    .replace(/(["'`])(?:(?!\1).)*\1/g, "<q>")
    .replace(/(?:[a-z]:)?(?:[\w.-]*\/)+[\w.-]+/g, "<path>")
    .replace(/\d+(?:\.\d+)*/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

/** Log one failure; silent outside git, never blocking. */
export function recordFailure(/** @type {string} */ projectRoot, /** @type {{ source: string, change: string, text: string }} */ f) {
  const dir = gitDirOf(projectRoot);
  if (!dir || !f.text.trim()) return;
  const file = path.join(dir, LOG);
  try {
    let size = 0;
    try { size = statSync(file).size; } catch { /* a new log */ }
    const line = JSON.stringify({ at: new Date().toISOString(), source: f.source, change: f.change, signature: signature(f.text), text: f.text.slice(0, 300) }) + "\n";
    if (size > LOG_MAX) writeFileSync(file, line);
    else appendFileSync(file, line);
  } catch { /* nothing logged is a failure not counted, never an error */ }
}

/** @returns {Array<{ signature: string, by?: string, skip?: string, at: string }>} */
export function resolutions(/** @type {string} */ projectRoot) {
  try {
    const data = JSON.parse(readFileSync(path.join(projectRoot, RESOLVED), "utf8"));
    return Array.isArray(data?.resolved) ? data.resolved : [];
  } catch {
    return [];
  }
}

/**
 * Every failure signature, with the changes it stopped and whether it is
 * settled; recurring = seen in two changes or more.
 * @param {string} projectRoot
 */
export function failureGroups(/** @type {string} */ projectRoot) {
  const dir = gitDirOf(projectRoot);
  const lines = dir && existsSync(path.join(dir, LOG)) ? readFileSync(path.join(dir, LOG), "utf8").split("\n").filter(Boolean) : [];
  /** @type {Map<string, { signature: string, sources: Set<string>, changes: Set<string>, count: number, example: string, last: string }>} */
  const groups = new Map();
  for (const l of lines) {
    let e;
    try { e = JSON.parse(l); } catch { continue; }
    const g = groups.get(e.signature) ?? { signature: e.signature, sources: new Set(), changes: new Set(), count: 0, example: e.text, last: e.at };
    g.count++; g.sources.add(e.source); if (e.change) g.changes.add(e.change); g.last = e.at; g.example = e.text;
    groups.set(e.signature, g);
  }
  const settled = new Map(resolutions(projectRoot).map((r) => [r.signature, r]));
  return [...groups.values()].map((g, i) => ({
    key: `f${i + 1}`,
    signature: g.signature, count: g.count, example: g.example, last: g.last,
    sources: [...g.sources], changes: [...g.changes],
    recurring: g.changes.size >= 2,
    resolution: settled.get(g.signature) ?? null,
  }));
}

/** The recurring failures no person has settled yet. */
export function openRecurring(/** @type {string} */ projectRoot) {
  return failureGroups(projectRoot).filter((g) => g.recurring && !g.resolution);
}

/** Record how a recurring failure was settled: `by` is "test:<path>" and the like, or `skip` the reason. */
export function resolveFailure(/** @type {string} */ projectRoot, /** @type {string} */ sig, /** @type {{ by?: string, skip?: string }} */ how) {
  const file = path.join(projectRoot, RESOLVED);
  let data = /** @type {any} */ ({});
  try { data = JSON.parse(readFileSync(file, "utf8")); } catch { /* a new file */ }
  const resolved = (Array.isArray(data.resolved) ? data.resolved : []).filter((/** @type {any} */ r) => r.signature !== sig);
  resolved.push({ signature: sig, ...(how.by ? { by: how.by } : { skip: how.skip }), at: new Date().toISOString().slice(0, 10) });
  writeFileSync(file, JSON.stringify({
    $comment: "Recurring failures and how each was settled (change 0367): by a test, a verify check, a rule in rules.json or a skill — or skipped, with the reason. Written by `doctrina metrics --failures --resolve`.",
    resolved,
  }, null, 2) + "\n");
}
