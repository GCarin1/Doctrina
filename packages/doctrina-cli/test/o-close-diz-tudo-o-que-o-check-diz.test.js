// @ts-check
// Change 0402 (the 0.28 x 0.29 comparison): the close named "1 unchecked
// task" and stopped, while `change check` named that AND the coverage
// refusal — two agents ticked the box and met the second refusal on the
// next close. The coverage message asked for "planned — <why>" without
// saying a `partial` spec does not defer a proof, and the check's "ready to
// apply" above "fail 2 areas" read as a contradiction.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("a close stopped at its boxes also names the coverage refusal the check names", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0402-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env, input: "" });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "carrinho", "--purpose", "The cart.", "--requirement", "ubiquitous: The system shall total the cart.", "--criterion", "[unverified] the cart totals", "--realizes", "n/a — test", "--implementation", "partial — one test is in question"]);
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "ok", run: "node -e \"\"" }] }));
    run(["work", "cupom", "--id", "0001-cupom", "--capability", "carrinho", "--quiet"]);
    assert.equal(run(["change", "delta", "0001-cupom", "carrinho", "--criterion", "[unverified] a coupon discounts", "--bump", "minor"]).status, 0);
    run(["change", "fill", "0001-cupom", "--what", "A coupon.", "--task", "apply the coupon"]);

    const check = run(["change", "check", "0001-cupom"]);
    assert.match(check.stdout, /coverage would stop at carrinho #2/);
    assert.match(check.stdout, /only planned defers a proof — partial and implemented ask for it/);
    assert.doesNotMatch(check.stdout, /ready to apply/);

    const close = run(["close", "0001-cupom"]);
    assert.equal(close.status, 1);
    assert.match(close.stderr, /the archive would refuse "0001-cupom":\n  - 1 unchecked task/);
    assert.match(close.stderr, /and once those are ticked, the close would also stop at:\n  - coverage would stop at carrinho #2/);
    assert.match(close.stderr, /nothing was written/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
