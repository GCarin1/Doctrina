// @ts-check
// Change 0341 (dogfood round 7): `change check` printed "ready to close"
// over a change whose criterion cited its test without backticks, and the
// close then refused at coverage — the check never asked what the close
// asks before its apply. And a close stopped after its archive said
// "`doctrina close <id>` resumes from here", which answered "not found".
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
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["spec", "new", "carrinho", "--purpose", "The cart.", "--requirement", "ubiquitous: The system shall total the cart.", "--criterion", "[unverified] the cart totals", "--realizes", "n/a — test", "--implementation", "implemented"]);
  writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "ok", run: "node -e \"\"" }] }));
  mkdirSync(path.join(dir, "test"), { recursive: true });
  writeFileSync(path.join(dir, "test", "cupom.test.js"), "// the coupon\n");
  return run;
}

/** @param {string} dir @param {string} id */
function finish(dir, id) {
  const ch = path.join(dir, ".doctrina", "changes", id);
  writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [x] cupom\n");
  writeFileSync(path.join(ch, "proposal.md"), readFileSync(path.join(ch, "proposal.md"), "utf8")
    .replace("<!-- The shape of the change: artifacts created or modified, specs affected. -->", "- cupom.").replace(/^- \[ \]/gm, "- [x]"));
}

test("change check fails where the close would refuse before its apply: a proof cited without backticks", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0341-"));
  try {
    const run = project(dir);
    run(["work", "cupom", "--id", "0001-cupom", "--capability", "carrinho", "--quiet"]);
    assert.equal(run(["change", "delta", "0001-cupom", "carrinho", "--criterion", "[verified] a coupon discounts — verified by test/cupom.test.js", "--bump", "minor"]).status, 0);
    finish(dir, "0001-cupom");
    const check = run(["change", "check", "0001-cupom"]);
    assert.notEqual(check.status, 0, check.stdout);
    assert.match(check.stdout, /✗ \[close\] coverage would stop at carrinho #2 — .*a path in backticks/, check.stdout);
    assert.doesNotMatch(check.stdout, /is ready to close/);
    const close = run(["close", "0001-cupom"]);
    assert.notEqual(close.status, 0);
    assert.match(close.stderr, /coverage would stop at carrinho #2/, "the close refuses the same thing");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a close stopped after its archive names the archive and the step, not a second close", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0341b-"));
  try {
    const run = project(dir);
    run(["work", "cupom", "--id", "0001-cupom", "--capability", "carrinho", "--quiet"]);
    assert.equal(run(["change", "delta", "0001-cupom", "carrinho", "--criterion", "[verified] a coupon discounts — verified by `test/cupom.test.js`", "--bump", "minor"]).status, 0);
    finish(dir, "0001-cupom");
    // Debt the validate step finds and no step before the archive reads:
    // an ADR file whose name the index does not hold.
    writeFileSync(path.join(dir, ".doctrina", "decisions", "0099-stray.md"), "# 0099. Stray\n");
    const close = run(["close", "0001-cupom"]);
    assert.notEqual(close.status, 0, close.stdout);
    assert.match(close.stdout, /close stopped at "validate"/, close.stdout + close.stderr);
    assert.match(close.stdout, /The change is already archived at \.doctrina\/changes\/archive\/[\d-]+-0001-cupom\/ — the specs hold the delta and `doctrina close 0001-cupom` has nothing left to run/, close.stdout);
    assert.match(close.stdout, /doctrina validate/);
    assert.doesNotMatch(close.stdout, /resumes from here/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
