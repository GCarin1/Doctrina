// @ts-check
// Change 0387 (dogfood 8, item 13): a card said "Requirement: carrinho-R2"
// while the spec slice on it showed requirements without ids. The card now
// resolves each id it names, against the spec as the change leaves it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the card names what each id it carries means", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "cardids-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "carrinho", "--requirement", "ubiquitous: The system shall sum price times quantity."]);
    run(["work", "--capability", "carrinho", "cupom", "--id", "0001-cupom", "--quiet"]);
    run(["change", "delta", "0001-cupom", "carrinho", "--requirement", "event: When a coupon is given, the system shall apply its percentage.", "--criterion", "[unverified] a 10% coupon on 100 gives 90"]);
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-cupom", "tasks.md"), "# Tasks\n\n- [ ] apply the coupon\n  Requirement: carrinho-R2, carrinho-C2, carrinho-R9\n");
    const card = run(["change", "card", "0001-cupom"]).stdout;
    assert.match(card, /## What the card's ids name/);
    assert.match(card, /- carrinho-R2: When a coupon is given, the system shall apply its percentage\./);
    assert.match(card, /- carrinho-C2: \[unverified\] a 10% coupon on 100 gives 90/);
    assert.match(card, /- carrinho-R9: \(no such requirement in carrinho — check the id\)/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
