// @ts-check
// Change 0384 (dogfood 8, item 8): the secret scan reported a test's fake
// key ("chave-de-teste-fake") and its hint named only guard.allow; one run
// found the EXAMPLE rule in --help after three tries.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("a fake value that says so is not a finding, and the hint names the words", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "fakesecret-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    run(["init", "--non-interactive", "--project-name", "p"]);
    // Assembled at run time: this repository's own scan reads this file.
    const real = run(["guard", "scan", "--text", ["process.env.PAGAMENTO_API_KEY", '= "chave-de-teste-123";'].join(" ")]);
    assert.equal(real.status, 1);
    assert.match(real.stdout, /put EXAMPLE, FAKE, DUMMY, PLACEHOLDER or CHANGEME in it/);
    for (const v of ["chave-FAKE-de-teste", "dummy-api-key-value", "sk_live_EXAMPLEKEY000000"]) {
      assert.equal(run(["guard", "scan", "--text", `const apiKey = "${v}";`]).status, 0, v);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
