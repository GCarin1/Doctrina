// @ts-check
// Change 0290: the adapter Doctrina writes read as the project's code — in
// the inventory and in the close's review — and the inventory told the
// reader to derive areas from folders it did not name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the inventory leaves the adapter out and names the top-level folders holding code", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0290-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    mkdirSync(path.join(dir, "src"));
    mkdirSync(path.join(dir, "test"));
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "carrinho", type: "module", scripts: { test: "node --test" } }));
    writeFileSync(path.join(dir, "src", "carrinho.js"), "export const total = () => 0;\n");
    writeFileSync(path.join(dir, "test", "carrinho.test.js"), "import 'node:test';\n");
    assert.equal(run(["init", "--non-interactive", "--project-name", "carrinho", "--agent", "claude"]).status, 0);
    assert.equal(run(["intake", "--from-code"]).status, 0);
    const intake = readFileSync(path.join(dir, ".doctrina", "intake.md"), "utf8");
    const where = /## Where the code is\n\n([\s\S]*?)\n## /.exec(intake)?.[1] ?? "";
    assert.doesNotMatch(where, /\.claude/, where);
    assert.match(intake, /the top-level folders holding code are the areas to read: `src\/`/);
    assert.doesNotMatch(intake, /areas to read: [^\n]*`test\/`/, "a test folder is not an area");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the review does not list Doctrina's own files as code with no capability", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0290-r-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    spawnSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "base"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p", "--agent", "claude"]);
    run(["work", "rename the heading", "--chore", "--quiet"]);
    const out = run(["review"]).stdout;
    assert.doesNotMatch(out, /belong to no capability: [^\n]*(\.claude\/|AGENTS\.md)/, out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
