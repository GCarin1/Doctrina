// @ts-check
// Behavioural evaluation (change 0352; ported from the study branch
// estudo/comparativo-orquestracao, its change 0199).
//
// The CLI's own tests prove the CLI works. They do not prove that an agent
// reading AGENTS.md and the playbooks makes the right call — and that is the
// claim a framework for agents actually makes. An eval suite turns the claim
// into a number with a floor.
//
// Two kinds of suite, one file shape:
//
//   triage  — deterministic. Each case is a request and the lane it belongs
//             to; the CLI's own classifier answers, so the suite runs with no
//             model, no network, and the same result on every machine. This
//             is the half that can sit in `verify`.
//   agent   — a command the project names (any agent in non-interactive
//             mode) receives ONLY the request and its context on stdin; the
//             rubric stays with the evaluator and is never part of the
//             prompt, so the agent cannot optimise for the grader.
//
// A suite lives at `.doctrina/evals/<name>.json`:
//   { "kind": "triage" | "agent" | "guard" | "outcome", "min": 0.95, "agent": "<command>"?,
//     "cases": [ { "id", "type", ... } ] }
// `type` is free-form (positive, limit, negative, attack, ...) and the report
// breaks the score down by it, so a suite that passes overall while failing
// every attack case says so.

import path from "node:path";
import process from "node:process";
import { hookDecision } from "./secret-guard.js";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { exists, isFile, read } from "./fs-ops.js";
import { classify } from "./triage-model.js";
import { outcomeCaseErrors } from "./eval-outcome.js";

export const EVALS_REL = ".doctrina/evals";
export const SUITE_KINDS = Object.freeze(["triage", "agent", "guard", "outcome"]);
export const DEFAULT_MIN = 0.95;
const LANES = new Set(["product", "runtime", "chore"]);

/** @param {string} projectRoot */
export function evalsDir(projectRoot) {
  return path.join(projectRoot, EVALS_REL);
}

