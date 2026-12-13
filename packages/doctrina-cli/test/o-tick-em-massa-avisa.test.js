// @ts-check
// Change 0381 (dogfood 8, item 7): `change check` advised ticking every box
// "in bulk" before any proof existed, and `tick --all` ticked a task with no
// Verify line in silence — the warning surfaced first at the check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("check names ticking each box; tick --all says which ticks are on the agent's word", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "tickall-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "auth"]);
    run(["work", "--capability", "auth", "lock", "--id", "0001-lock", "--quiet"]);
    run(["change", "fill", "0001-lock", "--what", "Lock."]);
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-lock", "tasks.md"), '# Tasks\n\n- [ ] proven\n  Verify: node -e "process.exit(0)"\n- [ ] on its word\n');
    const check = run(["change", "check", "0001-lock"]).stdout;
    assert.match(check, /tick each as its work lands — a card with a Verify: line is ticked only when that command passes: doctrina change tick 0001-lock <n>/);
    assert.doesNotMatch(check, /in bulk/);
    const tick = run(["change", "tick", "0001-lock", "--all"]).stdout;
    assert.match(tick, /✓ task 1 — its Verify passed/);
    assert.match(tick, /note: task 2 has no Verify line — ticked on your word, not on a run/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
