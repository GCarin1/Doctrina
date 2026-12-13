// @ts-check
// Change 0276 (ADR 0041): from the workspace root the orchestrator saw each
// repository's state and a command to read its next card — never the card
// (dogfood rounds 2–4, both models) — and counts of each project's
// documents, never their names. Change 0329: `work --delivery` prints its
// steps in short.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from "node:fs";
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
    // Change 0331: the card says who marks the criterion it proves.
    assert.match(withCards.stdout, /and the test that proves this task/);
    assert.match(withCards.stdout, /marked \[verified\] by the planner, citing the test you report: `doctrina change delta 0001-export <capability> --cite-criterion "<n>: <test>"`/);
    assert.doesNotMatch(withCards.stdout, /web · /, "a repository with no change has no card");

    const docs = run(ws, ["workspace", "list", "--docs"]);
    assert.equal(docs.status, 0, docs.stdout + docs.stderr);
    assert.match(docs.stdout, /specs\n\s+api\s+0\.1\.0\s+planned/);
    assert.match(docs.stdout, /open changes\n\s+0001-export — export invoices/);
    assert.match(docs.stdout, /web[\s\S]*open changes none/);
    // Change 0392: the archive and the deliveries, by name and folder.
    assert.match(docs.stdout, /archived changes none/);
    mkdirSync(path.join(base, "api", ".doctrina", "changes", "archive", "2026-01-01-0009-old-work"), { recursive: true });
    assert.match(run(ws, ["workspace", "list", "--docs"]).stdout, /archived changes\n\s+0009-old-work — \.doctrina\/changes\/archive\/2026-01-01-0009-old-work\//);
    assert.match(docs.stdout, /Deliveries\n\s+0001-export-invoices\s+open\s+export invoices — deliveries\/0001-export-invoices\//);
    assert.doesNotMatch(run(ws, ["workspace", "list"]).stdout, /open changes/, "without --docs the list keeps its counts");
    assert.match(readdirSync(ws).join(","), /AGENTS\.md/);
    // Change 0338: the cycle names --cards, and --story writes the story.
    assert.match(readFileSync(path.join(ws, "AGENTS.md"), "utf8"), /`doctrina delivery status <id> --cards` shows, from\n {3}here, every repository's state and its executor's next card/);
    const second = run(ws, ["delivery", "new", "frete grátis", "--projects", "api", "--story", "O frete é grátis acima de R$ 200."]);
    assert.equal(second.status, 0, second.stdout + second.stderr);
    assert.match(second.stdout, /\(## Story written\)/);
    const dfile = readdirSync(path.join(ws, "deliveries")).find((d) => d.startsWith("0002-")) ?? "";
    assert.match(readFileSync(path.join(ws, "deliveries", dfile, "delivery.md"), "utf8"), /## Story\n\n(?:<!--[\s\S]*?-->\n\n)?O frete é grátis acima de R\$ 200\.\n/);
    assert.doesNotMatch(run(ws, ["delivery", "check", "0002"]).stdout, /## Story is empty/);

    // Change 0329: opened for a delivery, the change prints its steps in
    // short — the delivery playbook already gave the orchestration.
    const web = path.join(base, "web");
    const opened = run(web, ["work", "export invoices", "--delivery", "0001-export-invoices", "--id", "0001-web"]);
    assert.equal(opened.status, 0, opened.stdout + opened.stderr);
    assert.ok(opened.stdout.split("\n").length < 20, `short: ${opened.stdout.split("\n").length} lines`);
    assert.match(opened.stdout, /In short: .*doctrina change delta 0001-web web/);
    assert.match(opened.stdout, /The full playbook: doctrina work --resume 0001-web/);
    assert.match(opened.stdout, /Tell the human: opened change 0001-web/);
    assert.doesNotMatch(opened.stdout, /Execute in order/);
    assert.match(run(web, ["work", "--resume", "0001-web"]).stdout, /Execute in order/, "--resume still prints the whole playbook");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
