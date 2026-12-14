// @ts-check
// Change 0383 (dogfood 8, item 10): verify and the console rewrite the
// launcher of their own CLI on every start. Parallel processes truncated it
// under a reader, and with DOCTRINA_HOME pointing at the project it landed in
// the tree. Written only when it differs, atomically, never in the project.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import process from "node:process";
import { withConsoleCli } from "../src/lib/agent-bridge.js";

const at = { execPath: "/usr/bin/node", cli: "/opt/doctrina/src/index.js", platform: /** @type {NodeJS.Platform} */ ("linux") };

test("the launcher is not rewritten when it is already right, and leaves no temp file", () => {
  const home = mkdtempSync(path.join(os.tmpdir(), "launch-home-"));
  try {
    const env = withConsoleCli({ DOCTRINA_HOME: home, PATH: "/bin" }, at);
    const dir = String(env.PATH).split(path.delimiter)[0];
    const file = path.join(dir, "doctrina");
    const before = statSync(file).mtimeMs;
    const t = Date.now() + 50; while (Date.now() < t) { /* let the clock move */ }
    withConsoleCli({ DOCTRINA_HOME: home, PATH: "/bin" }, at);
    assert.equal(statSync(file).mtimeMs, before, "same content: not rewritten");
    assert.match(readFileSync(file, "utf8"), /exec '\/usr\/bin\/node' '\/opt\/doctrina\/src\/index\.js'/);
    assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith(".tmp")), []);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test("a DOCTRINA_HOME inside the project puts the launcher outside it", () => {
  const project = mkdtempSync(path.join(os.tmpdir(), "launch-proj-"));
  const cwd = process.cwd();
  try {
    writeFileSync(path.join(project, "package.json"), "{}");
    process.chdir(project);
    const env = withConsoleCli({ DOCTRINA_HOME: project, PATH: "/bin" }, at);
    const dir = String(env.PATH).split(path.delimiter)[0];
    assert.equal(path.relative(realpathSync(project), realpathSync(dir)).startsWith(".."), true, dir);
    assert.deepEqual(readdirSync(project), ["package.json"]);
  } finally { process.chdir(cwd); rmSync(project, { recursive: true, force: true }); }
});
