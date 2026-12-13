// @ts-check
// Change 0356: the same Verify failing again and again is a cost that grows
// with no warning. The receipts count a task's failures in a row: the second
// says to change the approach and shows both attempts, the third stops
// `change tick` and `close` until a person records a decision with `change
// unblock` — which runs only in an interactive terminal, so an agent's
// shell cannot lift its own stop. A pass, or the decision, starts the count
// again; another command, text or position does not (change 0396).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { readReceiptsFile, recordUnblock, stoppedTasks, writeReceipt } from "../src/lib/task-receipts.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const FAIL = 'node -e "console.error(\'boom at parse\'); process.exit(1)"';

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "stop-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["verify", "--init"]);
  run(["work", "--chore", "tidy things", "--id", "0001-tidy", "--quiet"]);
  const ch = path.join(dir, ".doctrina", "changes", "0001-tidy");
  writeFileSync(path.join(ch, "tasks.md"), ["# Tasks", "", "- [ ] flaky", `  Verify: ${FAIL}`, ""].join("\n"));
  return { dir, run, ch };
}

test("the count: a pass resets it, a decision starts again, another command does not", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "stop-unit-"));
  try {
    const fail = (/** @type {string} */ command, /** @type {string} */ at) => writeReceipt(dir, dir, { task: 1, text: "t", kind: "run", command, ok: false, exit: 1, at }, { output: "line one\nboom\n" });
    fail("a", "2026-01-01T00:00:01Z");
    fail("a", "2026-01-01T00:00:02Z");
    assert.equal(readReceiptsFile(dir).tasks["1"].failures, 2);
    assert.equal(readReceiptsFile(dir).tasks["1"].attempts?.[1].tail, "line one | boom");
    fail("b", "2026-01-01T00:00:03Z");
    assert.equal(readReceiptsFile(dir).tasks["1"].failures, 3, "the count is the task's, not the command's");
    assert.deepEqual(readReceiptsFile(dir).tasks["1"].verifyChanged, [{ at: "2026-01-01T00:00:03Z", from: "a", to: "b", failures: 2 }]);
    assert.deepEqual(stoppedTasks(dir).map((t) => t.task), [1]);
    assert.deepEqual(recordUnblock(dir, dir, { reason: "split the parser" }), [1]);
    assert.equal(stoppedTasks(dir).length, 0);
    assert.equal(readReceiptsFile(dir).unblocks[0].reason, "split the parser");
    assert.equal(recordUnblock(dir, dir, { reason: "again" }), null, "nothing stopped, nothing recorded");
    fail("b", "2026-01-01T00:00:06Z");
    assert.equal(readReceiptsFile(dir).tasks["1"].failures, 1, "the decision starts the count again");
    writeReceipt(dir, dir, { task: 1, text: "t", kind: "run", command: "b", ok: true, exit: 0, at: "2026-01-01T00:00:07Z" });
    assert.equal(readReceiptsFile(dir).tasks["1"].failures, undefined, "a pass clears it");
    assert.equal(readReceiptsFile(dir).tasks["1"].verifyChanged?.length, 1, "and keeps what was changed");
    fail("b", "2026-01-01T00:00:08Z");
    writeReceipt(dir, dir, { task: 1, text: "t", kind: "manual", seen: "looks fine", ok: true, at: "2026-01-01T00:00:09Z" });
    fail("c", "2026-01-01T00:00:10Z");
    assert.equal(readReceiptsFile(dir).tasks["1"].failures, 2, "a declaration is not a pass");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the second failure says to change the approach with both attempts; the third stops tick, check and close; unblock refuses off a terminal", () => {
  const p = project();
  try {
    const first = p.run(["change", "tick", "0001-tidy", "1"]);
    assert.equal(first.status, 1);
    assert.doesNotMatch(first.stderr, /again:/);
    const second = p.run(["change", "tick", "0001-tidy", "1"]);
    assert.match(second.stderr, /again: task 1 failed the same Verify 2 times in a row:/);
    assert.equal((second.stderr.match(/exit 1 — boom at parse/g) ?? []).length, 2, "both attempts are shown");
    assert.match(second.stderr, /Change the approach before the next try/);
    const third = p.run(["change", "tick", "0001-tidy", "1"]);
    assert.match(third.stderr, /stopped: task 1 failed the same Verify 3 times in a row/);
    assert.match(third.stderr, /doctrina change unblock 0001-tidy --reason/);
    assert.doesNotMatch(third.stderr, /fix what the output names/, "no hint that contradicts the stop");

    const fourth = p.run(["change", "tick", "0001-tidy", "1"]);
    assert.equal(fourth.status, 1);
    assert.match(fourth.stderr, /stopped: task 1 failed its Verify 3 times in a row — a person decides what happens next, nothing was run/);
    assert.doesNotMatch(fourth.stdout, /^run /m, "the Verify is not run a fourth time");
    assert.match(p.run(["change", "check", "0001-tidy"]).stdout, /✗ \[stopped\] task 1 failed its Verify 3 times in a row/);

    // Ticked by hand to slip past: the close stops on the same record.
    const tasks = path.join(p.ch, "tasks.md");
    writeFileSync(tasks, readFileSync(tasks, "utf8").replace("- [ ] flaky", "- [x] flaky"));
    const close = p.run(["close", "0001-tidy"]);
    assert.equal(close.status, 1);
    assert.match(close.stderr, /close stopped before applying anything — task 1 failed its Verify 3 times in a row/);

    const agent = p.run(["change", "unblock", "0001-tidy", "--reason", "I will try harder"]);
    assert.equal(agent.status, 3);
    assert.match(agent.stderr, /runs only in an interactive terminal — nothing was recorded/);
    assert.equal(readReceiptsFile(p.ch).unblocks.length, 0);
    assert.equal(p.run(["change", "unblock", "0001-tidy"]).status, 2, "a reason is required");
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("in a terminal, a person's unblock is recorded and the next tick runs the Verify again (linux, through script)", { skip: process.platform !== "linux" || !existsSync("/usr/bin/script") }, () => {
  const p = project();
  try {
    for (let i = 0; i < 3; i++) p.run(["change", "tick", "0001-tidy", "1"]);
    const tty = spawnSync("script", ["-qec", `${JSON.stringify(process.execPath)} ${JSON.stringify(cliEntry)} change unblock 0001-tidy --reason "split the parser"`, "/dev/null"], { cwd: p.dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
    assert.match(tty.stdout, /unblocked task 1 of 0001-tidy — "split the parser" recorded/);
    assert.equal(readReceiptsFile(p.ch).unblocks[0].reason, "split the parser");
    assert.match(p.run(["change", "tick", "0001-tidy", "1"]).stdout, /^run {3}task 1:/m);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("editing the card does not lift the stop: not its command, not its text, not its position, not its removal", () => {
  const p = project();
  const PASS = 'node -e "process.exit(0)"';
  const card = (/** @type {string} */ text, /** @type {string} */ verify) => `- [ ] ${text}\n  Verify: ${verify}\n`;
  const write = (/** @type {string[]} */ ...cards) => writeFileSync(path.join(p.ch, "tasks.md"), `# Tasks\n\n${cards.join("")}`);
  try {
    p.run(["change", "tick", "0001-tidy", "1"]);
    write(card("flaky", FAIL.replace("boom", "bang")));
    const second = p.run(["change", "tick", "0001-tidy", "1"]);
    assert.match(second.stderr, /again: task 1 failed its Verify 2 times in a row:/, "the edited command carries the count");
    p.run(["change", "tick", "0001-tidy", "1"]);

    for (const [what, cards, n] of /** @type {Array<[string, string[], string]>} */ ([
      ["another command", [card("flaky", PASS)], "1"],
      ["a declaration", [card("flaky", "manual — it looks fine")], "1"],
      ["another text", [card("steady", PASS)], "1"],
      ["another position", [card("first", PASS), card("flaky", PASS)], "2"],
    ])) {
      write(...cards);
      const r = p.run(["change", "tick", "0001-tidy", n]);
      assert.equal(r.status, 1, what);
      assert.match(r.stderr, new RegExp(`stopped: task ${n} failed its Verify 3 times in a row`), what);
      assert.match(r.stderr, /does not start the count again/, what);
      assert.doesNotMatch(r.stdout, /^run /m, what);
    }
    // The neighbour is not stopped by it.
    assert.equal(p.run(["change", "tick", "0001-tidy", "1"]).status, 0);
    // The card goes away: the close still waits for the decision.
    write(card("first", PASS));
    assert.match(p.run(["close", "0001-tidy"]).stderr, /failed its Verify 3 times in a row — a person decides/);
    // A person decides: the count starts again and the dossier data keeps both commands.
    assert.equal(recordUnblock(p.dir, p.ch, { reason: "drop the flaky check" })?.length, 1);
    assert.equal(stoppedTasks(p.ch).length, 0);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
