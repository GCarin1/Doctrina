// @ts-check
// Change 0287: three messages every dogfood run hit did not lead to the fix.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("index drift names the field, the planned warning gives the command, and Realizes n/a answers the anchor recommendation", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0287-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    run(["init", "--non-interactive", "--project-name", "qa"]);
    run(["spec", "new", "pausa"]);
    const p = path.join(dir, ".doctrina", "specs", "pausa", "spec.md");
    writeFileSync(p, readFileSync(p, "utf8").replace("**Status:** draft", "**Status:** active"));
    const v = run(["validate"]).stdout + run(["validate"]).stderr;
    assert.match(v, /specs "pausa" metadata differs from its file \(status: index "draft", file "active"\)/);
    assert.match(v, /`doctrina spec set pausa --implementation "planned — <why deferred>"`/);
    run(["validate", "--fix"]);

    assert.match(run(["next"]).stdout, /tag product\.md success criteria as "- \[SC1\] \.\.\."[^\n]*Realizes:\*\* n\/a — <why>/);
    assert.equal(run(["spec", "set", "pausa", "--realizes", "n/a — QA reference, the intake states no success criterion"]).status, 0);
    assert.doesNotMatch(run(["next"]).stdout, /\[SC1\]/, "answered");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
