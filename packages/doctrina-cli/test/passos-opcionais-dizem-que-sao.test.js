// @ts-check
// Change 0292: three things agents did not know were optional or how to
// satisfy — the absorb's independent reader, the Lane line, a bare
// criterion's citation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the absorb says what to do alone, the Lane says it is a record, and a bare criterion shows an example", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0292-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    writeFileSync(path.join(dir, "app.js"), "export const x = 1;\n");
    run(["init", "--non-interactive", "--project-name", "p"]);
    assert.match(run(["intake", "--from-code"]).stdout, /Working alone, with no second reader: do the same pass yourself, file\s+by file, and tell the human the check was not independent/);
    run(["spec", "new", "app"]);
    const spec = path.join(dir, ".doctrina", "specs", "app", "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8").replace("1. [unverified] <observable signal>", "1. the app exports x"));
    assert.match(run(["coverage"]).stdout, /no evidence linked — cite the test that proves it, e\.g\. "… — verified by `test\/x\.test\.js`"; a check a person makes is \[manual\] and signed off; a spec whose code is not built here declares "Implementation: planned — <why>"/);
    run(["work", "make the zebra purple", "--quiet"]);
    const id = readdirSync(path.join(dir, ".doctrina", "changes")).find((x) => /^\d{4}-/.test(x)) ?? "";
    const lane = readFileSync(path.join(dir, ".doctrina", "changes", id, "proposal.md"), "utf8").match(/^- \*\*Lane:\*\* (.*)$/m)?.[1] ?? "";
    if (/uncertain/.test(lane)) assert.match(lane, /uncertain — a record, nothing to act on/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
