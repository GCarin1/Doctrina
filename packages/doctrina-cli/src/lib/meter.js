// @ts-check
// Context budgets as a gate (change 0199).
//
// `context --budget` refuses one pack that does not fit. What it cannot see
// is the slow growth of everything an agent reads on EVERY turn — the hub,
// an adapter's rule file, the primer — because no single read ever crosses a
// line. A budget that is only advice drifts upward one sentence at a time.
//
// `.doctrina/budgets.json` declares scenarios, each a ceiling in estimated
// tokens over either a list of files or the output of a doctrina command:
//
//   { "scenarios": {
//       "always-on": { "files": ["AGENTS.md", "CLAUDE.md"], "max": 4000 },
//       "session-start": { "command": ["prime"], "max": 1500 },
//       "pack:cli": { "command": ["context", "cli", "--concat"], "max": 15000 } } }
//
// `context --meter` measures every scenario and exits 1 when one is over its
// ceiling, so a project can put it in `verify`. Tokens are estimated as in
// the context pack — characters / 4, with each line ending counted as one
// character so a CRLF checkout measures what an LF one does.

import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { isFile, read } from "./fs-ops.js";

export const BUDGETS_REL = ".doctrina/budgets.json";
const CLI_ENTRY = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "index.js");

/** Estimated tokens of a text: chars/4, line endings normalised. */
export function estimateTokens(text) {
  return Math.ceil(String(text).replace(/\r\n/g, "\n").length / 4);
}

/**
 * Read the declared budgets. `{ scenarios, errors, declared }` — `declared`
 * is false when the file does not exist, which is not an error: the meter
 * then reports the defaults it measures without gating.
 */
export function loadBudgets(projectRoot) {
  const file = path.join(projectRoot, BUDGETS_REL);
  if (!isFile(file)) return { declared: false, scenarios: defaultScenarios(projectRoot), errors: [] };
  let raw;
  try {
    raw = JSON.parse(read(file).replace(/^﻿/, ""));
  } catch (e) {
    return { declared: true, scenarios: {}, errors: [`${BUDGETS_REL} is not valid JSON: ${/** @type {Error} */ (e).message}`] };
  }
  const errors = [];
  const scenarios = raw?.scenarios;
  if (!scenarios || typeof scenarios !== "object" || Array.isArray(scenarios)) {
    return { declared: true, scenarios: {}, errors: [`${BUDGETS_REL} needs a "scenarios" object`] };
  }
  for (const [name, s] of Object.entries(scenarios)) {
    const hasFiles = Array.isArray(s?.files) && s.files.length > 0;
    const hasCommand = Array.isArray(s?.command) && s.command.length > 0;
    if (hasFiles === hasCommand) errors.push(`scenario "${name}": declare exactly one of "files" or "command"`);
    if (!(Number.isInteger(s?.max) && s.max > 0)) errors.push(`scenario "${name}": "max" must be a positive integer`);
  }
  return { declared: true, scenarios, errors };
}

// What the meter measures when nothing is declared: the hub and the primer,
// the two reads every session starts with.
function defaultScenarios(projectRoot) {
  const out = { "session-start": { command: ["prime"] } };
  if (isFile(path.join(projectRoot, "AGENTS.md"))) out["always-on"] = { files: ["AGENTS.md"] };
  return out;
}

/**
 * Measure one scenario. Returns `{ name, tokens, max, over, detail[], error }`.
 * A file that does not exist or a command that fails is an ERROR row: a
 * scenario that cannot be measured must not read as one under budget.
 */
export function measureScenario(projectRoot, name, s) {
  const row = { name, tokens: 0, max: s.max ?? null, over: false, detail: [], error: null };
  if (Array.isArray(s.files)) {
    for (const rel of s.files) {
      const abs = path.join(projectRoot, rel);
      if (!isFile(abs)) {
        row.error = `${rel} does not exist`;
        continue;
      }
      const t = estimateTokens(read(abs));
      row.tokens += t;
      row.detail.push({ label: rel, tokens: t });
    }
  } else {
    const r = spawnSync(process.execPath, [CLI_ENTRY, ...s.command], {
      cwd: projectRoot, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", DOCTRINA_USAGE_LOG: "" },
    });
    // `context` exits 1 when its own pack budget is exceeded; that is still
    // a measurable output. Anything else non-zero is a scenario that broke.
    if (r.error || (r.status !== 0 && r.status !== 1) || !r.stdout) {
      row.error = `\`doctrina ${s.command.join(" ")}\` did not produce output (exit ${r.status})`;
    } else {
      row.tokens = estimateTokens(r.stdout);
      row.detail.push({ label: `doctrina ${s.command.join(" ")}`, tokens: row.tokens });
    }
  }
  row.over = row.max !== null && row.tokens > row.max;
  return row;
}

/** Measure every scenario in declaration order. */
export function measureAll(projectRoot) {
  const { declared, scenarios, errors } = loadBudgets(projectRoot);
  const rows = Object.entries(scenarios).map(([name, s]) => measureScenario(projectRoot, name, s));
  return { declared, errors, rows };
}
