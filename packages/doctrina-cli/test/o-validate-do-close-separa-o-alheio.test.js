// @ts-check
// Change 0388 (dogfood 8, item 15): the close's final validate printed the
// placeholder warning of a spec the change never touched, and ten runs read
// it as their change's own. Inside a close, the warnings of other specs are
// one line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the close's validate step counts other specs' warnings in one line", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "closevalidate-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    run(["init", "--non-interactive", "--project-name", "p"]);
    mkdirSync(path.join(dir, "test"));
    writeFileSync(path.join(dir, "test", "c.test.js"), 'import { test } from "node:test";\ntest("c", () => {});\n');
    writeFileSync(path.join(dir, "package.json"), '{ "name": "p", "type": "module", "scripts": { "test": "node --test" } }\n');
    run(["verify", "--init"]);
    run(["spec", "new", "carrinho"]);
    run(["spec", "new", "pagamento", "--purpose", "Cobranças.", "--realizes", "n/a — test"]);
    assert.match(run(["validate"]).stdout, /carrinho\/spec\.md: acceptance criterion #1 is still the scaffold's placeholder/);
    run(["work", "--capability", "pagamento", "cobrar", "--id", "0001-cobrar", "--quiet"]);
    run(["change", "delta", "0001-cobrar", "pagamento", "--requirement", "event: When cobrar is called, the system shall return the request.", "--replace-criterion", "1: [verified] cobrar works — verified by `test/c.test.js`"]);
    run(["change", "fill", "0001-cobrar", "--what", "Cobrar.", "--task", "t | Files: test/c.test.js | Verify: node --test"]);
    run(["change", "tick", "0001-cobrar", "--all"]);
    const close = run(["close", "0001-cobrar"]);
    assert.equal(close.status, 0, close.stdout.slice(-1500) + close.stderr);
    const validateStep = close.stdout.slice(close.stdout.lastIndexOf("validate"));
    assert.doesNotMatch(validateStep, /carrinho\/spec\.md: acceptance criterion #1/);
    assert.match(close.stdout, /note: {2}\d+ warnings? on specs this change does not touch — carried, not this change's/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
