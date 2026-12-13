// @ts-check
// Change 0353: two of the study branch's adversary findings (its change
// 0202), asked where 0.28 already asks everything before an apply — and not
// as a separate review nobody ran:
//   - `Affects specs:` naming a capability the change has no delta for (or
//     a delta for one it does not name) stops the close before the apply;
//   - an open question is NOT a blocker: the branch's dogfood showed an agent
//     deleting the question to pass. `change check` lists it, and the close's
//     sentence for the human repeats it.
// And `decision new --light` (its change 0201): Context, Decision,
// Consequences.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

/** @param {string} dir */
function project(dir) {
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  for (const cap of ["cart", "billing"]) {
    run(["spec", "new", cap, "--purpose", `The ${cap}.`, "--requirement", `ubiquitous: The system shall keep the ${cap}.`, "--criterion", "[unverified] it holds", "--realizes", "n/a — test", "--implementation", "planned — test"]);
  }
  writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "ok", run: "node -e \"\"" }] }));
  return run;
}

/** @param {string} dir @param {string} id @param {string} questions */
function finish(dir, id, questions) {
  const ch = path.join(dir, ".doctrina", "changes", id);
  writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [x] the work\n");
  writeFileSync(path.join(ch, "proposal.md"), readFileSync(path.join(ch, "proposal.md"), "utf8")
    .replace("<!-- The shape of the change: artifacts created or modified, specs affected. -->", "- the work.")
    .replace(/(## Open questions\n\n<!--[^>]*-->)/, `$1\n${questions}`)
    .replace(/^- \[ \]/gm, "- [x]"));
}

test("Affects specs naming a capability with no delta stops the close before the apply, naming the fix", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0353-"));
  try {
    const run = project(dir);
    run(["work", "cupom", "--id", "0001-cupom", "--capability", "cart", "--quiet"]);
    assert.equal(run(["change", "delta", "0001-cupom", "cart", "--criterion", "[unverified] a coupon discounts", "--bump", "minor"]).status, 0);
    const p = path.join(dir, ".doctrina", "changes", "0001-cupom", "proposal.md");
    writeFileSync(p, readFileSync(p, "utf8").replace(/^(- \*\*Affects specs:\*\*).*$/m, "$1 cart, billing"));
    finish(dir, "0001-cupom", "");
    const check = run(["change", "check", "0001-cupom"]);
    assert.notEqual(check.status, 0);
    assert.match(check.stdout, /✗ \[close\] the proposal's Affects specs names "billing", and the change carries no delta for it — `doctrina change fill 0001-cupom --affects "cart"` sets the header to the capabilities the deltas change, or write its delta/);
    const close = run(["close", "0001-cupom"]);
    assert.notEqual(close.status, 0);
    assert.match(close.stderr, /close stopped before applying anything[\s\S]*Affects specs names "billing"/);
    assert.match(readFileSync(p, "utf8"), /- \*\*Status:\*\* proposed/, "nothing was applied");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an open question never blocks: change check lists it and the close's sentence for the human repeats it", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0353b-"));
  try {
    const run = project(dir);
    run(["work", "cupom", "--id", "0001-cupom", "--capability", "cart", "--quiet"]);
    assert.equal(run(["change", "delta", "0001-cupom", "cart", "--criterion", "[unverified] a coupon discounts", "--bump", "minor"]).status, 0);
    finish(dir, "0001-cupom", "- Do coupons stack? Product decides.");
    const check = run(["change", "check", "0001-cupom"]);
    assert.equal(check.status, 0, check.stdout);
    assert.match(check.stdout, /\? open question \(the close names it to the human\): Do coupons stack\? Product decides\./);
    const close = run(["close", "0001-cupom"]);
    assert.equal(close.status, 0, close.stdout + close.stderr);
    assert.match(close.stdout, /Tell the human: change 0001-cupom is closed — archived at [^;]+; it leaves an open question for you: "Do coupons stack\? Product decides\."/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("decision new --light writes Context, Decision and Consequences only, and validates", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0353c-"));
  try {
    const run = project(dir);
    assert.equal(run(["decision", "new", "money is integer cents", "--light"]).status, 0);
    const file = readdirSync(path.join(dir, ".doctrina", "decisions")).find((f) => f.startsWith("0001-")) ?? "";
    const text = readFileSync(path.join(dir, ".doctrina", "decisions", file), "utf8");
    assert.deepEqual(text.match(/^## .*/gm), ["## Context", "## Decision", "## Consequences"]);
    assert.equal(run(["validate"]).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
