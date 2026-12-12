// @ts-check
// Change 0375 (dogfood 8, item 3): a close on a project with no code said
// "closed — verified" and "coverage passed" while every criterion the change
// wrote was deferred. "verified" names the verify step; the closing line now
// also says how many criteria the change writes are proven.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "closeproof-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  return { dir, run };
}

test("a close whose criteria are all deferred says none is proven", () => {
  const p = project();
  try {
    p.run(["verify", "--init"]);
    p.run(["spec", "new", "pausa", "--purpose", "Pausa de assinatura.", "--requirement", "ubiquitous: The system shall allow a pause of up to 60 days.", "--criterion", "[unverified] a pause of 60 days is accepted", "--implementation", "planned — no code yet", "--realizes", "n/a — no anchors", "--status", "active"]);
    p.run(["work", "--capability", "pausa", "pausa ate 90 dias", "--id", "0001-pausa", "--quiet"]);
    p.run(["change", "delta", "0001-pausa", "pausa", "--criterion", "[unverified] a pause of 90 days is accepted", "--bump", "minor"]);
    p.run(["change", "fill", "0001-pausa", "--what", "Pause up to 90 days.", "--task", "spec only | Verify: manual — spec reviewed"]);
    p.run(["change", "tick", "0001-pausa", "--all"]);
    const close = p.run(["close", "0001-pausa"]);
    assert.equal(close.status, 0, close.stdout + close.stderr);
    assert.match(close.stdout, /✓ change 0001-pausa closed — .*0 of 1 criteria this change writes is proven; 1 deferred/);
    assert.doesNotMatch(close.stdout, /— coverage passed\n/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("a close that proves its criterion says so", () => {
  const p = project();
  try {
    mkdirSync(path.join(p.dir, "test"));
    writeFileSync(path.join(p.dir, "test", "pausa.test.js"), 'import { test } from "node:test";\ntest("90", () => {});\n');
    writeFileSync(path.join(p.dir, "package.json"), '{ "name": "p", "type": "module", "scripts": { "test": "node --test" } }\n');
    p.run(["verify", "--init"]);
    p.run(["spec", "new", "pausa", "--purpose", "Pausa.", "--requirement", "ubiquitous: The system shall allow a pause.", "--realizes", "n/a — no anchors"]);
    p.run(["work", "--capability", "pausa", "pausa ate 90 dias", "--id", "0001-pausa", "--quiet"]);
    p.run(["change", "delta", "0001-pausa", "pausa", "--criterion", "[verified] a pause of 90 days is accepted — verified by `test/pausa.test.js`", "--bump", "minor"]);
    p.run(["change", "fill", "0001-pausa", "--what", "Pause up to 90 days.", "--task", "test | Files: test/pausa.test.js | Verify: node --test"]);
    p.run(["change", "tick", "0001-pausa", "--all"]);
    const close = p.run(["close", "0001-pausa"]);
    assert.match(close.stdout, /1 of 1 criteria this change writes is proven\./, close.stdout.slice(-1500) + close.stderr);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
