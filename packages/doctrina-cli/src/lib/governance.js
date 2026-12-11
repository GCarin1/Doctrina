// @ts-check
// Governed execution (change 0200).
//
// A change used to describe WHAT would happen and trust the agent with HOW
// MUCH. Nothing bounded the files it could touch, nothing recorded that a
// human had agreed to those bounds, and a gate that failed three times in a
// row was simply run a fourth. This module adds the missing contract:
//
//   Mode    — `- **Mode:** plan | apply | bounded` in the proposal. `plan`
//             writes nothing outside `.doctrina/`; `apply` is today's
//             behaviour; `bounded` may only close inside a scope a human
//             approved.
//   Scope   — a `## Scope` section of `write:`, `commands:`, `exclude:` and
//             `expires:` lines. Its hash is what a human approves, so an
//             agent that widens the scope after approval un-approves it.
//   Tasks   — `{depends: T1; covers: cap-C3; gate: <cmd>; kind: code;
//             tier: t1}` after a task's text: an execution graph the CLI
//             can order, check and hold each step to its own gate.
//   State   — `.doctrina/changes/<id>/state.json`, written only by the CLI:
//             gate failures per task and the human gate they escalate to.
//
// Every rule here is a blocker the `governance` gate reports; none is
// advice. The two human acts — approving a scope, lifting a human gate —
// need a terminal or the change id typed back, never a bare flag.

import path from "node:path";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { getHeader, parseChecklist } from "./doc-model.js";
import { isFile, read } from "./fs-ops.js";
import { parseAcceptanceCriteria } from "./criteria.js";
import { changedFiles } from "./git.js";
import { today } from "./dates.js";

export const MODES = Object.freeze(["plan", "apply", "bounded"]);
export const TASK_KINDS = Object.freeze(["code", "tests", "docs", "manual", "consolidation"]);
const SCOPE_KEYS = ["write", "commands", "exclude", "expires"];
const TASK_KEYS = ["depends", "covers", "gate", "kind", "tier"];

/** Escalate after this many failures of one task's gate; stop for a human after one more. */
export const ESCALATE_AFTER = 2;
export const HUMAN_GATE_AFTER = 3;

// ---------------------------------------------------------------------------
// Mode and scope
// ---------------------------------------------------------------------------

/** The proposal's mode: `{ mode, error }`. An absent header is `apply`. */
export function parseMode(proposalText) {
  const raw = getHeader(proposalText, "Mode");
  if (raw === null || raw === "") return { mode: "apply", error: null };
  const mode = raw.trim().toLowerCase().split(/\s/)[0];
  if (!MODES.includes(mode)) return { mode: "apply", error: `Mode "${raw}" is not one of ${MODES.join(" | ")}` };
  return { mode, error: null };
}

/**
 * The `## Scope` section: `{ declared, write, commands, exclude, expires, errors }`.
 * Each line is `- <key>: a, b, c`; globs are comma-separated, backticks optional.
 */
export function parseScope(proposalText) {
  const scope = { declared: false, write: [], commands: [], exclude: [], expires: null, errors: [] };
  const body = scopeSection(proposalText);
  if (body === null) return scope;
  for (const line of body.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/)) {
    const m = line.match(/^\s*-\s*([a-z]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (!SCOPE_KEYS.includes(key)) {
      scope.errors.push(`Scope line "${key}:" is not one of ${SCOPE_KEYS.join(", ")}`);
      continue;
    }
    scope.declared = true;
    const value = m[2].trim();
    if (key === "expires") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) scope.errors.push(`Scope "expires:" needs a YYYY-MM-DD date, got "${value}"`);
      else scope.expires = value;
      continue;
    }
    for (const item of value.split(",")) {
      const v = item.trim().replace(/^`|`$/g, "").trim();
      if (v) scope[key].push(v);
    }
  }
  return scope;
}

