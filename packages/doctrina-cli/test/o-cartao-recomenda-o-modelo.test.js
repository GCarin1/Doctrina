// @ts-check
// Change 0370 (plan item 3.2): a card says `Level: light | standard |
// strong`, config "levels" names each level's model, and the card shows the
// recommendation. A second failure of the same Verify recommends one level
// up, once. Receipts record the level, and `metrics --levels` reports the
// first-try rate per level, suggesting a move only over 20 tasks or more.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { levelReport, levelUp } from "../src/lib/card-levels.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the card names the level's model; a second failure recommends one level up; receipts keep the level", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "levels-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    const cfgPath = path.join(dir, ".doctrina", "config.json");
    writeFileSync(cfgPath, JSON.stringify({ ...JSON.parse(readFileSync(cfgPath, "utf8")), levels: { light: "small-model", standard: "mid-model", strong: "big-model" } }, null, 2));
    run(["work", "--chore", "tidy things", "--id", "0001-tidy", "--quiet"]);
    const tasks = path.join(dir, ".doctrina", "changes", "0001-tidy", "tasks.md");
    writeFileSync(tasks, '# Tasks\n\n- [ ] easy\n  Level: light\n  Verify: node -e "process.exit(1)"\n- [ ] ok\n  Level: standard\n  Verify: node -e "process.exit(0)"\n');
    assert.match(run(["change", "card", "0001-tidy", "1"]).stdout, /Level: light — run it with small-model\./);
    assert.equal(run(["validate"]).status, 0, "levels is a known config key");
    assert.doesNotMatch(run(["change", "tick", "0001-tidy", "1"]).stderr, /level up/, "not at the first failure");
    const second = run(["change", "tick", "0001-tidy", "1"]).stderr;
    assert.match(second, /Consider one level up: `Level: standard` on the card \(mid-model\)/);
    assert.doesNotMatch(run(["change", "tick", "0001-tidy", "1"]).stderr, /Consider one level up/, "once, at the second failure");
    run(["change", "tick", "0001-tidy", "2"]);
    const receipts = JSON.parse(readFileSync(path.join(dir, ".doctrina", "changes", "0001-tidy", "receipts.json"), "utf8")).tasks;
    assert.equal(receipts["2"].level, "standard");
    assert.match(run(["metrics", "--levels"]).stdout, /standard\s+1\/1\s+100%\s+no suggestion under 20 tasks \(1\)/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a suggestion needs 20 tasks: easy work at standard suggests light, hard work at light suggests standard", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "levels-report-"));
  try {
    const ch = path.join(dir, ".doctrina", "changes", "archive", "2026-01-01-0001-x");
    mkdirSync(ch, { recursive: true });
    /** @type {Record<string, any>} */
    const tasks = {};
    for (let i = 1; i <= 20; i++) tasks[i] = { task: i, kind: "run", ok: true, runs: 1, level: "standard" };
    for (let i = 21; i <= 45; i++) tasks[i] = { task: i, kind: "run", ok: true, runs: i % 2 ? 3 : 1, level: "light" };
    writeFileSync(path.join(ch, "receipts.json"), JSON.stringify({ tasks }));
    const rows = Object.fromEntries(levelReport(dir).map((r) => [r.level, r]));
    assert.match(String(rows.standard.suggestion), /100% at the first try over 20 tasks — try one level down \(light\)/);
    assert.match(String(rows.light.suggestion), /at the first try over 25 tasks — try one level up \(standard\)/);
    assert.equal(levelUp("strong"), null);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
