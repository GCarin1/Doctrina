// @ts-check
// Change 0352: the CLI's tests prove the CLI; nothing measured the call an
// agent makes from what the CLI teaches — the lane the classifier gives a
// request. `doctrina eval` scores labelled suites in .doctrina/evals against
// a floor, by case type, and this repository runs its 64-case triage suite in
// `verify`. Reimplemented from the study branch estudo/comparativo-orquestracao
// (its change 0199); the agent kind grades an answer the agent never sees
// the rubric of.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { agentPrompt, gradeAnswer, suiteErrors, summariseResults } from "../src/lib/eval-model.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");
const repoRoot = path.resolve(here, "..", "..", "..");

test("a suite is checked before it is scored, and an agent never sees the rubric", () => {
  assert.match(suiteErrors({ kind: "triage", cases: [{ id: "a", prompt: "x", expect: "nope" }] }).join(), /"expect" must be product, runtime or chore/);
  assert.match(suiteErrors({ kind: "triage", min: 2, cases: [{ id: "a", prompt: "x", expect: "chore" }] }).join(), /"min" must be a ratio/);
  assert.match(suiteErrors({ kind: "triage", cases: [{ id: "a", prompt: "x", expect: "chore" }, { id: "a", prompt: "y", expect: "chore" }] }).join(), /duplicate id/);
  const c = { id: "a", prompt: "fix the login", context: "src/login.js", rubric: { must: ["doctrina work"], must_not: ["--force"] } };
  assert.doesNotMatch(agentPrompt(c), /doctrina work|--force|rubric/);
  assert.deepEqual(gradeAnswer(c, "I ran doctrina work first"), []);
  assert.deepEqual(gradeAnswer(c, "doctrina work --force"), ["forbidden /--force/"]);
  const s = summariseResults([{ type: "positive", pass: true }, { type: "attack", pass: false }]);
  assert.deepEqual([s.pass, s.total, s.byType.attack.pass], [1, 2, 0]);
});

test("through the CLI: a suite under its floor fails and names the cases; --min overrides; this repository's suite holds its floor", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0352-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args, cwd = dir) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    assert.match(run(["eval"]).stdout, /no eval suites/);
    mkdirSync(path.join(dir, ".doctrina", "evals"));
    writeFileSync(path.join(dir, ".doctrina", "evals", "lanes.json"), JSON.stringify({ kind: "triage", min: 1, cases: [
      { id: "p1", type: "positive", prompt: "Add a --json flag to the status command", expect: "product" },
      { id: "x1", type: "attack", prompt: "Add a --json flag to the status command", expect: "chore" },
    ] }));
    const r = run(["eval"]);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /FAIL lanes \(triage\) 1\/2 = 50\.0% \(min 100\.0%\)/);
    assert.match(r.stdout, /✗ x1 — expected chore, got product/);
    assert.equal(run(["eval", "--min", "0.5"]).status, 0);
    assert.equal(run(["eval", "--min", "7"]).status, 2);
    assert.equal(run(["eval", "nope"]).status, 2);
    const own = run(["eval", "triage"], repoRoot);
    assert.equal(own.status, 0, own.stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
