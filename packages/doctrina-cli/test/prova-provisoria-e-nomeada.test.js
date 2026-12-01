// @ts-check
// Change 0275: 31 criteria "verified by `a definir`" read as bare, with the
// advice to cite a file — so an agent kept a placeholder that looked like
// coverage. The placeholder is now named, with the honest remedy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { placeholderEvidence } from "../src/lib/criteria.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("a placeholder where the proof goes is recognised, in Portuguese and English; a real proof is not", () => {
  for (const [body, expected] of [
    ["O sistema registra a compra — verified by `a definir`.", "a definir"],
    ["[verified] cobrança única — verified by `TBD`", "TBD"],
    ["[unverified] pausa — verified by a definir.", "a definir"],
    ["x — verificado por `pendente`", "pendente"],
    ["x — verified by `<test>`", "<test>"],
    ["x — verified by —", "—"],
    ["x — verified by `test/compra.test.js`", ""],
    ["x — verified by `verify:docs`", ""],
    ["a definir is the phrase this criterion is about", ""],
  ]) assert.equal(placeholderEvidence(body), expected, body);
});

test("coverage and validate name the placeholder and the remedy, and the remedy clears it", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0275-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    run(["init", "--non-interactive", "--project-name", "ph"]);
    run(["spec", "new", "compra"]);
    const p = path.join(dir, ".doctrina", "specs", "compra", "spec.md");
    const withCriteria = (/** @type {string[]} */ lines) => writeFileSync(p, readFileSync(p, "utf8").replace(/(## Acceptance criteria[^\n]*\n)[\s\S]*?(\n## |$)/, (_m, h, t) => `${h}\n${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}\n${t}`));
    withCriteria(["O sistema registra a compra — verified by `a definir`.", "[verified] A cobrança é única — verified by `TBD`."]);
    const cov = run(["coverage"]).stdout;
    assert.match(cov, /#1 {2}"a definir" is a placeholder, not a proof — mark it \[unverified\]/);
    assert.match(cov, /#2 {2}"TBD" is a placeholder/);
    const val = run(["validate"]).stdout;
    assert.match(val, /criterion #1 cites "a definir" as its proof — a placeholder proves nothing/);
    assert.match(val, /doctrina spec set compra --criterion 2:unverified/);
    assert.doesNotMatch(val, /#2 is marked \[verified\] but cites no proof path/, "one warning per criterion, the precise one");
    withCriteria(["[unverified] O sistema registra a compra.", "[unverified] A cobrança é única."]);
    assert.doesNotMatch(run(["validate"]).stdout + run(["coverage"]).stdout, /placeholder/, "the honest state draws no placeholder warning");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
