// @ts-check
// Change 0359: cards declare the tasks they wait for. The executor does not
// see the whole plan; with the order only in the planner's head, someone
// tests what does not exist yet. `After: 2, 3` on a card holds it until
// those tasks are ticked: `change card` hands out only a released task,
// `change tick` refuses to tick one early, `next` names what is released
// and what waits, and `validate` refuses a number that names no task, a
// task waiting for itself and a cycle. With no After line, nothing changes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { afterErrors, afterOf, taskBoxes, waitingOn } from "../src/lib/task-card.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const PASS = 'node -e "process.exit(0)"';

function project(/** @type {string[]} */ cards) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "after-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["work", "--chore", "tidy things", "--id", "0001-tidy", "--quiet"]);
  const tasks = path.join(dir, ".doctrina", "changes", "0001-tidy", "tasks.md");
  writeFileSync(tasks, ["# Tasks", "", ...cards, ""].join("\n"));
  return { dir, run, tasks };
}

test("After: names the tasks a card waits for; errors name a missing task, a self-wait and a cycle", () => {
  assert.deepEqual(afterOf(["After: 2, 3"]), [2, 3]);
  assert.deepEqual(afterOf(["After: task 1"]), [1]);
  assert.deepEqual(afterOf(["Files: a.js"]), []);
  const boxes = taskBoxes("- [x] one\n- [ ] two\n  After: 1\n- [ ] three\n  After: 1, 2\n");
  assert.deepEqual(waitingOn(boxes, boxes[1]), []);
  assert.deepEqual(waitingOn(boxes, boxes[2]), [2]);
  assert.deepEqual(waitingOn(boxes, boxes[2], [2]), [], "a task the same run just proved counts");
  assert.deepEqual(afterErrors(boxes), []);
  const bad = afterErrors(taskBoxes("- [ ] a\n  After: 2\n- [ ] b\n  After: 3\n- [ ] c\n  After: 1\n- [ ] d\n  After: 4\n- [ ] e\n  After: 9\n"));
  assert.ok(bad.some((e) => /tasks 1 → 2 → 3 → 1 wait for each other/.test(e)), bad.join("\n"));
  assert.ok(bad.some((e) => /task 4 waits for itself/.test(e)));
  assert.ok(bad.some((e) => /task 5 waits for task 9, and there is no task 9/.test(e)));
});

test("card, tick and next hand out only released tasks; validate refuses a cycle", () => {
  const p = project([
    "- [ ] write the parser", `  Verify: ${PASS}`,
    "- [ ] test the endpoint", "  After: 1, 3", `  Verify: ${PASS}`,
    "- [ ] write the endpoint", "  After: 1", `  Verify: ${PASS}`,
  ]);
  try {
    assert.match(p.run(["change", "card", "0001-tidy"]).stdout, /task 1 of 3/);
    const early = p.run(["change", "card", "0001-tidy", "2"]);
    assert.equal(early.status, 3);
    assert.match(early.stdout, /task 2 is not released — it waits for task 1, task 3/);
    assert.match(p.run(["next"]).stdout, /released: task 1 .*waiting: task 2 after 1, 3; task 3 after 1/);

    const tick = p.run(["change", "tick", "0001-tidy", "2"]);
    assert.equal(tick.status, 1);
    assert.match(tick.stderr, /task 2 waits for task 1, task 3 \("After:" on its card\) — not ticked/);
    assert.match(readFileSync(p.tasks, "utf8"), /- \[ \] test the endpoint/);

    assert.equal(p.run(["change", "tick", "0001-tidy", "1"]).status, 0);
    assert.match(p.run(["change", "card", "0001-tidy"]).stdout, /task 3 of 3/, "task 2 still waits for 3, so 3 is next");
    // --all ticks in order: 2 waits for 3, which the same run has not reached.
    const all = p.run(["change", "tick", "0001-tidy", "--all"]);
    assert.equal(all.status, 1);
    assert.match(all.stderr, /task 2 waits for task 3/);
    assert.equal(p.run(["change", "tick", "0001-tidy", "3", "2"]).status, 0, "named in dependency order, both tick");

    writeFileSync(p.tasks, ["# Tasks", "", "- [ ] a", "  After: 2", "- [ ] b", "  After: 1", ""].join("\n"));
    const v = p.run(["validate"]);
    assert.equal(v.status, 1);
    assert.match(v.stdout + v.stderr, /tasks 1 → 2 → 1 wait for each other/);
    assert.match(p.run(["change", "card", "0001-tidy"]).stdout, /no open task is released/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
