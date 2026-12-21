// @ts-check
// Change 0407 (field report, 2026-12-18): `work --chore` wrote
// "Lane: product (confident; signals: documentar) — opened as chore", which
// read as a contradiction, and every reader of the header's first word —
// the index, the dossier, the cost ledger — counted the chore as product.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("a chore's lane leads with chore, keeps what the classifier read, and writes no delta", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0407-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env, input: "" });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "cupom", "--purpose", "Coupons.", "--requirement", "ubiquitous: The system shall apply a coupon."]);
    assert.equal(run(["work", "--chore", "documentar o cupom", "--capability", "cupom", "--id", "0001-doc", "--quiet"]).status, 0);
    const proposal = readFileSync(path.join(dir, ".doctrina", "changes", "0001-doc", "proposal.md"), "utf8");
    assert.match(proposal, /^- \*\*Lane:\*\* chore — the classifier read product/m);
    assert.equal(existsSync(path.join(dir, ".doctrina", "changes", "0001-doc", "specs")), false, "no delta for a chore");
    const index = JSON.parse(readFileSync(path.join(dir, ".doctrina", "index.json"), "utf8"));
    const entry = (index.artifacts?.changes ?? []).find((/** @type {any} */ c) => c.id === "0001-doc");
    assert.match(String(entry?.lane ?? ""), /^chore\b/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
