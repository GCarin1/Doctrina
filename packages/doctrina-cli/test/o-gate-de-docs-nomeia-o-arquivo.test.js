// @ts-check
// Change 0385 (dogfood 8, item 9): in a project with no README and no docs/,
// the docs gate refused a change that added an environment variable and
// said "document it in a README, or under docs/"; four runs created a README
// by guesswork. It names the file, the card line and the n/a declaration.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { docsRemedy } from "../src/lib/docs-impact.js";

test("with nowhere to document, the remedy names the file, the card line and the n/a way out", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "docsremedy-"));
  try {
    const r = docsRemedy(dir);
    assert.match(r, /create README\.md with a section that names it/);
    assert.match(r, /add README\.md to a card's Files: line/);
    assert.match(r, /- \*\*Documented surface:\*\* n\/a — <why>/);
    writeFileSync(path.join(dir, "README.md"), "# p\n");
    assert.equal(docsRemedy(dir), "document it in README.md");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
