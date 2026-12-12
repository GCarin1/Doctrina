// @ts-check
// Change 0355 (ADR 0043): "done" means proven. `change tick` ticked a task
// whose card said `Verify: <a command that always fails>` with exit 0. Now
// the tick runs the card's Verify, ticks only on a pass, and writes a
// receipt; the close runs again every ticked task whose receipt it cannot
// take as it is — none (ticked by hand), failed, a changed command, other
// code, or a receipt edited by hand — and stops before the apply on a
// failure.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { verifyOf } from "../src/lib/task-receipts.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

/** A project with one chore change whose tasks are the given cards. */
function project(/** @type {string[]} */ cards) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "receipts-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["verify", "--init"]);
  run(["work", "--chore", "tidy things", "--id", "0001-tidy", "--quiet"]);
  const ch = path.join(dir, ".doctrina", "changes", "0001-tidy");
  const proposal = path.join(ch, "proposal.md");
  writeFileSync(proposal, readFileSync(proposal, "utf8").replace(/## What\n\n[\s\S]*?\n## /, "## What\n\n- Tidy the scripts.\n\n## "));
  writeFileSync(path.join(ch, "tasks.md"), ["# Tasks", "", ...cards, ""].join("\n"));
  const receipts = () => JSON.parse(readFileSync(path.join(ch, "receipts.json"), "utf8")).tasks;
  return { dir, run, ch, receipts, tasks: path.join(ch, "tasks.md") };
}

const PASS = 'node -e "process.exit(0)"';
const FAIL = 'node -e "process.exit(3)"';

test("the Verify line is read as a command, a backticked command, a declaration, or nothing", () => {
  assert.deepEqual(verifyOf(["Verify: npm test"]), { kind: "run", command: "npm test" });
  assert.deepEqual(verifyOf(["Verify: `npm test -- auth` passes"]), { kind: "run", command: "npm test -- auth" });
  assert.deepEqual(verifyOf(["Verify: npm test", "Timeout: 30"]), { kind: "run", command: "npm test", timeout: 30 });
  assert.deepEqual(verifyOf(["Verify: manual — the total shows 402"]), { kind: "manual", seen: "the total shows 402" });
  assert.deepEqual(verifyOf(["Files: a.js"]), { kind: "none" });
});

test("tick runs the Verify: a failure is not ticked, --all stops at it, a pass and a declaration are, each with a receipt", () => {
  const p = project([
    "- [ ] first", `  Verify: ${PASS}`,
    "- [ ] second", `  Verify: ${FAIL}`,
    "- [ ] third", `  Verify: ${PASS}`,
    "- [ ] by eye", "  Verify: manual — the page shows the refund",
    "- [ ] said only", "  Verify: manual",
    "- [ ] no card line",
  ]);
  try {
    const all = p.run(["change", "tick", "0001-tidy", "--all"]);
    assert.equal(all.status, 1, all.stdout + all.stderr);
    assert.match(all.stdout, /run {3}task 1: node -e "process\.exit\(0\)"/, "the command is shown before it runs");
    assert.match(all.stderr, /✗ task 2 — its Verify exited 3; not ticked/);
    assert.match(all.stderr, /left:\s+boxes 3, 4, 5, 6/);
    let text = readFileSync(p.tasks, "utf8");
    assert.match(text, /- \[x\] first/);
    assert.match(text, /- \[ \] second/);
    assert.match(text, /- \[ \] third/);
    const r = p.receipts();
    assert.equal(r["1"].ok, true);
    assert.equal(r["1"].command, PASS);
    assert.match(String(r["1"].fingerprint), /^[0-9a-f]{64}$/);
    assert.equal(r["2"].ok, false);
    assert.equal(r["2"].exit, 3);

    assert.equal(p.run(["change", "tick", "0001-tidy", "3", "4", "6"]).status, 0);
    const said = p.run(["change", "tick", "0001-tidy", "5"]);
    assert.equal(said.status, 1);
    assert.match(said.stderr, /`Verify: manual` and not what was seen/);
    text = readFileSync(p.tasks, "utf8");
    assert.match(text, /- \[x\] by eye/);
    assert.match(text, /- \[ \] said only/);
    assert.equal(p.receipts()["4"].kind, "manual");
    assert.equal(p.receipts()["6"].kind, "none");
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("a Verify past its bound is killed and reported as HANG, not ticked", () => {
  const p = project(["- [ ] hangs", '  Verify: node -e "setInterval(() => {}, 1000)"', "  Timeout: 1"]);
  try {
    const r = p.run(["change", "tick", "0001-tidy", "1"]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /HANG: its Verify was still running after 1s; its process tree was killed/);
    assert.equal(p.receipts()["1"].timedOut, true);
    assert.match(readFileSync(p.tasks, "utf8"), /- \[ \] hangs/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("the close runs again a task ticked by hand, one whose receipt was edited, and one taken on other code; a failure stops it before the apply", () => {
  const p = project(["- [ ] proven", `  Verify: ${PASS}`, "- [ ] hand-ticked", `  Verify: ${FAIL}`]);
  try {
    assert.equal(p.run(["change", "tick", "0001-tidy", "1"]).status, 0);
    // Ticked by hand in tasks.md, with a Verify that fails.
    writeFileSync(p.tasks, readFileSync(p.tasks, "utf8").replace("- [ ] hand-ticked", "- [x] hand-ticked"));
    const check = p.run(["change", "check", "0001-tidy"]);
    assert.match(check.stdout, /task 2: the close runs its Verify again \(no receipt — ticked without running its Verify\)/);
    const refused = p.run(["close", "0001-tidy"]);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /close stopped before applying anything — a ticked task's Verify fails/);
    assert.match(refused.stderr, /task 2: node -e "process\.exit\(3\)" — exit 3/);
    assert.match(readFileSync(path.join(p.ch, "proposal.md"), "utf8"), /\*\*Status:\*\* proposed/, "nothing was applied");

    // The fix lands; a receipt edited by hand and code changed since the tick are run again too.
    writeFileSync(p.tasks, readFileSync(p.tasks, "utf8").replace(FAIL, PASS));
    const receipts = JSON.parse(readFileSync(path.join(p.ch, "receipts.json"), "utf8"));
    receipts.tasks["1"].durationMs = 1;
    writeFileSync(path.join(p.ch, "receipts.json"), JSON.stringify(receipts, null, 2));
    writeFileSync(path.join(p.dir, "code.js"), "export const x = 1;\n");
    const closed = p.run(["close", "0001-tidy"]);
    assert.equal(closed.status, 0, closed.stdout + closed.stderr);
    assert.match(closed.stdout, /run {3}task 1: .* — its receipt does not match the seal/);
    assert.match(closed.stdout, /ok re-ran the Verify of 2 tasks — passed; receipts refreshed/);
    assert.match(closed.stdout, /Tell the human: change 0001-tidy is closed/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("a receipt whose code changed since the tick is run again; an unchanged one is not", () => {
  const p = project(["- [ ] proven", `  Verify: ${PASS}`, "- [ ] declared", "  Verify: manual — looked at the page"]);
  try {
    assert.equal(p.run(["change", "tick", "0001-tidy", "--all"]).status, 0);
    assert.doesNotMatch(p.run(["change", "check", "0001-tidy"]).stdout, /the close runs its Verify again/);
    writeFileSync(path.join(p.dir, "code.js"), "export const x = 2;\n");
    assert.match(p.run(["change", "check", "0001-tidy"]).stdout, /task 1: the close runs its Verify again \(the code changed since the tick\)/);
    const closed = p.run(["close", "0001-tidy"]);
    assert.equal(closed.status, 0, closed.stdout + closed.stderr);
    assert.match(closed.stdout, /task 2 was declared by hand \(Verify: manual\), not run/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
