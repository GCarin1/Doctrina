// @ts-check
// Change 0378 (dogfood 8, item 2): eight comparison runs met a contradiction
// creating a capability — `spec new` with content wrote the spec outside the
// change, and the "ADDED delta with the full body" the playbook asked for no
// longer applied. `change delta` on a capability with no spec now builds the
// ADDED body from the spec template and the ops; the close writes the spec.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("change delta builds a new capability's ADDED delta and the close writes the spec", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "newcap-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    mkdirSync(path.join(dir, "test"));
    writeFileSync(path.join(dir, "test", "c.test.js"), 'import { test } from "node:test";\ntest("c", () => {});\n');
    writeFileSync(path.join(dir, "package.json"), '{ "name": "p", "type": "module", "scripts": { "test": "node --test" } }\n');
    run(["verify", "--init"]);
    run(["work", "--capability", "pagamento", "cobrar pagamento", "--id", "0001-cobrar", "--quiet"]);
    const d1 = run(["change", "delta", "0001-cobrar", "pagamento", "--op", "replace-section Purpose: Monta cobranças.", "--op", "set-header Realizes: n/a — test",
      "--requirement", "event: When cobrar is called, the system shall return the request.", "--criterion", "[verified] cobrar returns the url — verified by `test/c.test.js`", "--bump", "minor"]);
    assert.equal(d1.status, 0, d1.stderr);
    assert.match(d1.stdout, /a new capability: the close writes \.doctrina\/specs\/pagamento\/spec\.md from this body, at version 0\.1\.0/);
    assert.match(d1.stdout, /new pagamento-R1 · event 1/);
    const d2 = run(["change", "delta", "0001-cobrar", "pagamento", "--criterion", "[unverified] cobrar without a key throws"]);
    assert.equal(d2.status, 0, d2.stderr);
    const delta = readFileSync(path.join(dir, ".doctrina", "changes", "0001-cobrar", "specs", "pagamento", "delta.md"), "utf8");
    assert.match(delta, /\*\*Operation:\*\* ADDED/);
    assert.match(delta, /1\. \[verified\] cobrar returns the url/);
    assert.match(delta, /2\. \[unverified\] cobrar without a key throws/);
    assert.doesNotMatch(delta, /<observable signal>/);
    assert.equal(existsSync(path.join(dir, ".doctrina", "specs", "pagamento", "spec.md")), false, "nothing written outside the change");

    run(["change", "delta", "0001-cobrar", "pagamento", "--op", "remove-criterion 2"]);
    run(["change", "fill", "0001-cobrar", "--what", "Cobrar.", "--task", "t | Files: test/c.test.js | Verify: node --test"]);
    run(["change", "tick", "0001-cobrar", "--all"]);
    const close = run(["close", "0001-cobrar"]);
    assert.equal(close.status, 0, close.stdout.slice(-1200) + close.stderr);
    const spec = readFileSync(path.join(dir, ".doctrina", "specs", "pagamento", "spec.md"), "utf8");
    assert.match(spec, /\*\*Version:\*\* 0\.1\.0/);
    assert.match(spec, /When cobrar is called, the system shall return the request\./);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("spec new says so when a change is open", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "newcap2-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["work", "--capability", "pagamento", "cobrar pagamento", "--id", "0001-cobrar", "--quiet"]);
    assert.match(run(["spec", "new", "pagamento"]).stdout, /change 0001-cobrar is open — if it adds this capability, write it inside the change instead: `doctrina change delta 0001-cobrar pagamento/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
