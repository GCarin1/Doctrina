// @ts-check
// Change 0285: the specs gate of a repository with no code failed with
// "doctrina: not found" where doctrina is not on PATH, and a test check
// that ran no test passed green.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0285-"));
  // A PATH with node and the system, and no doctrina: as a checkout or npx.
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home"), PATH: [path.dirname(process.execPath), "/usr/bin", "/bin"].join(path.delimiter) };
  // The suite runs under node --test, whose NODE_TEST_CONTEXT turns a
  // nested `node --test` into a silent child reporting to it.
  delete env.NODE_TEST_CONTEXT;
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
  run(["init", "--non-interactive", "--project-name", "qa"]);
  return { dir, run, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("the specs gate runs this CLI's doctrina when none is on PATH", { skip: process.platform === "win32" }, () => {
  const p = project();
  try {
    assert.notEqual(spawnSync("sh", ["-c", "command -v doctrina"], { env: { PATH: [path.dirname(process.execPath), "/usr/bin", "/bin"].join(path.delimiter) } }).status, 0, "no doctrina on this PATH");
    p.run(["verify", "--init"]);
    const r = p.run(["verify"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout + r.stderr, /not found/);
    assert.match(r.stdout, /ok 3\/3 checks passed/, "specs, clarity and the secrets scan (change 0349)");
  } finally {
    p.done();
  }
});

test("a test check that ran no test fails, says why, and passes once a test runs or an expect block says so", () => {
  const p = project();
  try {
    const write = (/** @type {object} */ checks) => writeFileSync(path.join(p.dir, ".doctrina", "verify.json"), JSON.stringify({ checks }));
    write([{ name: "test", run: "node --test" }]);
    let r = p.run(["verify"]);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /✗ test — exit 0, but it ran no test — add a test file, or declare what an honest run prints/);

    mkdirSync(path.join(p.dir, "test"));
    writeFileSync(path.join(p.dir, "test", "a.test.mjs"), "import { test } from 'node:test'; test('a', () => {});\n");
    r = p.run(["verify"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);

    write([{ name: "lint", run: "node -e \"console.log('# tests 0')\"" }]);
    assert.equal(p.run(["verify"]).status, 0, "a check that is not a test run is not read for one");
    write([{ name: "test", run: "node -e \"console.log('# tests 0')\"", expect: { require_output_matches: "tests" } }]);
    assert.equal(p.run(["verify"]).status, 0, "a declared expect block is the judge");
  } finally {
    p.done();
  }
});

test("a launcher that runs this CLI's index.js is this install, not another of unknown version", async () => {
  const { installsOnPath } = await import("../src/lib/install.js");
  const { withConsoleCli } = await import("../src/lib/agent-bridge.js");
  const home = mkdtempSync(path.join(os.tmpdir(), "doctrina-0285-l-"));
  try {
    const env = withConsoleCli({ DOCTRINA_HOME: home, PATH: "/nonexistent" }, { execPath: process.execPath, cli: cliEntry });
    const found = installsOnPath(env);
    assert.equal(found.length, 1);
    assert.equal(found[0].running, true, JSON.stringify(found));
    assert.notEqual(found[0].version, null);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
