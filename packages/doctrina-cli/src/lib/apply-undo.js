// @ts-check
// Change 0317 (ADR 0039): the close undoes its own apply when a later gate
// stops it.
//
// The preflight of change 0310 asks, before the apply, every gate that can be
// asked without the applied tree — coverage of the projected specs, the docs
// and changelog gates. The rest cannot: verify runs the project's own checks
// (an E2E suite, a database), and those run against the tree the apply
// leaves. A field report (round 0035, P1) still found the specs rewritten
// after an E2E failure. So the close takes a copy of every file the apply
// writes before it runs, and puts the copy back when a step before the
// archive stops it: a stopped close leaves the project as it found it.
import { existsSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { walk } from "./fs-ops.js";
import { parseCapabilityFromDelta } from "./doc-model.js";

/**
 * @typedef {{ files: Map<string, Buffer | null>, dirs: string[] }} ApplySnapshot
 */

/**
 * The files `change apply` may write for this change, as they are now: each
 * delta's target spec (absent ones recorded as absent, with the folder the
 * apply would create), the proposal, the tasks and the index.
 *
 * @param {string} projectRoot
 * @param {string} changeDir  absolute
 * @returns {ApplySnapshot}
 */
export function snapshotApply(projectRoot, changeDir) {
  /** @type {Map<string, Buffer | null>} */
  const files = new Map();
  /** @type {string[]} */
  const dirs = [];
  const take = (/** @type {string} */ p) => {
    if (!files.has(p)) files.set(p, existsSync(p) ? readFileSync(p) : null);
  };
  for (const deltaPath of walk(path.join(changeDir, "specs")).filter((p) => p.endsWith("delta.md"))) {
    const cap = parseCapabilityFromDelta(readFileSync(deltaPath, "utf8"), deltaPath);
    if (!cap) continue;
    const specDir = path.join(projectRoot, ".doctrina", "specs", cap);
    if (!existsSync(specDir)) dirs.push(specDir);
    take(path.join(specDir, "spec.md"));
  }
  take(path.join(changeDir, "proposal.md"));
  take(path.join(changeDir, "tasks.md"));
  take(path.join(projectRoot, ".doctrina", "index.json"));
  return { files, dirs };
}

/**
 * Put every file back as the snapshot holds it. A file that did not exist is
 * removed, and a spec folder the apply created is removed once empty. A file
 * whose folder is gone (the change was archived) is left alone. Returns the
 * paths it changed, relative to the project root.
 *
 * @param {string} projectRoot
 * @param {ApplySnapshot} snapshot
 * @returns {string[]}
 */
export function restoreApply(projectRoot, snapshot) {
  /** @type {string[]} */
  const restored = [];
  for (const [p, before] of snapshot.files) {
    const now = existsSync(p) ? readFileSync(p) : null;
    if (before === null) {
      if (now !== null) { unlinkSync(p); restored.push(p); }
      continue;
    }
    if (now !== null && now.equals(before)) continue;
    const dir = path.dirname(p);
    if (!existsSync(dir)) {
      // A spec folder a REMOVED delta emptied comes back; a change folder
      // that moved to the archive does not.
      if (!dir.startsWith(path.join(projectRoot, ".doctrina", "specs") + path.sep)) continue;
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(p, before);
    restored.push(p);
  }
  for (const dir of snapshot.dirs) {
    if (existsSync(dir) && readdirSync(dir).length === 0) rmdirSync(dir);
  }
  return restored.map((p) => path.relative(projectRoot, p).split(path.sep).join("/"));
}
