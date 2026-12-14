// @ts-check
// Change 0403 (the 0.28 x 0.29 comparison): `change delta` on a new
// capability built its body from the spec template and said nothing about
// the template's Realizes (`<product.md success-criteria anchors…>`) and
// empty Purpose it kept; two agents found them by reading the file, and one
// closed with them written into the spec.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("a new capability's template Realizes and Purpose are said on write and refused by the check until replaced", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0403-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env, input: "" });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["work", "preco em texto", "--id", "0001-preco", "--quiet"]);
    const delta = run(["change", "delta", "0001-preco", "preco-texto", "--requirement", "ubiquitous: The system shall read a price written in reais."]);
    assert.equal(delta.status, 0, delta.stderr);
    assert.match(delta.stdout, /the new spec's Realizes is still the template's — `doctrina change delta 0001-preco preco-texto --op "set-header Realizes: /);
    assert.match(delta.stdout, /the new spec's Purpose is still the template's — `doctrina change delta 0001-preco preco-texto --op "replace-section Purpose: /);

    const check = run(["change", "check", "0001-preco"]);
    assert.match(check.stdout, /preco-texto \(ADDED\): the new spec's Realizes is still the template's/);
    assert.match(check.stdout, /preco-texto \(ADDED\): the new spec's Purpose is still the template's/);

    const fixed = run(["change", "delta", "0001-preco", "preco-texto", "--op", "set-header Realizes: n/a — a test project", "--op", "replace-section Purpose: Reads a price written in reais."]);
    assert.equal(fixed.status, 0, fixed.stderr);
    assert.doesNotMatch(fixed.stdout, /still the template's/);
    assert.doesNotMatch(run(["change", "check", "0001-preco"]).stdout, /still the template's/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
