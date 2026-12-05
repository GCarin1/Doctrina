// @ts-check
// Change 0312 (field report P2, P25): with a change open and not committed,
// the pre-commit hook rebuilt index.json from the working tree, staged it —
// naming the open change's unstaged files — and refused a commit that only
// fixed CI. The way out was to stash the change, commit, and pop it back. A
// commit that stages nothing under .doctrina/ now goes through untouched; one
// that does is checked as before.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("a commit that stages nothing under .doctrina/ goes through while a change is open; one that stages part of it is still checked", { skip: process.platform === "win32" }, () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0312-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home"), DOCTRINA: `${process.execPath} ${cliEntry}` };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    const git = (/** @type {string[]} */ args) => spawnSync("git", args, { cwd: dir, encoding: "utf8", env });
    git(["init", "-q"]);
    git(["config", "user.email", "t@example.com"]);
    git(["config", "user.name", "t"]);
    run(["init", "--non-interactive", "--project-name", "loja"]);
    assert.equal(run(["hooks", "install"]).status, 0);
    writeFileSync(path.join(dir, "ci.yml"), "on: push\n");
    git(["add", "-A"]);
    const first = git(["commit", "-qm", "baseline"]);
    assert.equal(first.status, 0, first.stdout + first.stderr);

    // A change opened and left uncommitted.
    run(["work", "tidy the readme", "--chore", "--id", "0001-tidy", "--quiet"]);
    const indexBefore = readFileSync(path.join(dir, ".doctrina", "index.json"), "utf8");

    // The CI fix, committed alone.
    writeFileSync(path.join(dir, "ci.yml"), "on: [push, pull_request]\n");
    git(["add", "ci.yml"]);
    const fix = git(["commit", "-qm", "fix ci"]);
    assert.equal(fix.status, 0, fix.stdout + fix.stderr);
    assert.match(fix.stdout + fix.stderr, /stages nothing under \.doctrina\/ — artifacts not checked/);
    assert.equal(git(["show", "--name-only", "--format=", "HEAD"]).stdout.trim(), "ci.yml", "only the fix was committed");
    assert.equal(readFileSync(path.join(dir, ".doctrina", "index.json"), "utf8"), indexBefore, "the working index is left as it was");

    // Staging the index without the change it names is still refused.
    git(["add", ".doctrina/index.json"]);
    const partial = git(["commit", "-qm", "index alone"]);
    assert.notEqual(partial.status, 0, "an index naming files the commit does not carry");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
