// @ts-check
// Change 0324 (ADR 0040), field report P36: the close ran every verify check,
// so a change to the AI capability needed PostgreSQL because the database
// suite was declared in the same verify.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { outOfScope, verifyScope } from "../src/lib/verify-scope.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0324-"));
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "aegis"]);
  for (const cap of ["ia", "banco", "api"]) {
    run(["spec", "new", cap]);
    const spec = path.join(dir, ".doctrina", "specs", cap, "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8")
      .replace(/\*\*Realizes:\*\*.*$/m, "**Realizes:** n/a — test")
      .replace(/^(\*\*Status:\*\*.*)$/m, cap === "api" ? "$1\n**Depends on:** banco" : "$1")
      .replace(/^1\. .*$/m, "1. [inspected] The spec exists — verified by `.doctrina/verify.json`."));
  }
  run(["index", "rebuild"]);
  // The database suite fails here: no PostgreSQL. It marks the file `ran-db`.
  writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [
    { name: "unit", run: "node -e \"\"" },
    { name: "db-e2e", run: "node -e \"require('fs').writeFileSync('ran-db','');process.exit(1)\"", capabilities: ["banco"] },
    { name: "ia-eval", run: "node -e \"require('fs').writeFileSync('ran-ia','')\"", capabilities: ["ia"] },
  ] }));
  return { dir, run };
}

test("the scope is the touched capabilities and their dependents; a check with none declared is never out", () => {
  const { dir } = project();
  try {
    assert.deepEqual(verifyScope(dir, ["banco"]), ["api", "banco"], "api depends on banco");
    assert.deepEqual(verifyScope(dir, []), []);
    assert.equal(outOfScope({ capabilities: ["banco"] }, ["ia"]), true);
    assert.equal(outOfScope({ capabilities: ["banco"] }, ["api", "banco"]), false);
    assert.equal(outOfScope({}, ["ia"]), false);
    assert.equal(outOfScope({ capabilities: ["banco"] }, []), false, "no scope runs everything");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a close on the AI capability skips the database suite and says so; plain verify runs it; an unknown capability is refused", () => {
  const { dir, run } = project();
  try {
    run(["work", "prompt de triagem", "--id", "0001-ia", "--capability", "ia", "--quiet"]);
    run(["change", "delta", "0001-ia", "ia", "--requirement", "event: When a prompt arrives, the system shall classify it.",
      "--criterion", "[inspected] the classifier is described — verified by `.doctrina/verify.json`", "--bump", "minor"]);
    run(["change", "fill", "0001-ia", "--what", "triagem", "--task", "classify"]);
    run(["change", "tick", "0001-ia", "--all"]);
    const closed = run(["close", "0001-ia"]);
    assert.equal(closed.status, 0, closed.stdout + closed.stderr);
    assert.match(closed.stdout, /scope: ia — a check that declares only other capabilities is not this change's/);
    assert.match(closed.stdout, /db-e2e: skip — proves banco; this change touches ia/);
    assert.match(closed.stdout, /1 not this change's: db-e2e/);
    assert.equal(existsSync(path.join(dir, "ran-db")), false, "the database suite did not run");
    assert.equal(existsSync(path.join(dir, "ran-ia")), true, "the AI check ran");

    const all = run(["verify"]);
    assert.equal(all.status, 1, "a plain verify runs every check");
    assert.equal(existsSync(path.join(dir, "ran-db")), true);

    const cfg = path.join(dir, ".doctrina", "verify.json");
    writeFileSync(cfg, readFileSync(cfg, "utf8").replace("\"ia\"]", "\"iaa\"]"));
    const typo = run(["verify"]);
    assert.equal(typo.status, 2, typo.stdout + typo.stderr);
    assert.match(typo.stderr, /check "ia-eval" .* declares "capabilities" "iaa" — no spec at \.doctrina\/specs\/iaa\//);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a close that touches the database runs its suite, and the API's, which depends on it", () => {
  const { dir, run } = project();
  try {
    run(["work", "índice novo", "--id", "0001-db", "--capability", "banco", "--quiet"]);
    run(["change", "delta", "0001-db", "banco", "--requirement", "event: When a row is written, the system shall index it.",
      "--criterion", "[inspected] the index is described — verified by `.doctrina/verify.json`", "--bump", "minor"]);
    run(["change", "fill", "0001-db", "--what", "índice", "--task", "index"]);
    run(["change", "tick", "0001-db", "--all"]);
    const closed = run(["close", "0001-db"]);
    assert.equal(closed.status, 1);
    assert.match(closed.stdout, /close stopped at "verify"/);
    assert.match(closed.stdout, /scope: api, banco/);
    assert.match(closed.stdout, /ia-eval: skip — proves ia/);
    assert.equal(existsSync(path.join(dir, "ran-db")), true, "the database suite ran and stopped the close");
    assert.match(closed.stdout, /doctrina verify --only api,banco/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
