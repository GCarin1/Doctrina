// @ts-check
import path from "node:path";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { changedFiles } from "./git.js";

// A CHANGE'S SCOPE, FROM ITS CARDS (change 0358).
//
// Asking for a permission form before each task does not work: people stop
// filling it in. The planner already writes `Files:` on each card to steer
// the executor; the same text is now the limit. The scope of a change is the
// union of its cards' `Files:` lines (paths, directories, globs such as
// `src/api/**`), plus what a person added with `change scope --add` and its
// reason, kept in `receipts.json` beside the receipts. Doctrina's own files
// (`.doctrina/`, the adapters, AGENTS.md) are never outside it.
//
// A change whose cards carry no `Files:` line has NO DECLARED SCOPE — said
// as such, never read as "everything is in scope".
//
// Node's own modules only: the agent hook reads this before every write.

const FILES_LINE = /^\s*(?:[-*+]\s+)?Files:\s*(.+)$/i;
const RECEIPTS = "receipts.json";

/** Doctrina's own files: written by the CLI, never outside a change's scope. */
export function ownFile(/** @type {string} */ f) {
  const p = f.replace(/\\/g, "/");
  return /^(?:\.doctrina|\.claude|\.cursor|\.agents)\//.test(p) || /^(?:AGENTS|CLAUDE)\.md$/.test(p);
}

