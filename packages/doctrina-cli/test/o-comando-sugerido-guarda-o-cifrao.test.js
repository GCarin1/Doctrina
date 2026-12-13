// @ts-check
// Change 0389 (dogfood 8, item 19): the context command the work playbook
// suggests stripped `$` from the request ("R$ 2,00" became "R 2,00"). It is
// now quoted for the shell, so the request survives and nothing in it runs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the suggested context command keeps R$ and runs nothing from the request", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "forquery-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "pagamento"]);
    const out = run(["work", "--capability", "pagamento", "taxa de R$ 2,00 na cobrança $(touch PWNED)"]).stdout;
    const line = out.split("\n").find((l) => /doctrina context pagamento --for /.test(l)) ?? "";
    assert.match(line, /--for 'taxa de R\$ 2,00 na cobrança \$\(touch PWNED\)' --concat/);
    // Pasted into a shell, the quoted request is one argument and runs nothing.
    const echoed = spawnSync("sh", ["-c", `printf '%s' ${line.trim().replace(/^doctrina context pagamento --for /, "").replace(/ --concat$/, "")}`], { cwd: dir, encoding: "utf8" });
    assert.equal(echoed.stdout, "taxa de R$ 2,00 na cobrança $(touch PWNED)");
    assert.equal(existsSync(path.join(dir, "PWNED")), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
