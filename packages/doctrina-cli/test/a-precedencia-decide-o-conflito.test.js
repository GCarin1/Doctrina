// @ts-check
// Change 0365 (ADR 0045, plan item 4.3): when rules conflict, one order
// decides — secrets and data, decisions, specs, scope, skills, the agent's
// preference — and a request against a decision, or a same-level conflict,
// stops. `prime --rules` prints the order; every task card carries it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { PRECEDENCE } from "../src/lib/precedence.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the order is fixed, printed by prime --rules and carried by every card", () => {
  assert.equal(PRECEDENCE.length, 6);
  assert.match(PRECEDENCE[0], /secrets/);
  assert.match(PRECEDENCE[1], /decisions/);
  assert.match(PRECEDENCE[5], /preference/);
  const dir = mkdtempSync(path.join(os.tmpdir(), "precedence-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  try {
    run(["init", "--non-interactive", "--project-name", "p"]);
    const rules = run(["prime", "--rules"]).stdout;
    assert.match(rules, /Precedence {2}\(highest first — ADR 0045\)\n {4}1\. protection of data and secrets/);
    assert.match(rules, /stop and propose superseding the decision/);
    run(["work", "--chore", "tidy things", "--id", "0001-tidy", "--quiet"]);
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-tidy", "tasks.md"), "# Tasks\n\n- [ ] tidy\n  Files: a.js\n");
    const card = run(["change", "card", "0001-tidy"]).stdout;
    assert.match(card, /Precedence, highest first: 1 protection of data and secrets › 2 accepted decisions › 3 the capability specs › 4 the change's scope › 5 skills › 6 the agent's own preference/);
    assert.match(card, /a request against an accepted decision, or two rules of one level in conflict, stops: report it/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
