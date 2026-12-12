// @ts-check
// Change 0344 (dogfood round 7): messages that said less than they knew —
// `delivery tick 2` answered "ticked 1 Release box"; coverage printed the
// template's "planned — <why>" instead of the spec's own header; `change
// check` failed an unwritten What and scaffold tasks without naming
// `change fill`; and the EARS shapes, Portuguese included, were only in a
// comment of the file `spec new` had already written.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("coverage quotes the spec's own Implementation, and change check names change fill", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0344-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "carrinho", "--purpose", "The cart.", "--requirement", "ubiquitous: The system shall total the cart.",
      "--criterion", "[unverified] the cart totals", "--realizes", "n/a — test", "--implementation", "planned — the app lives elsewhere"]);
    const cov = run(["coverage"]);
    assert.match(cov.stdout, /#1 {2}deferred — spec declares "Implementation: planned — the app lives elsewhere"/);
    assert.doesNotMatch(cov.stdout, /<why>/);
    run(["work", "cupom", "--id", "0001-cupom", "--capability", "carrinho", "--quiet"]);
    const check = run(["change", "check", "0001-cupom"]);
    assert.match(check.stdout, /unwritten section \(What\) — .*: `doctrina change fill 0001-cupom --what "<text>"`/);
    assert.match(check.stdout, /scaffold placeholder tasks .*`doctrina change fill 0001-cupom --task "<task>"` replaces them/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("delivery tick names the boxes it ticked", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0344b-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const ws = path.join(dir, "ws");
    const api = path.join(dir, "api");
    mkdirSync(ws, { recursive: true });
    mkdirSync(api, { recursive: true });
    const run = (/** @type {string[]} */ args, cwd = ws) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: api });
    assert.equal(run(["workspace", "init", ".", "--name", "loja", "--no-git"]).status, 0);
    assert.equal(run(["workspace", "add", api, "--about", "a api"]).status, 0);
    assert.equal(run(["delivery", "new", "cupom"]).status, 0);
    const t = run(["delivery", "tick", "0001-cupom", "2", "--na", "local work"]);
    assert.equal(t.status, 0, t.stderr);
    assert.match(t.stdout, /ticked Release box 2 in 0001-cupom as not applicable — n\/a: local work/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("spec new --help and change delta --help show each EARS shape, in English and Portuguese", () => {
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  for (const out of [run(["spec", "--help"]).stdout, run(["change", "--help"]).stdout]) {
    const flat = out.replace(/\s+/g, " ");
    assert.match(flat, /"unwanted: The system shall not …"/);
    assert.match(flat, /"O sistema não deve …"/);
    assert.match(flat, /"Quando …, o sistema deve …"/);
  }
});
