// @ts-check
// Change 0313 (field report P15, P18, P19, P26, P28, P35): coverage counted
// a test that only runs on Windows as proof on a Linux machine, a suite that
// skips itself without its database passed `verify`, the build gate never
// said what it left out, and a sample under an ignored folder passed locally
// and broke CI. Now a citation says where it runs — "(on windows)",
// "(needs AEGIS_POSTGRES_URL)" — and coverage says it was not run here; a
// verify check declares "on" and "needs"; a proof git ignores is refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { HERE, proofConditions } from "../src/lib/coverage-model.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const ELSEWHERE = HERE === "windows" ? "linux" : "windows";

function sandbox() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0313-"));
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  delete env.AEGIS_POSTGRES_URL;
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "aegis"]);
  mkdirSync(path.join(dir, "tests"));
  return { dir, run };
}

test("proofConditions reads where a citation runs", () => {
  assert.deepEqual(proofConditions("[verified] blocks — verified by `tests/fw.rs` (on windows)"), { on: "windows", needs: [] });
  assert.deepEqual(proofConditions("[verified] same rows — verified by `tests/pg.rs` (needs AEGIS_POSTGRES_URL, PGUSER)"), { on: null, needs: ["AEGIS_POSTGRES_URL", "PGUSER"] });
  assert.deepEqual(proofConditions("[verified] plain — verified by `tests/a.rs`"), { on: null, needs: [] });
});

test("coverage says a proof was not run here; a proof git ignores is refused under --strict", () => {
  const { dir, run } = sandbox();
  try {
    writeFileSync(path.join(dir, "tests", "fw.test.js"), "//\n");
    writeFileSync(path.join(dir, "tests", "pg.test.js"), "//\n");
    mkdirSync(path.join(dir, "samples"));
    writeFileSync(path.join(dir, "samples", "eicar.test.js"), "//\n");
    writeFileSync(path.join(dir, ".gitignore"), "samples/\n");
    run(["spec", "new", "scan"]);
    const spec = path.join(dir, ".doctrina", "specs", "scan", "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8").replace("1. [unverified] <observable signal>", [
      `1. [verified] the rule is applied — verified by \`tests/fw.test.js\` (on ${ELSEWHERE})`,
      "2. [verified] both databases agree — verified by `tests/pg.test.js` (needs AEGIS_POSTGRES_URL)",
    ].join("\n")));
    run(["index", "rebuild"]);
    const ok = run(["coverage", "--strict"]);
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, new RegExp(`#1  proven on ${ELSEWHERE} — this ${HERE} run cannot execute it`));
    assert.match(ok.stdout, /#2  needs AEGIS_POSTGRES_URL, unset here — a run without it skips its test/);
    assert.match(ok.stdout, /2 proven only where this machine cannot run \(CI\)/);

    writeFileSync(spec, readFileSync(spec, "utf8").replace(/^2\. .*$/m, "2. [verified] EICAR is quarantined — verified by `samples/eicar.test.js`"));
    run(["index", "rebuild"]);
    const refused = run(["coverage", "--strict"]);
    assert.equal(refused.status, 1, refused.stdout);
    assert.match(refused.stdout, /#2  its proof is ignored by git: `samples\/eicar\.test\.js` is ignored \(\.gitignore\): no commit carries it, so CI never runs it/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("verify lists a check for another platform as not run here, and fails a check whose environment is missing", () => {
  const { dir, run } = sandbox();
  try {
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [
      { name: "lint", run: "node -e \"\"" },
      { name: "clippy-windows", run: "node -e \"process.exit(1)\"", on: ELSEWHERE },
    ] }));
    const away = run(["verify"]);
    assert.equal(away.status, 0, away.stdout + away.stderr);
    assert.match(away.stdout, new RegExp(`○ clippy-windows — runs on ${ELSEWHERE}; not run on this ${HERE} machine`));
    assert.match(away.stdout, new RegExp(`ok 1/1 checks passed \\(1 not run here: clippy-windows on ${ELSEWHERE}\\)`));

    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [
      { name: "siem-postgres", run: "node -e \"\"", needs: ["AEGIS_POSTGRES_URL"] },
    ] }));
    const missing = run(["verify"]);
    assert.equal(missing.status, 1, missing.stdout + missing.stderr);
    assert.match(missing.stdout, /✗ siem-postgres — needs AEGIS_POSTGRES_URL, which is not set: its tests would skip and prove nothing/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
