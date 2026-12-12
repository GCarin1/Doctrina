// @ts-check
// Change 0348: a verify check that never exits — a test leaving a server
// open, a runner waiting on a port — held `verify` and the close open for
// good. A check may declare "timeout" (seconds): past it the whole process
// tree is killed and the check is reported as HANG. `verify --init` writes
// the bound on every check it seeds, because an opt-in bound is one nobody
// declares (the comparison with the branch estudo/comparativo-orquestracao).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

/** @param {string} dir */
function project(dir) {
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env, timeout: 60_000 });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  return run;
}

test("a check that outlives its timeout is killed with its tree and reported as HANG; the next check still runs", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0348-"));
  try {
    const run = project(dir);
    // A child that forks a grandchild which also never exits: the tree goes.
    const forever = `node -e "require('child_process').spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'inherit'}); setInterval(()=>{},1000)"`;
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [
      { name: "wait-port", run: forever, timeout: 2 },
      { name: "ok", run: "node -e \"\"" },
    ] }));
    const started = Date.now();
    const r = run(["verify"]);
    assert.ok(Date.now() - started < 30_000, "verify came back");
    assert.equal(r.status, 1);
    assert.match(r.stdout, /✗ wait-port — HANG: still running after 2s; its process tree was killed/);
    assert.match(r.stdout, /✓ ok/);
    assert.match(r.stdout, /fail 1\/2 checks passed — hung: wait-port/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a timeout that is not a positive number is refused before anything runs", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0348b-"));
  try {
    const run = project(dir);
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "t", run: "node -e \"\"", timeout: "5m" }] }));
    const r = run(["verify"]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /declares "timeout": "5m" — it is a number of seconds above 0/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("verify --init writes a timeout on every check it seeds", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0348c-"));
  try {
    const run = project(dir);
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "x", scripts: { test: "node --test", build: "node -e \"\"" } }));
    mkdirSync(path.join(dir, "test"));
    writeFileSync(path.join(dir, "test", "a.test.js"), "");
    assert.equal(run(["verify", "--init"]).status, 0);
    const checks = JSON.parse(readFileSync(path.join(dir, ".doctrina", "verify.json"), "utf8")).checks;
    assert.ok(checks.length >= 2);
    for (const ch of checks) assert.equal(ch.timeout, 300, ch.name);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
