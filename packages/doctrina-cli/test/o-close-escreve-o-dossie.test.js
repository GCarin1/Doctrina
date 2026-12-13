// @ts-check
// Change 0369 (plan item 5.2): almost everything a reviewer asks is already
// recorded when a change closes. The close gathers it beside the archived
// change — dossier.md for the pull request, dossier.json for an audit: the
// requirements changed, each proven criterion and its test, how each task
// was proven, the scope and its exceptions with their reasons, the
// approval, the stops lifted and why, and the cost or "not measured".
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { buildDossier, dossierMarkdown } from "../src/lib/dossier.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the close writes dossier.md and dossier.json beside the archived change", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "dossier-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["verify", "--init"]);
    run(["spec", "new", "billing"]);
    mkdirSync(path.join(dir, "test"));
    writeFileSync(path.join(dir, "test", "a.test.js"), 'import { test } from "node:test";\ntest("t", () => {});\n');
    run(["work", "--capability", "billing", "add totals", "--id", "0001-totals", "--quiet"]);
    run(["change", "delta", "0001-totals", "billing", "--requirement", "event: When an invoice is created, the system shall compute its total.", "--criterion", "[verified] the total sums the lines — verified by `test/a.test.js`"]);
    const ch = path.join(dir, ".doctrina", "changes", "0001-totals");
    writeFileSync(path.join(ch, "tasks.md"), '# Tasks\n\n- [ ] totals\n  Files: src/**\n  Verify: node -e "process.exit(0)"\n');
    const proposal = path.join(ch, "proposal.md");
    writeFileSync(proposal, readFileSync(proposal, "utf8").replace(/## Why\n\n[\s\S]*?\n\n## What\n\n[\s\S]*?\n\n## /, "## Why\n\nInvoices need a total.\n\n## What\n\n- A total per invoice.\n\n## "));
    run(["change", "tick", "0001-totals", "--all"]);
    const closed = run(["close", "0001-totals"]);
    assert.equal(closed.status, 0, closed.stdout + closed.stderr);
    assert.match(closed.stdout, /dossier \.doctrina\/changes\/archive\/\d{4}-\d{2}-\d{2}-0001-totals\/dossier\.md/);
    const archive = path.join(dir, ".doctrina", "changes", "archive");
    const folder = path.join(archive, readdirSync(archive).find((n) => n.endsWith("-0001-totals")) ?? "");
    const md = readFileSync(path.join(folder, "dossier.md"), "utf8");
    assert.match(md, /^# Dossier — 0001-totals/);
    assert.match(md, /\*\*Why\.\*\* Invoices need a total\./);
    assert.match(md, /billing: When an invoice is created, the system shall compute its total\./);
    assert.match(md, /billing: the total sums the lines — `test\/a\.test\.js`/);
    assert.match(md, /\| 1\. totals \| `node -e "process\.exit\(0\)"` \| 1 \|/);
    assert.match(md, /- src\/\*\*/);
    assert.match(md, /## Cost\n\n- not measured/);
    const data = JSON.parse(readFileSync(path.join(folder, "dossier.json"), "utf8"));
    assert.equal(data.criteria[0].proof, "test/a.test.js");
    assert.equal(validateOk(run), true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

function validateOk(/** @type {(a: string[]) => any} */ run) {
  return run(["validate"]).status === 0;
}

test("the dossier names the approval, the stops lifted, the scope exceptions and a manual declaration", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "dossier-unit-"));
  try {
    const ch = path.join(dir, "change");
    mkdirSync(ch, { recursive: true });
    writeFileSync(path.join(ch, "proposal.md"), "# Change 0002-login — Lock the account\n\n- **Lane:** product\n\n## Why\n\nBrute force.\n\n## What\n");
    writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [x] lock\n  Files: src/auth.js\n");
    writeFileSync(path.join(ch, "receipts.json"), JSON.stringify({
      tasks: { 1: { task: 1, text: "lock", kind: "run", command: "npm test", ok: true, runs: 4, verifyChanged: [{ at: "2026-01-01", from: "npm test -- lock", to: "npm test", failures: 2 }] }, 2: { task: 2, text: "look", kind: "manual", seen: "the lock page shows", ok: true } },
      scope: [{ path: "src/session.js", reason: "the lock clears the session", at: "2026-01-01" }],
      approval: { fingerprint: "x", at: "2026-01-02T10:00:00Z" },
      unblocks: [{ task: 1, reason: "split the parser", at: "2026-01-02", failures: 3 }],
    }));
    const md = dossierMarkdown(buildDossier(dir, ch, "0002-login"));
    assert.match(md, /\*\*Lock the account\*\* · lane product/);
    assert.match(md, /\| 1\. lock \| `npm test` \| 4 \|/);
    assert.match(md, /\| 2\. look \| declared by hand: the lock page shows \| — \|/);
    assert.match(md, /- src\/session\.js — added: the lock clears the session/);
    assert.match(md, /the plan was approved by a person at a terminal on 2026-01-02 \(Risk: high\)/);
    assert.match(md, /task 1 was stopped after 3 failures and unblocked: "split the parser"/);
    assert.match(md, /Task 1's Verify changed after 2 failures: `npm test -- lock` → `npm test`/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
