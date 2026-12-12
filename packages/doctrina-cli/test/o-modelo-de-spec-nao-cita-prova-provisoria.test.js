// @ts-check
// Change 0278: the spec template's example criterion cited `path/to/test`
// as its proof, and agents copied the shape — "verified by `a definir`" in
// 31 criteria of a real project. The template now cites nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("spec new writes a criterion with no citation, the Portuguese EARS forms and the Source header, and next names the debt", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0278-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    run(["init", "--non-interactive", "--project-name", "t"]);
    assert.equal(run(["spec", "new", "compra"]).status, 0);
    const spec = readFileSync(path.join(dir, ".doctrina", "specs", "compra", "spec.md"), "utf8");
    assert.match(spec, /^1\. \[unverified\] <observable signal>$/m);
    assert.doesNotMatch(spec, /path\/to\/test/);
    assert.match(spec, /write it \[unverified\] with NO citation/);
    assert.match(spec, /"Quando …, o sistema deve …"/);
    assert.match(spec, /\*\*Source:\*\* src\/billing/);
    const v = run(["validate"]).stdout;
    assert.match(v, /still the scaffold's placeholder — write the observable signal and leave it \[unverified\] with no citation/);
    assert.match(run(["next"]).stdout, /have no linked proof yet/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
