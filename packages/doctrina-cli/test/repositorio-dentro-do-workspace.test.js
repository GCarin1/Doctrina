// @ts-check
// Change 0289: a workspace made in the folder that holds its repositories
// staged them as embedded git repositories on its first `git add -A`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("a repository inside the workspace is ignored by the workspace's git; one outside is not touched", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0289-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const ws = path.join(dir, "loja");
    const repo = (/** @type {string} */ p) => { mkdirSync(p, { recursive: true }); spawnSync("git", ["init", "-q"], { cwd: p }); writeFileSync(path.join(p, "x.js"), "1\n"); };
    repo(path.join(ws, "api"));
    repo(path.join(dir, "fora"));
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: ws, encoding: "utf8", env });
    assert.equal(run(["workspace", "init", ".", "--name", "loja"]).status, 0);
    const added = run(["workspace", "add", "api", "--about", "a api"]);
    assert.equal(added.status, 0, added.stderr);
    assert.match(added.stdout, /ignored +\/api\/ in the workspace's \.gitignore/);
    run(["workspace", "add", path.join(dir, "fora"), "--about", "outra"]);
    const ignore = readFileSync(path.join(ws, ".gitignore"), "utf8");
    assert.match(ignore, /^\/api\/$/m);
    assert.doesNotMatch(ignore, /fora/);
    run(["workspace", "add", "api", "--name", "api2"]);
    assert.equal(readFileSync(path.join(ws, ".gitignore"), "utf8").match(/^\/api\/$/gm)?.length, 1, "written once");

    spawnSync("git", ["add", "-A"], { cwd: ws });
    const staged = spawnSync("git", ["diff", "--cached", "--name-only"], { cwd: ws, encoding: "utf8" }).stdout;
    assert.doesNotMatch(staged, /^api$/m, "no embedded repository staged");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
