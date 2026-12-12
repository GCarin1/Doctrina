// @ts-check
// Change 0319, field report P38: a delta had no op for a prose section —
// Purpose, Out of scope — and the project edited the spec by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { applyOps, parseOp } from "../src/lib/spec-ops.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const SPEC = "# S\n\n**Status:** active\n\n## Purpose\n\n<!-- One paragraph. -->\n\nThe system pays.\n\n## Requirements (EARS)\n\n### Ubiquitous\n\n- x\n\n## Out of scope for this spec\n\n-\n";

test("append-section adds a bullet under a bullet and a paragraph under prose; replace-section keeps the comment and reports what it took out", () => {
  const out = applyOps(SPEC, ["append-section Out of scope: - refunds to a card", "append-section Out of scope: - chargebacks"].map(parseOp));
  assert.deepEqual(out.errors, []);
  assert.match(out.text, /## Out of scope for this spec\n\n- refunds to a card\n- chargebacks\n$/, "the placeholder '-' is gone, the heading matched by its start");
  const para = applyOps(SPEC, [parseOp("append-section Purpose: It also refunds.")]);
  assert.match(para.text, /The system pays\.\n\nIt also refunds\.\n\n## Requirements/);
  const rep = applyOps(SPEC, [parseOp("replace-section Purpose: The system pays and refunds.")]);
  assert.match(rep.text, /## Purpose\n\n<!-- One paragraph\. -->\n\nThe system pays and refunds\.\n\n## Requirements/);
  assert.deepEqual(rep.replaced, [{ verb: "replace-section", label: "\"Purpose\"", old: "The system pays.", now: "The system pays and refunds." }]);
});

test("a section op refuses a numbered section and an unknown heading, naming the sections there are", () => {
  assert.match(applyOps(SPEC, [parseOp("append-section Requirements: x")]).errors[0], /written by append-requirement \/ replace-requirement/);
  assert.match(applyOps(SPEC, [parseOp("replace-section Acceptance: x")]).errors[0] ?? "", /no "## Acceptance" section/);
  assert.match(applyOps(SPEC, [parseOp("append-section Nope: x")]).errors[0], /the spec's sections: Purpose, Requirements \(EARS\), Out of scope for this spec/);
});

test("change delta --replace-section prints the prose it takes out, and the close applies it", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0319-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "pagamento"]);
    const spec = path.join(dir, ".doctrina", "specs", "pagamento", "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8").replace(/(## Purpose\n\n<!--[^\n]*-->\n)/, "$1\nTakes payments.\n"));
    run(["work", "refunds", "--id", "0001-r", "--capability", "pagamento", "--quiet"]);
    const d = run(["change", "delta", "0001-r", "pagamento", "--replace-section", "Purpose: Takes payments and refunds them.", "--append-section", "Out of scope: - chargebacks"]);
    assert.equal(d.status, 0, d.stdout + d.stderr);
    assert.match(d.stdout, /replace-section "Purpose" replaces: "Takes payments\."/);
    run(["change", "fill", "0001-r", "--what", "refunds", "--task", "refund"]);
    const a = run(["change", "apply", "0001-r"]);
    assert.equal(a.status, 0, a.stdout + a.stderr);
    const after = readFileSync(spec, "utf8");
    assert.match(after, /\nTakes payments and refunds them\.\n/);
    assert.doesNotMatch(after, /\nTakes payments\.\n/);
    assert.match(after, /## Out of scope for this spec\n\n- chargebacks\n/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
