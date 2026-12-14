// @ts-check
// Change 0405 (the re-run after 0.29.1): an agent wrote a bare
// `Implementation: planned` in its new capability's delta and read the
// refusal's "declare planned — <why>" as already done. The refusal now says
// what the spec reads once the delta lands.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the coverage refusal names the Implementation the spec reads, and says a bare planned defers nothing", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0405-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env, input: "" });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "ok", run: "node -e \"\"" }] }));
    run(["work", "preco", "--id", "0001-preco", "--quiet"]);
    run(["change", "delta", "0001-preco", "preco-texto", "--requirement", "ubiquitous: The system shall read a price.",
      "--criterion", "[unverified] a price is read", "--op", "set-header Realizes: n/a — test", "--op", "replace-section Purpose: Reads a price."]);
    const bare = run(["change", "check", "0001-preco"]);
    assert.match(bare.stdout, /preco-texto reads "Implementation: planned" once the delta lands — a bare planned defers nothing: write "planned — <why>"/);

    run(["change", "delta", "0001-preco", "preco-texto", "--op", "set-header Implementation: partial — one test is in question"]);
    const partial = run(["change", "check", "0001-preco"]);
    assert.match(partial.stdout, /preco-texto reads "Implementation: partial — one test is in question" once the delta lands/);
    assert.doesNotMatch(partial.stdout, /a bare planned/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
