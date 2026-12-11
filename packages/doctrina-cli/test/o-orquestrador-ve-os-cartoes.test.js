// @ts-check
// Change 0276 (ADR 0041): from the workspace root the orchestrator saw each
// repository's state and a command to read its next card — never the card
// (dogfood rounds 2–4, both models) — and counts of each project's
// documents, never their names.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("delivery status --cards prints each open change's next card from the workspace root, and workspace list --docs names each project's documents", () => {
  const base = mkdtempSync(path.join(os.tmpdir(), "doctrina-0276-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(base, ".home") };
    const run = (/** @type {string} */ cwd, /** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
    for (const p of ["api", "web"]) {
      mkdirSync(path.join(base, p));
      spawnSync("git", ["init", "-q"], { cwd: path.join(base, p) });
      writeFileSync(path.join(base, p, "index.js"), "// code\n");
    }
    assert.equal(run(base, ["workspace", "init", "ws", "--name", "demo"]).status, 0);
    const ws = path.join(base, "ws");
    run(ws, ["workspace", "add", "../api", "--name", "api"]);
    run(ws, ["workspace", "add", "../web", "--name", "web", "--depends-on", "api"]);
    for (const p of ["api", "web"]) {
      run(path.join(base, p), ["spec", "new", p]);
      rmSync(path.join(base, p, ".doctrina", "intake.md"), { force: true });
    }
    assert.equal(run(ws, ["delivery", "new", "export invoices", "--projects", "api,web"]).status, 0);
    const api = path.join(base, "api");
    assert.equal(run(api, ["work", "export invoices", "--delivery", "0001-export-invoices", "--id", "0001-export", "--quiet"]).status, 0);
    run(api, ["change", "fill", "0001-export", "--what", "export", "--task", "write the export endpoint", "--task", "test it"]);

    const plain = run(ws, ["delivery", "status", "0001-export-invoices"]);
    assert.doesNotMatch(plain.stdout, /# Task card/, "without --cards the status stays short");
    const withCards = run(ws, ["delivery", "status", "0001-export-invoices", "--cards"]);
    assert.equal(withCards.status, 0, withCards.stdout + withCards.stderr);
    assert.match(withCards.stdout, /──── api · 0001-export — the executor's next card \(run it from .*api\)/);
    assert.match(withCards.stdout, /# Task card — 0001-export, task 1 of 2/);
    assert.match(withCards.stdout, /write the export endpoint/);
    assert.match(withCards.stdout, /doctrina change tick 0001-export 1/);
    assert.doesNotMatch(withCards.stdout, /web · /, "a repository with no change has no card");

    const docs = run(ws, ["workspace", "list", "--docs"]);
    assert.equal(docs.status, 0, docs.stdout + docs.stderr);
    assert.match(docs.stdout, /specs\n\s+api\s+0\.1\.0\s+planned/);
    assert.match(docs.stdout, /open changes\n\s+0001-export — export invoices/);
    assert.match(docs.stdout, /web[\s\S]*open changes none/);
    assert.doesNotMatch(run(ws, ["workspace", "list"]).stdout, /open changes/, "without --docs the list keeps its counts");
    assert.match(readdirSync(ws).join(","), /AGENTS\.md/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