// The `## Scope` section exactly — the proposal template already has a
// `## Scope boundaries` section, which a prefix match would read instead.
function scopeSection(text) {
  const lines = String(text).split(/\r?\n/);
  const at = lines.findIndex((l) => /^##\s+Scope\s*$/i.test(l));
  if (at < 0) return null;
  const end = lines.findIndex((l, i) => i > at && /^#{1,2}\s+/.test(l));
  return lines.slice(at + 1, end < 0 ? lines.length : end).join("\n");
}

/** The 12-hex fingerprint a human approves: mode plus every scope line, normalised. */
export function scopeHash(mode, scope) {
  const canon = JSON.stringify({
    mode,
    write: [...scope.write].sort(),
    commands: [...scope.commands].sort(),
    exclude: [...scope.exclude].sort(),
    expires: scope.expires,
  });
  return createHash("sha256").update(canon).digest("hex").slice(0, 12);
}

/** `- **Scope approved:** <hash> on <date>` → `{ hash, date }`, or null. */
export function parseApproval(proposalText) {
  const raw = getHeader(proposalText, "Scope approved");
  if (!raw) return null;
  const m = raw.match(/^([0-9a-f]{12})\b(?:\s+on\s+(\d{4}-\d{2}-\d{2}))?/);
  return m ? { hash: m[1], date: m[2] ?? null } : { hash: raw.trim(), date: null };
}

/** Glob to RegExp: `**` crosses folders, `*` and `?` do not. */
export function globToRegExp(glob) {
  let re = "";
  const g = glob.replace(/\\/g, "/").replace(/^\.\//, "");
  for (let i = 0; i < g.length; i++) {
    const ch = g[i];
    if (ch === "*" && g[i + 1] === "*") {
      const slash = g[i + 2] === "/";
      re += slash ? "(?:.*/)?" : ".*";
      i += slash ? 2 : 1;
    } else if (ch === "*") re += "[^/]*";
    else if (ch === "?") re += "[^/]";
    else re += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  // A bare folder (`src/billing/`) means everything under it.
  if (g.endsWith("/")) re += ".*";
  return new RegExp(`^${re}$`);
}

const matchesAny = (p, globs) => globs.some((g) => globToRegExp(g).test(p));

/**
 * Whether a repository-relative path may be written under a change's mode and
 * scope. `.doctrina/**` is always writable: the change's own artifacts live
 * there, and so does the record of the work.
 */
export function mayWrite(mode, scope, relPath) {
  const p = relPath.replace(/\\/g, "/");
  if (p.startsWith(".doctrina/")) return true;
  if (mode === "plan") return false;
  if (matchesAny(p, scope.exclude)) return false;
  if (scope.write.length === 0) return mode !== "bounded";
  return matchesAny(p, scope.write);
}

// ---------------------------------------------------------------------------
// Tasks as a graph
// ---------------------------------------------------------------------------

/**
 * Every box in tasks.md with its id (a leading `T<n>`) and the attributes of
 * a trailing `{key: value; ...}` block. Ordinals match `change tick`'s.
 */
export function parseTasks(tasksText) {
  const out = [];
  let ordinal = 0;
  for (const box of parseChecklist(tasksText)) {
    ordinal += 1;
    const task = { ordinal, id: null, text: box.text, checked: box.checked, line: box.line, attrs: emptyAttrs(), errors: [] };
    const idm = box.text.match(/^\**(T\d+)\b\**[.:)]?\s*/);
    if (idm) task.id = idm[1];
    const am = box.text.match(/\{([^{}]*)\}\s*$/);
    if (am) {
      task.text = box.text.slice(0, am.index).trim();
      for (const part of am[1].split(";")) {
        if (!part.trim()) continue;
        const kv = part.match(/^\s*([a-z]+)\s*:\s*(.*?)\s*$/i);
        const key = kv?.[1].toLowerCase();
        if (!kv || !TASK_KEYS.includes(key ?? "")) {
          task.errors.push(`task ${task.id ?? `#${ordinal}`}: "${part.trim()}" is not one of ${TASK_KEYS.join(", ")}`);
          continue;
        }
        const value = kv[2].replace(/^`|`$/g, "");
        if (key === "depends" || key === "covers") task.attrs[key] = value.split(/[,\s]+/).filter(Boolean);
        else task.attrs[key] = value || null;
      }
    }
    out.push(task);
  }
  return out;
}

function emptyAttrs() {
  return { depends: [], covers: [], gate: null, kind: null, tier: null };
}

/**
 * Structural problems of a task graph: duplicate ids, unknown dependencies,
 * cycles, unknown kinds, and `covers` references that name no criterion.
 */
export function taskGraphErrors(projectRoot, tasks) {
  const errors = tasks.flatMap((t) => t.errors);
  const ids = new Map();
  for (const t of tasks) {
    if (!t.id) continue;
    if (ids.has(t.id)) errors.push(`task ${t.id} is declared twice`);
    ids.set(t.id, t);
  }
  for (const t of tasks) {
    const name = t.id ?? `#${t.ordinal}`;
    for (const d of t.attrs.depends) {
      if (!ids.has(d)) errors.push(`task ${name} depends on ${d}, which no task declares`);
    }
    if (t.attrs.kind && !TASK_KINDS.includes(t.attrs.kind)) {
      errors.push(`task ${name}: kind "${t.attrs.kind}" is not one of ${TASK_KINDS.join(", ")}`);
    }
    for (const ref of t.attrs.covers) {
      const problem = criterionProblem(projectRoot, ref);
      if (problem) errors.push(`task ${name} covers ${ref}: ${problem}`);
    }
  }
  const cycle = findCycle(ids);
  if (cycle) errors.push(`tasks depend on each other in a cycle: ${cycle.join(" → ")}`);
  return errors;
}

function criterionProblem(projectRoot, ref) {
  const m = ref.match(/^([a-z0-9][a-z0-9-]*)-C(\d+)$/i);
  if (!m) return "not a <capability>-C<n> reference";
  const specPath = path.join(projectRoot, ".doctrina", "specs", m[1], "spec.md");
  // A capability this change is creating has no spec yet; its delta is the
  // place the criterion lives, so only a spec that exists is held to it.
  if (!isFile(specPath)) return null;
  const n = Number(m[2]);
  return parseAcceptanceCriteria(read(specPath)).some((r) => r.n === n) ? null : `${m[1]} has no criterion ${n}`;
}

function findCycle(ids) {
  const state = new Map();
  const stack = [];
  const visit = (id) => {
    state.set(id, 1);
    stack.push(id);
    for (const d of ids.get(id)?.attrs.depends ?? []) {
      if (!ids.has(d)) continue;
      if (state.get(d) === 1) return [...stack.slice(stack.indexOf(d)), d];
      if (!state.get(d)) {
        const found = visit(d);
        if (found) return found;
      }
    }
    stack.pop();
    state.set(id, 2);
    return null;
  };
  for (const id of ids.keys()) {
    if (!state.get(id)) {
      const found = visit(id);
      if (found) return found;
    }
  }
  return null;
}

/** Unchecked tasks whose dependencies are all checked, in file order. */
export function readyTasks(tasks) {
  const done = new Set(tasks.filter((t) => t.checked && t.id).map((t) => t.id));
  return tasks.filter((t) => !t.checked && t.attrs.depends.every((d) => done.has(d)));
}

// ---------------------------------------------------------------------------
// state.json
// ---------------------------------------------------------------------------

const STATE_FILE = "state.json";

/** The change's execution state; a missing or unreadable file is a fresh state. */
export function readState(changeDir) {
  const file = path.join(changeDir, STATE_FILE);
  const fresh = { failures: {}, human_gate: null, history: [] };
  if (!isFile(file)) return fresh;
  try {
    return { ...fresh, ...JSON.parse(read(file)) };
  } catch {
    return fresh;
  }
}

export function writeState(changeDir, state) {
  writeFileSync(path.join(changeDir, STATE_FILE), JSON.stringify(state, null, 2) + "\n");
}

/**
 * Record one failure of a task's gate. Returns `{ count, escalate, humanGate }`:
 * past ESCALATE_AFTER the caller recommends a stronger approach, and at
 * HUMAN_GATE_AFTER the change stops until a human lifts the gate.
 */
export function recordGateFailure(changeDir, taskKey, gate, exitCode) {
  const state = readState(changeDir);
  const prev = state.failures[taskKey] ?? { gate, count: 0 };
  const count = prev.gate === gate ? prev.count + 1 : 1;
  state.failures[taskKey] = { gate, count, last_exit: exitCode, last: today() };
  const humanGate = count >= HUMAN_GATE_AFTER;
  if (humanGate && !state.human_gate) {
    state.human_gate = { task: taskKey, reason: `gate \`${gate}\` failed ${count} times`, since: today() };
  }
  state.history.push({ at: today(), event: "gate-failed", task: taskKey, gate, exit: exitCode });
  writeState(changeDir, state);
  return { count, escalate: count >= ESCALATE_AFTER, humanGate };
}

export function recordGatePass(changeDir, taskKey, gate) {
  const state = readState(changeDir);
  if (!state.failures[taskKey] && !isFile(path.join(changeDir, STATE_FILE))) return;
  delete state.failures[taskKey];
  state.history.push({ at: today(), event: "gate-passed", task: taskKey, gate });
  writeState(changeDir, state);
}

/** Lift the human gate, keeping who-and-why in the history. */
export function liftHumanGate(changeDir, reason) {
  const state = readState(changeDir);
  const was = state.human_gate;
  if (was) delete state.failures[was.task];
  state.human_gate = null;
  state.history.push({ at: today(), event: "unblocked", task: was?.task ?? null, reason });
  writeState(changeDir, state);
  return was;
}

// ---------------------------------------------------------------------------
// The governance gate
// ---------------------------------------------------------------------------

/**
 * Everything that stops a change from closing on governance grounds. Each
 * entry is one sentence that names its remedy.
 */
export function governanceBlockers(projectRoot, changeDir) {
  const out = [];
  const id = path.basename(changeDir);
  const proposalPath = path.join(changeDir, "proposal.md");
  if (!isFile(proposalPath)) return out;
  const text = read(proposalPath);
  const { mode, error } = parseMode(text);
  if (error) out.push(error);
  const scope = parseScope(text);
  out.push(...scope.errors);

  if (mode === "bounded" && !scope.declared) {
    out.push(`Mode is bounded but the proposal declares no ## Scope — write its write:/commands:/expires: lines`);
  }
  if (scope.declared || mode === "bounded") {
    const approval = parseApproval(text);
    const hash = scopeHash(mode, scope);
    if (mode === "bounded" && !approval) {
      out.push(`the bounded scope was never approved — a human runs \`doctrina change approve ${id}\``);
    }
    if (approval && approval.hash !== hash) {
      out.push(`the scope changed after it was approved (approved ${approval.hash}, now ${hash}) — a human re-runs \`doctrina change approve ${id}\``);
    }
    if (scope.expires && scope.expires < today()) {
      out.push(`the scope expired on ${scope.expires} — extend expires: and have it re-approved`);
    }
  }
  if (mode === "plan" || scope.write.length > 0 || scope.exclude.length > 0 || mode === "bounded") {
    const changed = changedFiles(projectRoot);
    if (changed.ok) {
      const outside = changed.files.filter((f) => !mayWrite(mode, scope, f));
      if (outside.length > 0) {
        const shown = outside.slice(0, 5).join(", ") + (outside.length > 5 ? ` and ${outside.length - 5} more` : "");
        out.push(mode === "plan"
          ? `a plan-mode change wrote outside .doctrina/: ${shown}`
          : `files written outside the declared scope: ${shown}`);
      }
    }
  }

  const state = readState(changeDir);
  if (state.human_gate) {
    out.push(`stopped for a human: ${state.human_gate.reason} (task ${state.human_gate.task}) — a human runs \`doctrina change unblock ${id} --reason "<why>"\``);
  }

  const tasksPath = path.join(changeDir, "tasks.md");
  if (isFile(tasksPath)) out.push(...taskGraphErrors(projectRoot, parseTasks(read(tasksPath))));
  return out;
}
