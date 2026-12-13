// @ts-check
// Change 0371 (plan item 4.2): any skill was accepted and none had a
// measured gain. A skill may bring outcome cases; `eval --skill` runs them
// with the skill installed in the throwaway project and without it, keeps
// the verdict, `skill list` marks gain / no gain / not measured, and
// `doctor` names a skill that does not help. Fake agents prove the
// harness: one that needs the skill, one that ignores it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { tokensInOutput, verdict } from "../src/lib/skill-gain.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the verdict: a higher pass rate, or the same with 10% fewer tokens, is a gain", () => {
  assert.equal(verdict({ passRate: 1, tokens: null }, { passRate: 0.5, tokens: null }), "gain");
  assert.equal(verdict({ passRate: 0.5, tokens: 80 }, { passRate: 0.5, tokens: 100 }), "gain");
  assert.equal(verdict({ passRate: 0.5, tokens: 95 }, { passRate: 0.5, tokens: 100 }), "no gain");
  assert.equal(verdict({ passRate: 0.5, tokens: null }, { passRate: 0.5, tokens: null }), "no gain");
  assert.equal(tokensInOutput('{"type":"result","usage":{"input_tokens":3,"output_tokens":4}}\nplain\n'), 7);
  assert.equal(tokensInOutput("plain text"), null);
});

test("eval --skill measures with and without, skill list marks it, doctor names a skill with no gain", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "skill-gain-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p", "--agent", "claude"]);
    run(["skill", "new", "rounding"]);
    run(["skill", "new", "decoration"]);
    assert.equal(run(["eval", "--skill", "rounding", "--agent", "true"]).status, 3, "no cases yet");
    const cases = { cases: [{ id: "r1", prompt: "round the total", checks: { exist: ["done.txt"] } }] };
    mkdirSync(path.join(dir, ".doctrina", "evals", "skills"), { recursive: true });
    for (const n of ["rounding", "decoration"]) writeFileSync(path.join(dir, ".doctrina", "evals", "skills", `${n}.json`), JSON.stringify(cases));
    // Needs the skill: writes done.txt only when the skill was installed where the agent reads skills.
    const needs = path.join(dir, "needs.cjs");
    writeFileSync(needs, 'const fs = require("fs"); if (fs.existsSync(".claude/skills/rounding/SKILL.md")) fs.writeFileSync("done.txt", "x"); console.log(JSON.stringify({ usage: { input_tokens: 10, output_tokens: 5 } }));\n');
    const gain = run(["eval", "--skill", "rounding", "--agent", `${JSON.stringify(process.execPath)} ${JSON.stringify(needs)}`, "--repeat", "1"]);
    assert.match(gain.stdout, /with\s+pass 100%\s+15 tok/);
    assert.match(gain.stdout, /without\s+pass 0%/);
    assert.match(gain.stdout, /gain — kept in \.doctrina\/evals\/skills\/rounding\.result\.json/);
    // Ignores the skill: the same with and without.
    const ignores = path.join(dir, "ignores.cjs");
    writeFileSync(ignores, 'require("fs").writeFileSync("done.txt", "x");\n');
    assert.match(run(["eval", "--skill", "decoration", "--agent", `${JSON.stringify(process.execPath)} ${JSON.stringify(ignores)}`, "--repeat", "1"]).stdout, /no gain — kept/);
    const list = run(["skill", "list"]).stdout;
    assert.match(list, /rounding\s+\[gain\]/);
    assert.match(list, /decoration\s+\[no gain\]/);
    assert.match(run(["doctor"]).stdout, /skills\s+1 skill measured with no gain: decoration/);
    assert.equal(JSON.parse(readFileSync(path.join(dir, ".doctrina", "evals", "skills", "rounding.result.json"), "utf8")).verdict, "gain");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