/** One `Files:` entry as a whole-path regular expression: a glob, a file, or a directory and all under it. */
export function entryRegExp(/** @type {string} */ entry) {
  const e = entry.trim().replace(/^`|`$/g, "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  let re = "";
  for (let i = 0; i < e.length; i++) {
    const ch = e[i];
    if (ch === "*") {
      if (e[i + 1] === "*") { re += e[i + 2] === "/" ? "(?:.*/)?" : ".*"; i += e[i + 2] === "/" ? 2 : 1; }
      else re += "[^/]*";
    } else if (ch === "?") re += "[^/]";
    else re += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  // A plain path names the file, or the directory and everything under it.
  return new RegExp(/[*?]/.test(e) ? `^${re}$` : `^${re}(?:/.*)?$`);
}

/**
 * The scope of one change: the entries of its cards' `Files:` lines and the
 * additions a person recorded.
 * @param {string} changeDir
 * @returns {{ declared: boolean, entries: string[], added: Array<{ path: string, reason: string, at: string }> }}
 */
export function changeScope(changeDir) {
  const entries = [];
  const tasks = path.join(changeDir, "tasks.md");
  if (existsSync(tasks)) {
    for (const line of readFileSync(tasks, "utf8").split(/\r?\n/)) {
      const m = line.match(FILES_LINE);
      if (!m) continue;
      for (const part of m[1].split(",")) {
        const e = part.trim().replace(/^`|`$/g, "");
        if (e && !/^(?:n\/a|none|—|-)$/i.test(e)) entries.push(e);
      }
    }
  }
  const added = readAdded(changeDir);
  return { declared: entries.length > 0 || added.length > 0, entries, added };
}

function readAdded(/** @type {string} */ changeDir) {
  try {
    const data = JSON.parse(readFileSync(path.join(changeDir, RECEIPTS), "utf8"));
    return Array.isArray(data?.scope) ? data.scope : [];
  } catch {
    return [];
  }
}

/** Whether a repository-relative path is inside a scope. */
export function inScope(/** @type {ReturnType<typeof changeScope>} */ scope, /** @type {string} */ file) {
  const f = file.replace(/\\/g, "/").replace(/^\.\//, "");
  if (ownFile(f)) return true;
  return [...scope.entries, ...scope.added.map((a) => a.path)].some((e) => entryRegExp(e).test(f));
}

/** The open changes of a project, by id (the archive is history). */
export function openChangeDirs(/** @type {string} */ projectRoot) {
  const dir = path.join(projectRoot, ".doctrina", "changes");
  let names = [];
  try { names = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "archive").map((d) => d.name); } catch { /* no changes */ }
  return names.map((id) => ({ id, dir: path.join(dir, id) })).filter((c) => existsSync(path.join(c.dir, "proposal.md")));
}

/**
 * The changed files a change's scope leaves out: written outside its cards
 * and outside every other open change's cards (that work belongs to its own
 * change), Doctrina's own files excepted.
 * @param {string} projectRoot
 * @param {string} changeId
 * @param {string[]} changed  repository-relative paths changed in the tree
 * @returns {{ declared: boolean, outside: string[], others: string[] }}
 */
export function outsideScope(projectRoot, changeId, changed) {
  const open = openChangeDirs(projectRoot);
  const mine = open.find((c) => c.id === changeId);
  const scope = changeScope(mine ? mine.dir : path.join(projectRoot, ".doctrina", "changes", changeId));
  const otherScopes = open.filter((c) => c.id !== changeId).map((c) => changeScope(c.dir)).filter((s) => s.declared);
  const outside = [];
  const others = [];
  for (const f of changed) {
    if (inScope(scope, f)) continue;
    if (otherScopes.some((s) => inScope(s, f))) others.push(f);
    else outside.push(f);
  }
  return { declared: scope.declared, outside, others };
}

/**
 * The hook's question (change 0358): does a write to `file` fall outside
 * every open change that declares a scope? Null when it is inside one, when
 * no open change declares a scope, or when the file is Doctrina's own.
 * @param {string} projectRoot
 * @param {string} rel  repository-relative path
 * @returns {string[] | null}  the ids of the open changes whose scope it leaves
 */
export function hookScopeMiss(projectRoot, rel) {
  if (ownFile(rel) || rel.startsWith("..")) return null;
  const declared = openChangeDirs(projectRoot).map((c) => ({ id: c.id, scope: changeScope(c.dir) })).filter((c) => c.scope.declared);
  if (declared.length === 0) return null;
  if (declared.some((c) => inScope(c.scope, rel))) return null;
  return declared.map((c) => c.id);
}

/**
 * Record a person's addition to a change's scope, with its reason, beside
 * the receipts.
 * @param {string} changeDir
 * @param {{ path: string, reason: string }} addition
 */
export function addToScope(changeDir, { path: p, reason }) {
  const file = path.join(changeDir, RECEIPTS);
  /** @type {Record<string, any>} */
  let data = {};
  try { data = JSON.parse(readFileSync(file, "utf8")); } catch { /* a new file */ }
  const scope = Array.isArray(data.scope) ? data.scope : [];
  scope.push({ path: p, reason, at: new Date().toISOString() });
  writeFileSync(file, JSON.stringify({ ...data, tasks: data.tasks ?? {}, scope }, null, 2) + "\n");
}

/**
 * How the close treats writes outside a change's scope (`config.json`
 * "scope"): "warn" by default — the first version says, and the false-alarm
 * rate is measured before it stops anything — or "block", where the close
 * refuses until each file is in a card or added with a reason.
 * @param {string} projectRoot
 * @returns {"warn" | "block"}
 */
export function scopeMode(projectRoot) {
  try {
    const cfg = JSON.parse(readFileSync(path.join(projectRoot, ".doctrina", "config.json"), "utf8"));
    return cfg?.scope === "block" ? "block" : "warn";
  } catch {
    return "warn";
  }
}

/**
 * The lines the close and `change check` say about writes outside the scope.
 * @returns {{ block: boolean, lines: string[] }}
 */
export function scopeFindings(/** @type {string} */ projectRoot, /** @type {string} */ id) {
  const changeDir = path.join(projectRoot, ".doctrina", "changes", id);
  const scope = changeScope(changeDir);
  if (!scope.declared) return { block: false, lines: [`no declared scope — the cards of ${id} carry no Files: line, so writes outside them are not checked`] };
  const { outside } = outsideScope(projectRoot, id, changedFiles(projectRoot, { untracked: true }).files);
  if (outside.length === 0) return { block: false, lines: [] };
  const block = scopeMode(projectRoot) === "block";
  return {
    block,
    lines: [`${outside.length} changed file${outside.length === 1 ? "" : "s"} outside the cards' Files: ${outside.slice(0, 5).join(", ")}${outside.length > 5 ? ", …" : ""} — name ${outside.length === 1 ? "it" : "them"} in a card, or \`doctrina change scope ${id} --add <path> --reason "<why>"\`; if other work wrote ${outside.length === 1 ? "it" : "them"}, commit or stash${block ? "" : " (scope is \"warn\": said, not blocking)"}`],
  };
}

