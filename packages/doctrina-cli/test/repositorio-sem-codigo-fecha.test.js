// @ts-check
// Change 0277: a QA/product reference with no code could not close a
// change — verify --init wrote a check that exits 1, and without verify.json
// the proposal's "Automated checks pass" box blocked the archive with no
// way forward. Its gate is now the specs themselves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { GATES } from "../src/lib/gates.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0277-"));
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "qa"]);
  return { dir, run, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("in a repository with no code, verify --init declares a gate over the specs; with code and no manifest it stays fail-closed", () => {
  const p = project();
  try {
    const r = p.run(["verify", "--init"]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /no code here: the gate checks the specs/);
    const config = JSON.parse(readFileSync(path.join(p.dir, ".doctrina", "verify.json"), "utf8"));
    assert.deepEqual(config.checks.map((/** @type {any} */ ch) => ch.name), ["specs", "clarity", "secrets"]);
    assert.match(config.checks[0].run, /doctrina validate$/);
    assert.match(config.checks[1].run, /doctrina clarify --all$/);
    assert.ok(config.checks.every((/** @type {any} */ ch) => ch.run !== "exit 1"));
  } finally {
    p.done();
  }
  const q = project();
  try {
    writeFileSync(path.join(q.dir, "app.py"), "print(1)\n");
    q.run(["verify", "--init"]);
    const config = JSON.parse(readFileSync(path.join(q.dir, ".doctrina", "verify.json"), "utf8"));
    assert.deepEqual(config.checks[0], { name: "example", run: "exit 1", timeout: 300 }, "code with no known build: a gate nobody declared must not pass");
  } finally {
    q.done();
  }
});

test("the archive blocker names how to declare the gate when the Automated checks box waits on none", () => {
  const p = project();
  try {
    p.run(["work", "a pausa passa a 90 dias", "--chore", "--quiet"]);
    const id = spawnSync("ls", [path.join(p.dir, ".doctrina", "changes")], { encoding: "utf8" }).stdout.split("\n").find((x) => /^\d{4}-/.test(x));
    assert.ok(id);
    const changeDir = path.join(p.dir, ".doctrina", "changes", id);
    const blockers = GATES.verification.blockers(p.dir, changeDir);
    assert.ok(blockers.some((b) => /"Automated checks pass" needs a declared gate: `doctrina verify --init`/.test(b)), blockers.join("\n"));
    p.run(["verify", "--init"]);
    assert.ok(GATES.verification.blockers(p.dir, changeDir).every((b) => !/needs a declared gate/.test(b)), "once declared, the plain blocker");
  } finally {
    p.done();
  }
});
