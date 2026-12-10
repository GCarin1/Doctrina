// @ts-check
// Change 0295: the RANKED GUESS comment was deleted by hand in every
// dogfood round, the stale-prose advice did not say how prose is fixed,
// and a close stopped past the apply did not say it resumes. Change 0317:
// the close now undoes its own apply instead; a change applied by hand
// still resumes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("change delta drops the RANKED GUESS comment, and a close stopped past the apply undoes it; an applied change resumes", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0295-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "carrinho"]);
    const spec = path.join(dir, ".doctrina", "specs", "carrinho", "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8").replace("**Realizes:** <product.md success-criteria anchors this delivers, or \"n/a — <why>\">", "**Realizes:** n/a — test").replace("1. [unverified] <observable signal>", "1. [unverified] the cart totals"));
    run(["index", "rebuild"]);
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "ok", run: "node -e \"\"" }] }));
    run(["work", "cupom", "--id", "0001-cupom"]);
    const deltaPath = path.join(dir, ".doctrina", "changes", "0001-cupom", "specs", "carrinho", "delta.md");
    assert.match(readFileSync(deltaPath, "utf8"), /RANKED GUESS/, "scaffolded as a guess");
    // A build gate that fails: the close's verify step, after the apply,
    // stops. (A missing proof no longer gets that far — change 0310 asks
    // coverage before the apply.)
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "build", run: "node -e \"process.exit(1)\"" }] }));
    mkdirSync(path.join(dir, "test"), { recursive: true });
    writeFileSync(path.join(dir, "test", "cupom.test.js"), "// the coupon\n");
    assert.equal(run(["change", "delta", "0001-cupom", "carrinho", "--criterion", "[verified] a coupon discounts — verified by `test/cupom.test.js`", "--bump", "minor"]).status, 0);
    assert.doesNotMatch(readFileSync(deltaPath, "utf8"), /RANKED GUESS/, "writing ops confirms the capability");
    const ch = path.join(dir, ".doctrina", "changes", "0001-cupom");
    writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [x] cupom\n");
    writeFileSync(path.join(ch, "proposal.md"), readFileSync(path.join(ch, "proposal.md"), "utf8")
      .replace("<!-- The shape of the change: artifacts created or modified, specs affected. -->", "- cupom.").replace(/^- \[ \]/gm, "- [x]"));
    mkdirSync(path.join(dir, "test"), { recursive: true });
    const specBefore = readFileSync(spec, "utf8");
    const proposalBefore = readFileSync(path.join(ch, "proposal.md"), "utf8");
    const indexBefore = readFileSync(path.join(dir, ".doctrina", "index.json"), "utf8");
    const stopped = run(["close", "0001-cupom"]);
    assert.notEqual(stopped.status, 0);
    // Change 0317: a gate after the apply stops the close, and the close
    // undoes its apply — the spec, the proposal and the index are as before.
    assert.match(stopped.stdout, /close stopped at "verify"/);
    assert.match(stopped.stdout, /undone the apply — \.doctrina\/specs\/carrinho\/spec\.md, .*\.doctrina\/changes\/0001-cupom\/proposal\.md.* are back as before this close; nothing this close wrote is left/, stopped.stdout);
    assert.match(stopped.stdout, /run the whole close again/);
    assert.doesNotMatch(stopped.stdout, /already applied/);
    assert.equal(readFileSync(spec, "utf8"), specBefore, "the spec is as it was");
    assert.equal(readFileSync(path.join(ch, "proposal.md"), "utf8"), proposalBefore, "the proposal is as it was");
    assert.equal(readFileSync(path.join(dir, ".doctrina", "index.json"), "utf8"), indexBefore, "the index is as it was");
    // A change applied by hand (or by a killed close) still resumes.
    assert.equal(run(["change", "apply", "0001-cupom"]).status, 0);
    const closed = run(["close", "0001-cupom"]);
    assert.notEqual(closed.status, 0);
    assert.match(closed.stdout, /The delta is already applied to the spec; `doctrina close 0001-cupom` resumes from here and does not apply it again/, closed.stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
