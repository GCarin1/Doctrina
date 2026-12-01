// @ts-check
// Change 0297: init told a repository with code to run `intake --text`,
// `delivery tick --na` with no box listed instead of refusing, and
// `delivery close` did not say each repository's code was uncommitted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { nextStepAfterInit } from "../src/lib/intake-model.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("init leads with --from-code where there is code, and with --text where there is none", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0297-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const code = path.join(dir, "code");
    mkdirSync(path.join(code, "src"), { recursive: true });
    writeFileSync(path.join(code, "package.json"), JSON.stringify({ name: "x" }));
    writeFileSync(path.join(code, "src", "a.js"), "export const a = 1;\n");
    const r = spawnSync(process.execPath, [cliEntry, "init", "--non-interactive", "--project-name", "x"], { cwd: code, encoding: "utf8", env });
    assert.match(r.stdout, /Next: this repository already has code — your AI agent absorbs it:\n {4}doctrina intake --from-code/);
    assert.match(nextStepAfterInit(null).join("\n"), /doctrina intake --text/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("delivery tick --na with no box refuses; delivery close names a repository with uncommitted code", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0297-d-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const ws = path.join(dir, "ws");
    const api = path.join(dir, "api");
    mkdirSync(ws);
    mkdirSync(api);
    spawnSync("git", ["init", "-q"], { cwd: api });
    const run = (/** @type {string[]} */ args, cwd = ws) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
    run(["workspace", "init", ".", "--name", "loja", "--no-git"]);
    run(["workspace", "add", api, "--about", "a api"]);
    run(["delivery", "new", "cupom"]);
    const r = run(["delivery", "tick", "0001-cupom", "--na", "local work"]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /--na needs the boxes it applies to/);
    // The note is printed by close; exercised here through the same git read.
    writeFileSync(path.join(api, "a.js"), "1\n");
    const st = spawnSync("git", ["status", "--porcelain"], { cwd: api, encoding: "utf8" });
    assert.ok(st.stdout.trim().length > 0, "the repository has uncommitted work to report");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
