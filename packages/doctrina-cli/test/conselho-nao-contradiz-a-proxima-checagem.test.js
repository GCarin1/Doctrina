// @ts-check
// Change 0296: `spec set --implementation auto` left an active spec at a bare
// "planned" the next validate warned about, and trace asked for [SC1] in
// every close of a project whose specs all said Realizes: n/a.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("auto on an active spec with nothing proven writes its note; trace reads an n/a answer", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0296-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "tela"]);
    const spec = path.join(dir, ".doctrina", "specs", "tela", "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8").replace("1. [unverified] <observable signal>", "1. [unverified] the price shows"));
    run(["index", "rebuild"]);
    assert.match(run(["trace"]).stdout, /none to tag\? `doctrina spec set <cap> --realizes "n\/a — <why>"`/);
    assert.equal(run(["spec", "set", "tela", "--status", "active", "--implementation", "auto", "--realizes", "n/a — the intake states no success criterion"]).status, 0);
    assert.match(readFileSync(spec, "utf8"), /\*\*Implementation:\*\* planned — no acceptance criterion is proven yet/);
    assert.doesNotMatch(run(["validate"]).stdout, /"planned" with no note/, "the advice does not contradict the next check");
    assert.match(run(["trace"]).stdout, /ok no product anchor to trace to — every spec says Realizes: n\/a/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
