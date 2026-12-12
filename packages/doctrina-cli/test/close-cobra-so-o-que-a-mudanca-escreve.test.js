// @ts-check
// Change 0299 (ADR 0034): an absorb leaves the baseline criteria
// [unverified] on purpose — an honest gap is the point of it — and the first
// change on that spec could not close until it proved criteria it never went
// near. Three of six dogfood runs stopped there; one flipped a criterion to
// [verified] with no proof to get through. The close now gates the criteria
// its change WRITES; an unproven one it does not touch is carried, said.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { criteriaWritten, criterionKey } from "../src/lib/coverage-model.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("criteriaWritten reads the criteria a delta writes; a delta with no ops writes the whole spec", () => {
  const carry = criteriaWritten([
    { cap: "carrinho", ops: [
      { verb: "append-criterion", value: "[unverified] um cupom de 10% reduz o total" },
      { verb: "replace-criterion", n: 2, value: "[verified] o total soma os itens — verified by `test/c.test.js`" },
      { verb: "set-criterion", n: 4, value: "verified" },
      { verb: "append-requirement", section: "event", value: "Quando …" },
    ] },
    { cap: "nova", ops: [] },
  ]);
  assert.deepEqual([...carry.keys()], ["carrinho"], "a whole-spec delta carries nothing");
  const own = /** @type {any} */ (carry.get("carrinho"));
  assert.ok(own.texts.has(criterionKey("[verified] um cupom de 10% reduz o total — verified by `test/c.test.js`")),
    "flipped to [verified] with its proof, it is still the criterion the change wrote");
  assert.ok(own.texts.has(criterionKey("2. [unverified] o total soma os itens")));
  assert.ok(own.numbers.has(4));
});

test("a change on an absorbed spec closes with the baseline gap carried; a criterion it writes unproven still stops it, naming the file", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0299-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    mkdirSync(path.join(dir, "src"));
    mkdirSync(path.join(dir, "test"));
    writeFileSync(path.join(dir, "src", "carrinho.js"), "export const total = (itens) => itens.reduce((a, b) => a + b, 0);\n");
    writeFileSync(path.join(dir, "test", "carrinho.test.js"), "// total(itens) and the cupom\n");
    run(["init", "--non-interactive", "--project-name", "loja"]);
    run(["spec", "new", "carrinho"]);
    const specPath = path.join(dir, ".doctrina", "specs", "carrinho", "spec.md");
    writeFileSync(specPath, readFileSync(specPath, "utf8")
      .replace("**Status:** draft", "**Status:** active")
      .replace("**Implementation:** planned", "**Implementation:** implemented")
      .replace(/\*\*Realizes:\*\*.*$/m, "**Realizes:** n/a — absorbed baseline")
      .replace(/### Ubiquitous\n\n-\n/, "### Ubiquitous\n\n- The system shall sum the item prices in `total(itens)`.\n")
      .replace("1. [unverified] <observable signal>", "1. [unverified] an empty cart totals 0"));
    run(["index", "rebuild"]);
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "specs", run: "node -e \"\"" }] }));

    const open = (/** @type {string} */ id, /** @type {string} */ criterion) => {
      run(["work", `cupom ${id}`, "--id", id, "--capability", "carrinho", "--quiet"]);
      const ch = path.join(dir, ".doctrina", "changes", id);
      writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [x] the cupom\n");
      writeFileSync(path.join(ch, "proposal.md"), readFileSync(path.join(ch, "proposal.md"), "utf8")
        .replace("<!-- The shape of the change: artifacts created or modified, specs affected. -->", "- spec carrinho: cupom."));
      const d = run(["change", "delta", id, "carrinho",
        "--requirement", "event: When a cupom is given, the system shall take its percent off the total.",
        "--criterion", criterion, "--bump", "minor"]);
      assert.equal(d.status, 0, d.stdout + d.stderr);
      run(["change", "tick", id, "--all"]);
    };

    open("0001-cupom", "[verified] a 10% cupom takes 10% off — verified by `test/carrinho.test.js`");
    const closed = run(["close", "0001-cupom"]);
    assert.equal(closed.status, 0, closed.stdout + closed.stderr);
    assert.match(closed.stdout, /#1 {2}carried — unproven before this change, which does not write it/);
    assert.match(closed.stdout, /1 carried from before this change \(not gated\)/);

    open("0002-limite", "[unverified] a cupom above 100% is refused");
    const before = readFileSync(specPath, "utf8");
    const stopped = run(["close", "0002-limite"]);
    assert.equal(stopped.status, 1, stopped.stdout + stopped.stderr);
    // Change 0310: asked before the apply, so nothing is written.
    assert.match(stopped.stderr, /close stopped before applying anything — it would stop after the apply/);
    assert.match(stopped.stderr, /coverage would stop at carrinho #3 — a criterion this change writes needs a cited proof/);
    assert.match(stopped.stderr, /\.doctrina\/specs\/carrinho\/spec\.md/);
    assert.doesNotMatch(stopped.stderr, /carrinho #1/, "the baseline criterion is carried");
    assert.equal(readFileSync(specPath, "utf8"), before, "nothing was written");

    // Without a close, coverage is the whole truth: nothing is carried.
    const report = run(["coverage", "--strict", "--only", "carrinho"]);
    assert.equal(report.status, 1);
    assert.doesNotMatch(report.stdout, /carried/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
