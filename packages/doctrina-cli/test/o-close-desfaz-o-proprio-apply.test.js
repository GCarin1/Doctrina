// @ts-check
// Change 0317 (ADR 0039): a close that a later gate stops undoes its own
// apply. Field report round 0035, P1: verify (an E2E suite) failed after the
// apply, and the specs were already rewritten.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { restoreApply, snapshotApply } from "../src/lib/apply-undo.js";

test("the snapshot puts back a rewritten spec, removes a spec an ADDED delta created with its folder, and brings back one a REMOVED delta took", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0317-"));
  try {
    const d = path.join(dir, ".doctrina");
    const ch = path.join(d, "changes", "0001-x");
    for (const cap of ["velha", "nova", "some"]) {
      mkdirSync(path.join(ch, "specs", cap), { recursive: true });
      writeFileSync(path.join(ch, "specs", cap, "delta.md"), `# Spec Delta — capability: ${cap}\n`);
    }
    mkdirSync(path.join(d, "specs", "velha"), { recursive: true });
    mkdirSync(path.join(d, "specs", "some"), { recursive: true });
    writeFileSync(path.join(d, "specs", "velha", "spec.md"), "antes\r\n");
    writeFileSync(path.join(d, "specs", "some", "spec.md"), "vai sumir\n");
    writeFileSync(path.join(ch, "proposal.md"), "- **Status:** proposed\n");
    writeFileSync(path.join(d, "index.json"), "{}\n");

    const snap = snapshotApply(dir, ch);
    // What an apply writes.
    writeFileSync(path.join(d, "specs", "velha", "spec.md"), "depois\n");
    mkdirSync(path.join(d, "specs", "nova"));
    writeFileSync(path.join(d, "specs", "nova", "spec.md"), "nova\n");
    unlinkSync(path.join(d, "specs", "some", "spec.md"));
    rmSync(path.join(d, "specs", "some"), { recursive: true });
    writeFileSync(path.join(ch, "proposal.md"), "- **Status:** applied\n");
    writeFileSync(path.join(d, "index.json"), "{\"x\":1}\n");

    const restored = restoreApply(dir, snap);
    assert.equal(readFileSync(path.join(d, "specs", "velha", "spec.md"), "utf8"), "antes\r\n", "byte for byte, line endings included");
    assert.equal(existsSync(path.join(d, "specs", "nova")), false, "the folder the apply created is gone");
    assert.equal(readFileSync(path.join(d, "specs", "some", "spec.md"), "utf8"), "vai sumir\n");
    assert.equal(readFileSync(path.join(ch, "proposal.md"), "utf8"), "- **Status:** proposed\n");
    assert.equal(readFileSync(path.join(d, "index.json"), "utf8"), "{}\n");
    assert.ok(restored.includes(".doctrina/specs/nova/spec.md"));
    assert.equal(restored.length, 5, restored.join(", "));
    assert.deepEqual(restoreApply(dir, snap), [], "nothing left to undo the second time");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
