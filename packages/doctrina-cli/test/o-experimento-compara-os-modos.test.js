// @ts-check
// Change 0368 (plan item 2.4): coordination has a fixed cost, and for a
// small task dividing the work may cost more than doing it. An outcome
// suite with "modes" runs the same cases direct (no Doctrina) and with
// cards, and reports per mode the pass rate, the mean time and the defects
// that hidden tests — written to the disk only after the agent finished —
// find. `--save` writes the method, every run and the result per mode.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { suiteErrors } from "../src/lib/eval-model.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");
const repoRoot = path.resolve(here, "..", "..", "..");

test("modes are checked, and this repository's experiment suite is well formed", () => {
  assert.match(suiteErrors({ kind: "outcome", modes: { only: {} }, cases: [{ id: "a", prompt: "p", checks: { tests: "x" } }] }).join(), /two modes or more/);
  assert.match(suiteErrors({ kind: "triage", modes: { a: {}, b: {} }, cases: [{ id: "a", prompt: "p", expect: "chore" }] }).join(), /"modes" belongs to an outcome suite/);
  const suite = JSON.parse(readFileSync(path.join(repoRoot, ".doctrina", "evals", "experiment.json"), "utf8"));
  assert.deepEqual(suiteErrors(suite), []);
  assert.equal(suite.cases.length, 5);
  assert.ok(suite.cases.every((/** @type {any} */ c) => c.checks.hidden_tests));
  assert.equal(suite.modes.direct.doctrina, false);
});

test("each case runs in each mode; hidden tests find the defect; --save keeps method, data and result", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "experiment-host-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "host"]);
    const files = { "package.json": '{ "name": "s", "type": "module", "scripts": { "test": "node --test" } }\n', "test/a.test.js": 'import { test } from "node:test";\ntest("ok", () => {});\n', "src/cart.js": "export const x = 1;\n" };
    const hidden = (/** @type {string} */ body) => ({ files: { "hidden/h.test.js": `import { test } from "node:test";\nimport assert from "node:assert/strict";\nimport * as m from "../src/cart.js";\n${body}` }, run: "node --test hidden/h.test.js" });
    mkdirSync(path.join(dir, ".doctrina", "evals"), { recursive: true });
    writeFileSync(path.join(dir, ".doctrina", "evals", "exp.json"), JSON.stringify({
      kind: "outcome", min: 0, modes: { direct: { doctrina: false }, cards: { prefix: "CARDS MODE" } },
      cases: [
        { id: "count", prompt: "add count", files, checks: { tests: "npm test", hidden_tests: hidden('test("c", () => assert.equal(m.count([{ qty: 2 }, { qty: 3 }]), 5));\n') } },
        { id: "ship", prompt: "add freeShipping", files, checks: { tests: "npm test", hidden_tests: hidden('test("s", () => assert.equal(m.freeShipping(100), true));\n') } },
      ],
    }));
    // The fake agent: count is right; freeShipping uses > where >= was asked.
    // It also says, in the file, which mode it was given and whether Doctrina is there.
    const agent = path.join(dir, "agent.cjs");
    writeFileSync(agent, `
      const fs = require("fs"); const p = fs.readFileSync(0, "utf8");
      const mode = (p.startsWith("CARDS MODE") ? "cards" : "direct") + (fs.existsSync(".doctrina") ? "+doctrina" : "");
      if (p.includes("add count")) fs.appendFileSync("src/cart.js", "export const count = (items) => items.reduce((s, i) => s + i.qty, 0);\\n// " + mode + "\\n");
      else fs.appendFileSync("src/cart.js", "export const freeShipping = (t) => t > 100;\\n// " + mode + "\\n");
    `);
    const outcomeDirs = () => new Set(readdirSync(os.tmpdir()).filter((n) => n.startsWith("doctrina-outcome-")));
    const before = outcomeDirs();
    const r = run(["eval", "exp", "--agent", `${JSON.stringify(process.execPath)} ${JSON.stringify(agent)}`, "--repeat", "1", "--save", "--keep"]);
    const out = r.stdout + r.stderr;
    assert.match(out, /direct\s+pass 50%\s+defects 50%/);
    assert.match(out, /cards\s+pass 50%\s+defects 50%/);
    assert.match(out, /✗ ship@direct#1 — DEFECT: a hidden test fails/);
    assert.match(out, /saved \.doctrina\/experiments\/exp-\d{4}-\d{2}-\d{2}\.json/);
    const saved = JSON.parse(readFileSync(path.join(dir, ".doctrina", "experiments", readdirSync(path.join(dir, ".doctrina", "experiments"))[0]), "utf8"));
    assert.deepEqual(Object.keys(saved), ["method", "data", "result"]);
    assert.equal(saved.data.length, 4);
    assert.equal(saved.result.direct.defectRate, 0.5);
    // The modes really differ: direct has no .doctrina, cards gets the prefix.
    // Only the projects this run kept: another test may run outcome cases at the same time.
    // Recognised by the mark this fake agent writes, never by timing alone.
    const mine = (/** @type {string} */ d) => existsSync(path.join(d, "src", "cart.js")) && /\/\/ (?:direct|cards)/.test(readFileSync(path.join(d, "src", "cart.js"), "utf8"));
    const kept = [...outcomeDirs()].filter((n) => !before.has(n)).map((n) => path.join(os.tmpdir(), n)).filter(mine);
    const marks = kept.map((d) => readFileSync(path.join(d, "src", "cart.js"), "utf8"));
    assert.ok(marks.some((m) => m.includes("// direct\n")), "direct runs without Doctrina");
    assert.ok(marks.some((m) => m.includes("// cards+doctrina")), "cards runs with Doctrina and the prefix");
    for (const d of kept) rmSync(d, { recursive: true, force: true });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
