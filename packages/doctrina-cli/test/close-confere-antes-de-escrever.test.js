// @ts-check
// Change 0310 (field report P1, P32): the close applied the delta to the
// spec and only then stopped at coverage or at the docs gate, leaving the
// project half-closed. It now asks both before writing anything. And a
// change with no delta, which writes no criterion, carries the tree's
// unproven criteria instead of answering for every one of them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function sandbox() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0310-"));
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "loja"]);
  writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "specs", run: "node -e \"\"" }] }));
  run(["spec", "new", "carrinho"]);
  const spec = path.join(dir, ".doctrina", "specs", "carrinho", "spec.md");
  writeFileSync(spec, readFileSync(spec, "utf8")
    .replace(/\*\*Realizes:\*\*.*$/m, "**Realizes:** n/a — test")
    .replace(/### Ubiquitous\n\n-\n/, "### Ubiquitous\n\n- The system shall sum the cart.\n")
    .replace("1. [unverified] <observable signal>", "1. [unverified] an empty cart totals 0"));
  run(["index", "rebuild"]);
  return { dir, run, spec };
}

function ready(/** @type {string} */ dir, /** @type {string} */ id, what = "- the cart.") {
  const ch = path.join(dir, ".doctrina", "changes", id);
  writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [x] done\n");
  writeFileSync(path.join(ch, "proposal.md"), readFileSync(path.join(ch, "proposal.md"), "utf8")
    .replace("<!-- The shape of the change: artifacts created or modified, specs affected. -->", what));
}

test("the docs gate is asked before the apply: a refusal writes nothing", () => {
  const { dir, run, spec } = sandbox();
  try {
    // Doctrina's own repository, where its command names are a surface (ADR 0036).
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "doctrina-cli" }));
    run(["work", "cart totals", "--id", "0001-x", "--capability", "carrinho", "--quiet"]);
    mkdirSync(path.join(dir, "test"));
    writeFileSync(path.join(dir, "test", "c.test.js"), "//\n");
    run(["change", "delta", "0001-x", "carrinho", "--criterion", "[verified] a cart of two items sums them — verified by `test/c.test.js`"]);
    ready(dir, "0001-x", "- `doctrina coverage` gains a flag for it.");
    const before = readFileSync(spec, "utf8");
    const r = run(["close", "0001-x"]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /close stopped before applying anything — it would stop after the apply/);
    assert.match(r.stderr, /the docs gate would stop it/);
    assert.match(r.stderr, /named at \.doctrina\/changes\/0001-x\/proposal\.md:\d+/);
    assert.equal(readFileSync(spec, "utf8"), before, "the spec is untouched");
    assert.match(readFileSync(path.join(dir, ".doctrina", "changes", "0001-x", "proposal.md"), "utf8"), /- \*\*Status:\*\* proposed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a change with no delta carries the tree's unproven criteria, and still fails on a false citation", () => {
  const { dir, run, spec } = sandbox();
  try {
    run(["work", "tidy the readme", "--chore", "--id", "0001-tidy", "--quiet"]);
    ready(dir, "0001-tidy", "- README tidied.");
    const ok = run(["close", "0001-tidy"]);
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, /1 carried from before this change \(not gated\)/);

    // A citation that resolves nowhere is a false claim, not a gap.
    writeFileSync(spec, readFileSync(spec, "utf8").replace("1. [unverified] an empty cart totals 0", "1. [verified] an empty cart totals 0 — verified by `test/gone.test.js`"));
    run(["index", "rebuild"]);
    run(["work", "tidy the license", "--chore", "--id", "0002-tidy", "--quiet"]);
    ready(dir, "0002-tidy", "- LICENSE tidied.");
    const refused = run(["close", "0002-tidy"]);
    assert.equal(refused.status, 1, refused.stdout + refused.stderr);
    assert.match(refused.stderr, /coverage would stop at carrinho #1/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
