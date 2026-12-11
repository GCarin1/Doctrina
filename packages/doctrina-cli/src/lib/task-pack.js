// @ts-check
// The per-task context pack (change 0200).
//
// A capability pack answers "what is true about this area". A task needs
// less and sharper: the criteria it must make true, the rules it must not
// break, and the files it is about — labelled by HOW to read them, because
// an agent that copies an example as if it were a rule, or reads a
// forbidden pattern as a suggestion, fails with the right text in front of
// it. Every capsule carries one of three labels:
//
//   normative     — must hold: the task, the scope, covered criteria, the
//                   capability's requirements.
//   anti-pattern  — must not appear: the capability's must-not requirements
//                   and, when the project opted in, its lessons.
//   illustrative  — shows a shape, binds nothing: files the task names.
//
// The pack carries a fingerprint so a run can record exactly which context
// a task was executed with.

import path from "node:path";
import { createHash } from "node:crypto";
import { getHeader } from "./doc-model.js";
import { isDir, isFile, read } from "./fs-ops.js";
import { parseAcceptanceCriteria, parseRequirements } from "./criteria.js";
import { parseScope, parseTasks } from "./governance.js";
import { estimateTokens } from "./meter.js";
import { loadOptions } from "./config.js";
import { lessonsFor } from "./lessons.js";


const ILLUSTRATIVE_LINES = 60;

/**
 * Build the pack for `<change-id>#<task>` (task as `T3` or an ordinal `3`).
 * Returns `{ error }` or `{ capsules, hash, tokens, task, changeId }`.
 */
export function buildTaskPack(projectRoot, ref) {
  const m = String(ref).match(/^([^#\s]+)#(T?\d+)$/);
  if (!m) return { error: `"${ref}" is not <change-id>#<task> (e.g. 0042-export#T2)` };
  const [, changeId, taskRef] = m;
  const changeDir = path.join(projectRoot, ".doctrina", "changes", changeId);
  if (!isDir(changeDir)) return { error: `no open change "${changeId}"` };
  const tasksPath = path.join(changeDir, "tasks.md");
  const tasks = isFile(tasksPath) ? parseTasks(read(tasksPath)) : [];
  const task = /^T/.test(taskRef)
    ? tasks.find((t) => t.id === taskRef)
    : tasks.find((t) => t.ordinal === Number(taskRef));
  if (!task) return { error: `${changeId} has no task ${taskRef} (it declares ${tasks.length})` };

  const proposal = isFile(path.join(changeDir, "proposal.md")) ? read(path.join(changeDir, "proposal.md")) : "";
  const capsules = [];
  const add = (kind, label, text) => capsules.push({ kind, label, text: text.trim() });

  const attrs = Object.entries(task.attrs)
    .filter(([, v]) => (Array.isArray(v) ? v.length : v))
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`);
  add("normative", `task ${task.id ?? `#${task.ordinal}`}`, [task.text, ...attrs].join("\n"));

  const scope = parseScope(proposal);
  if (scope.declared) {
    add("normative", "scope", [
      `write: ${scope.write.join(", ") || "(anything)"}`,
      scope.exclude.length ? `exclude: ${scope.exclude.join(", ")}` : "",
      scope.commands.length ? `commands: ${scope.commands.join(", ")}` : "",
      scope.expires ? `expires: ${scope.expires}` : "",
    ].filter(Boolean).join("\n"));
  }

  // The capabilities the task is about: those its covered criteria name, or
  // — when it covers none — the ones the change declares it affects.
  const covered = task.attrs.covers.map((r) => r.match(/^([a-z0-9][a-z0-9-]*)-C(\d+)$/i)).filter(Boolean);
  const caps = covered.length
    ? [...new Set(covered.map((c) => /** @type {RegExpMatchArray} */ (c)[1]))]
    : (getHeader(proposal, "Affects specs") ?? "").split(/[,\s]+/).filter((s) => /^[a-z0-9][a-z0-9-]*$/.test(s));

  for (const cap of caps) {
    const text = specText(projectRoot, changeDir, cap);
    if (!text) continue;
    const criteria = parseAcceptanceCriteria(text);
    for (const c of covered.filter((x) => x && x[1] === cap)) {
      const row = criteria.find((r) => r.n === Number(/** @type {RegExpMatchArray} */ (c)[2]));
      if (row) add("normative", `${cap}-C${row.n}`, row.body);
    }
    const reqs = parseRequirements(text);
    const must = reqs.filter((r) => !/unwanted|must-not/i.test(r.section));
    const mustNot = reqs.filter((r) => /unwanted|must-not/i.test(r.section));
    if (must.length) add("normative", `${cap} requirements`, must.map((r) => r.text).join("\n"));
    if (mustNot.length) add("anti-pattern", `${cap} must-not`, mustNot.map((r) => r.text).join("\n"));
  }

  // Lessons bite the same capabilities, and only when the project opted in
  // (change 0201): a lesson is a rule learned once, not yet promoted.
  if (loadOptions(projectRoot).lessons) {
    for (const l of lessonsFor(projectRoot, caps)) add("anti-pattern", `lesson ${l.name}`, l.rule);
  }

  for (const rel of [...new Set([...task.text.matchAll(/`([^`\s]+\.[A-Za-z0-9]+)`/g)].map((x) => x[1]))]) {
    const abs = path.join(projectRoot, rel);
    if (!isFile(abs)) continue;
    const lines = read(abs).split(/\r?\n/);
    const shown = lines.slice(0, ILLUSTRATIVE_LINES).join("\n");
    add("illustrative", rel, lines.length > ILLUSTRATIVE_LINES ? `${shown}\n… (${lines.length - ILLUSTRATIVE_LINES} more lines)` : shown);
  }

  const body = capsules.map((c) => `${c.kind}\u0000${c.label}\u0000${c.text}`).join("\u0001");
  const hash = createHash("sha256").update(body).digest("hex").slice(0, 12);
  const tokens = capsules.reduce((n, c) => n + estimateTokens(c.text), 0);
  return { capsules, hash, tokens, task, changeId };
}

// The spec as it stands, or — for a capability this change is creating —
// the body of its ADDED delta.
function specText(projectRoot, changeDir, cap) {
  const spec = path.join(projectRoot, ".doctrina", "specs", cap, "spec.md");
  if (isFile(spec)) return read(spec);
  const delta = path.join(changeDir, "specs", cap, "delta.md");
  return isFile(delta) ? read(delta) : null;
}
