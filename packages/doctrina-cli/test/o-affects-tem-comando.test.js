// @ts-check
// Change 0382 (dogfood 8, item 6): a guessed capability stayed in the
// proposal's Affects specs after its delta was removed, the close refused on
// the mismatch, and every run edited the header by hand. `change fill
// --affects` sets it, and the refusal names that command.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the Affects mismatch names change fill --affects, which corrects it", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "affects-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "carrinho"]);
    run(["spec", "new", "pagamento", "--purpose", "Cobranças."]);
    run(["work", "--capability", "carrinho", "cobrar", "--id", "0001-cobrar", "--quiet"]);
    rmSync(path.join(dir, ".doctrina", "changes", "0001-cobrar", "specs", "carrinho"), { recursive: true, force: true });
    run(["change", "delta", "0001-cobrar", "pagamento", "--requirement", "event: When cobrar is called, the system shall return the request."]);
    const check = run(["change", "check", "0001-cobrar"]).stdout;
    assert.match(check, /Affects specs names "carrinho", and the change carries no delta for it — `doctrina change fill 0001-cobrar --affects "pagamento"`/);
    assert.equal(run(["change", "fill", "0001-cobrar", "--affects", "pagamento"]).status, 0);
    assert.match(readFileSync(path.join(dir, ".doctrina", "changes", "0001-cobrar", "proposal.md"), "utf8"), /^- \*\*Affects specs:\*\* pagamento$/m);
    assert.doesNotMatch(run(["change", "check", "0001-cobrar"]).stdout, /Affects specs names/);
    assert.equal(run(["change", "fill", "0001-cobrar", "--affects", "Not A Cap!"]).status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
