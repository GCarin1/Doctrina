// @ts-check
// Change 0308 (ADR 0036): in a project that USES Doctrina, a proposal saying
// "`doctrina verify` runs real checks" names a tool — the docs gate read it
// as a documented surface and stopped the close in the round-5 dogfood.
// Doctrina's command names signal only in Doctrina's own repository; the
// project's declared surface still signals everywhere.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { documentedSurfaceSignals, isDoctrinaItself } from "../src/lib/docs-impact.js";

function change(/** @type {string} */ root) {
  const ch = path.join(root, ".doctrina", "changes", "0001-x");
  mkdirSync(ch, { recursive: true });
  writeFileSync(path.join(ch, "proposal.md"), "# Change 0001-x\n\n- **Lane:** product\n\n## What\n\n- adds tests, so `doctrina verify` runs real checks.\n");
  return ch;
}

test("a project that uses Doctrina: its proposal naming `doctrina verify` signals nothing", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "doctrina-0308-"));
  try {
    writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: "loja" }));
    assert.equal(isDoctrinaItself(root), false);
    assert.deepEqual(documentedSurfaceSignals(change(root), root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("Doctrina's own repository: the same line is a command signal", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "doctrina-0308-self-"));
  try {
    mkdirSync(path.join(root, "packages", "doctrina-cli"), { recursive: true });
    writeFileSync(path.join(root, "packages", "doctrina-cli", "package.json"), JSON.stringify({ name: "doctrina-cli" }));
    assert.equal(isDoctrinaItself(root), true);
    assert.deepEqual(documentedSurfaceSignals(change(root), root), ["commands: verify"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