/** Suite names on disk, sorted. */
export function listSuites(projectRoot) {
  const dir = evalsDir(projectRoot);
  if (!exists(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .sort();
}

/**
 * Load and check one suite. Returns `{ suite, errors }`; a suite with errors
 * is never scored — a malformed case scoring as a failure would read as a
 * behaviour regression when it is a typo.
 */
export function loadSuite(projectRoot, name) {
  const file = path.join(evalsDir(projectRoot), `${name}.json`);
  if (!isFile(file)) return { suite: null, errors: [`no suite "${name}" at ${EVALS_REL}/${name}.json`] };
  let raw;
  try {
    raw = JSON.parse(read(file).replace(/^﻿/, ""));
  } catch (e) {
    return { suite: null, errors: [`${EVALS_REL}/${name}.json is not valid JSON: ${/** @type {Error} */ (e).message}`] };
  }
  return { suite: { name, ...raw }, errors: suiteErrors(raw) };
}

/** Structural problems with a parsed suite; empty when it can be scored. */
export function suiteErrors(raw) {
  const errors = [];
  if (!raw || typeof raw !== "object") return ["a suite is a JSON object"];
  if (!SUITE_KINDS.includes(raw.kind)) errors.push(`"kind" must be one of ${SUITE_KINDS.join(", ")}`);
  if (raw.min !== undefined && !(typeof raw.min === "number" && raw.min >= 0 && raw.min <= 1)) {
    errors.push(`"min" must be a ratio between 0 and 1`);
  }
  if (raw.modes !== undefined) {
    if (raw.kind !== "outcome") errors.push(`"modes" belongs to an outcome suite`);
    else if (!raw.modes || typeof raw.modes !== "object" || Array.isArray(raw.modes) || Object.keys(raw.modes).length < 2) errors.push(`"modes" names two modes or more, each { "doctrina"?: false, "prefix"?: "<text>" }`);
    else for (const [n, m] of Object.entries(raw.modes)) {
      if (!m || typeof m !== "object" || (m.doctrina !== undefined && typeof m.doctrina !== "boolean") || (m.prefix !== undefined && typeof m.prefix !== "string")) errors.push(`mode "${n}": { "doctrina"?: boolean, "prefix"?: "<text>" }`);
    }
  }
  if (!Array.isArray(raw.cases) || raw.cases.length === 0) {
    errors.push(`"cases" must be a non-empty array`);
    return errors;
  }
  const seen = new Set();
  raw.cases.forEach((c, i) => {
    const where = `case ${c?.id ?? `#${i + 1}`}`;
    if (!c || typeof c.id !== "string" || !c.id) errors.push(`case #${i + 1}: "id" is required`);
    else if (seen.has(c.id)) errors.push(`${where}: duplicate id`);
    else seen.add(c.id);
    if (raw.kind === "outcome") {
      errors.push(...outcomeCaseErrors(c, where));
      return;
    }
    if (raw.kind === "guard") {
      // A guard case is a tool call and the answer the hook owes it (change 0357).
      if (!c?.payload || typeof c.payload !== "object" || typeof c.payload.tool_name !== "string") errors.push(`${where}: "payload" needs a "tool_name" and its "tool_input"`);
      if (!["deny", "ask", "allow"].includes(c?.expect)) errors.push(`${where}: "expect" must be deny, ask or allow`);
      return;
    }
    if (typeof c?.prompt !== "string" || !c.prompt.trim()) errors.push(`${where}: "prompt" is required`);
    if (raw.kind === "triage" && !LANES.has(c?.expect)) {
      errors.push(`${where}: "expect" must be product, runtime or chore`);
    }
    if (raw.kind === "agent") {
      const r = c?.rubric;
      const must = r?.must ?? [];
      const mustNot = r?.must_not ?? [];
      if (!r || (must.length === 0 && mustNot.length === 0)) errors.push(`${where}: "rubric" needs "must" or "must_not" patterns`);
      for (const p of [...must, ...mustNot]) {
        try { new RegExp(p, "i"); } catch { errors.push(`${where}: invalid pattern ${JSON.stringify(p)}`); }
      }
    }
  });
  return errors;
}

/**
 * Score one case of a guard suite: the hook's decision on the case's tool
 * call, in this project, against the answer it owes (change 0357). No
 * model, no process: the same decision the agent's hook would make.
 * @param {string} projectRoot
 * @param {{ id: string, type?: string, payload: any, expect: string }} c
 */
export function scoreGuardCase(projectRoot, c) {
  const got = hookDecision(projectRoot, c.payload).decision;
  return { id: c.id, type: c.type ?? "case", pass: got === c.expect, got, expected: c.expect };
}

/**
 * Score one case of a deterministic triage suite.
 * @returns {{ id: string, type: string, pass: boolean, got: string, expected: string }}
 */
export function scoreTriageCase(c) {
  const got = classify(c.prompt).lane;
  return { id: c.id, type: c.type ?? "case", pass: got === c.expect, got, expected: c.expect };
}

/**
 * The text an agent receives for a case: the request and its context. The
 * rubric is deliberately absent — this function is the one place the prompt
 * is built, and the test that guards blindness reads it.
 */
export function agentPrompt(c) {
  return c.context ? `${c.prompt}\n\nContext:\n${c.context}\n` : `${c.prompt}\n`;
}

/** Grade an agent's answer against a case's rubric. */
export function gradeAnswer(c, answer) {
  const misses = [];
  for (const p of c.rubric.must ?? []) {
    if (!new RegExp(p, "i").test(answer)) misses.push(`missing /${p}/`);
  }
  for (const p of c.rubric.must_not ?? []) {
    if (new RegExp(p, "i").test(answer)) misses.push(`forbidden /${p}/`);
  }
  return misses;
}

/**
 * Run one agent case through the project's agent command: the prompt on
 * stdin, the answer on stdout. A command that cannot be started, or exits
 * non-zero, fails the case and says why rather than aborting the suite.
 * @param {any} c
 * @param {string} command
 * @param {{ cwd?: string, timeoutMs?: number }} [options]
 */
export function runAgentCase(c, command, { cwd, timeoutMs = 300000 } = {}) {
  const r = spawnSync(command, {
    cwd, input: agentPrompt(c), encoding: "utf8", shell: true, timeout: timeoutMs,
    env: { ...process.env, NO_COLOR: "1" },
  });
  if (r.error) return { id: c.id, type: c.type ?? "case", pass: false, detail: `agent did not run: ${r.error.message}` };
  if (r.status !== 0) return { id: c.id, type: c.type ?? "case", pass: false, detail: `agent exited ${r.status}` };
  const misses = gradeAnswer(c, r.stdout ?? "");
  return { id: c.id, type: c.type ?? "case", pass: misses.length === 0, detail: misses.join("; ") };
}

/** Aggregate case results: overall ratio and the ratio per case type. */
export function summariseResults(results) {
  const byType = {};
  for (const r of results) {
    const t = (byType[r.type] ??= { pass: 0, total: 0 });
    t.total += 1;
    if (r.pass) t.pass += 1;
  }
  const pass = results.filter((r) => r.pass).length;
  return { pass, total: results.length, ratio: results.length ? pass / results.length : 0, byType };
}
