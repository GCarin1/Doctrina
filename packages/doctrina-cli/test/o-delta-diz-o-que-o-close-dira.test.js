// @ts-check
// Change 0342 (dogfood round 7): `change delta` said "applies cleanly" over
// an append-header that left Implementation "partial; …" — validate refused
// it after the close had archived; its EARS warning named the spec and no
// op; and a [verified] criterion citing a path without backticks, or a file
// not written yet, went in silently and stopped the close later.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { appendHeader, appendRequirement } from "../src/lib/spec-ops.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("append-header joins a clause to a state header's note and refuses a new state", () => {
  const spec = "# x\n\n**Status:** active\n**Implementation:** partial\n**Source:** `a`\n";
  const joined = appendHeader(spec, "Implementation", "totalComCupom (`src/a.js`)");
  assert.match(joined.text ?? "", /^\*\*Implementation:\*\* partial — totalComCupom \(`src\/a\.js`\)$/m);
  const twice = appendHeader(joined.text ?? "", "Implementation", "precoNaTela");
  assert.match(twice.text ?? "", /^\*\*Implementation:\*\* partial — totalComCupom \(`src\/a\.js`\); precoNaTela$/m);
  const state = appendHeader(spec, "Implementation", "verified — done");
  assert.match(state.error ?? "", /adds to the note of Implementation, and "verified — done" is a new state — set it instead: --op "set-header Implementation: verified — done"/);
  // A list header keeps its comma.
  assert.match(appendHeader(spec, "Source", "`b`").text ?? "", /^\*\*Source:\*\* `a`, `b`$/m);
});

test("change delta names the EARS fix by its op, and a [verified] criterion whose proof the close will not find", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0342-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "carrinho", "--purpose", "The cart.", "--requirement", "ubiquitous: The system shall total the cart.", "--criterion", "[unverified] the cart totals", "--realizes", "n/a — test"]);
    mkdirSync(path.join(dir, "test"), { recursive: true });
    writeFileSync(path.join(dir, "test", "a.test.js"), "// a\n");
    run(["work", "cupom", "--id", "0001-cupom", "--capability", "carrinho", "--quiet"]);
    const r = run(["change", "delta", "0001-cupom", "carrinho",
      "--requirement", "unwanted: The system shall reject a coupon above 100.",
      "--criterion", "[verified] a coupon discounts — verified by test/a.test.js",
      "--criterion", "[verified] the screen shows it — verified by `test/later.test.js`",
      "--criterion", "[verified] the total holds — verified by `test/a.test.js`",
      "--bump", "minor"]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /the delta writes unwanted 1 into \.doctrina\/specs\/carrinho\/spec\.md: Unwanted-behavior: missing a negation .* rewrite it in the delta: `change delta --replace-requirement "unwanted 1: <text>"`/);
    assert.match(r.stdout, /criterion 2 is \[verified\] and cites no path in backticks — .*--replace-criterion "2: /);
    assert.match(r.stdout, /criterion 3 cites `test\/later\.test\.js`, which is not on disk yet/);
    assert.doesNotMatch(r.stdout, /! .*criterion 4/, "a proof on disk, in backticks, says nothing");
    // The numbers the new lines will have once the delta lands (`show` reads them).
    assert.match(r.stdout, /new carrinho-R2 · unwanted 1: The system shall reject a coupon above 100\./);
    assert.match(r.stdout, /new carrinho-C2 · criterion 2: \[verified\] a coupon discounts/);
    assert.match(r.stdout, /new carrinho-C4 · criterion 4: \[verified\] the total holds/);
    // The delta was written: advice, never a refusal.
    assert.match(readFileSync(path.join(dir, ".doctrina", "changes", "0001-cupom", "specs", "carrinho", "delta.md"), "utf8"), /append-criterion/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("append-requirement into an empty section keeps a blank line before the next heading", () => {
  const spec = "# x\n\n## Requirements (EARS)\n\n### Ubiquitous\n\n- The system shall total.\n\n### Unwanted-behavior (must-not)\n\n### Optional\n\n## Acceptance criteria\n";
  const r = appendRequirement(spec, "unwanted", "The system shall not accept a coupon above 100.");
  assert.match(r.text ?? "", /### Unwanted-behavior \(must-not\)\n\n- The system shall not accept a coupon above 100\.\n\n### Optional/);
});
