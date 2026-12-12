// @ts-check
// Change 0364 (ADR 0044, plan item 2.3): there was no measure of cost.
// `metrics --cost` reads two local sources — the agent's result events the
// console receives (kept only when the project sets "cost": "record") and
// a session log the person names — and reports tokens per change, per task
// accepted at its first run, and per PROVEN criterion, by lane. Only
// numbers, the model and the change id are kept; no data reads "not
// measured", never zero.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { parseClaudeSession, usageOfEvent } from "../src/lib/cost-ledger.js";
import { AGENTS } from "../src/lib/agent-bridge.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

const session = [
  { type: "user", message: { content: "add a discount" } },
  { type: "assistant", message: { model: "m1", usage: { input_tokens: 5, output_tokens: 5 }, content: [{ type: "text", text: "reading" }] } },
  { type: "assistant", message: { model: "m1", usage: { input_tokens: 100, output_tokens: 50 }, content: [{ type: "tool_use", name: "Bash", input: { command: 'doctrina work --chore "tidy" --id 0001-tidy --quiet' } }] } },
  { type: "assistant", message: { model: "m1", usage: { input_tokens: 1000, output_tokens: 500, cache_read_input_tokens: 2000 }, content: [{ type: "text", text: "the secret request text" }] } },
].map((l) => JSON.stringify(l)).join("\n");

test("a session log is split by the change the latest doctrina command named; numbers only", () => {
  const p = parseClaudeSession(session);
  assert.equal(p.measured, 3);
  const tidy = p.entries.find((e) => e.change === "0001-tidy");
  assert.deepEqual(tidy && { input: tidy.input, output: tidy.output, cacheRead: tidy.cacheRead }, { input: 1100, output: 550, cacheRead: 2000 });
  assert.equal(p.entries.find((e) => e.change === null)?.input, 5, "before any change, charged to none");
  assert.doesNotMatch(JSON.stringify(p.entries), /secret request|discount/, "never the text");
  assert.deepEqual(usageOfEvent({ usage: { input_tokens: 3, output_tokens: 4 }, total_cost_usd: 0.01 }), { model: null, input: 3, output: 4, cacheRead: 0, cacheWrite: 0, costUsd: 0.01 });
});

test("metrics --cost reads not measured, then tokens per proven criterion and first-try tasks from a recorded session", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "cost-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "billing"]);
    run(["work", "--chore", "tidy things", "--id", "0001-tidy", "--quiet"]);
    run(["change", "delta", "0001-tidy", "billing", "--criterion", "[verified] a total is right — verified by `test/a.test.js`"]);
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-tidy", "tasks.md"), '# Tasks\n\n- [ ] one\n  Verify: node -e "process.exit(0)"\n- [ ] two\n  Verify: node -e "process.exit(0)"\n');
    run(["change", "tick", "0001-tidy", "1"]);
    // Task 2 fails once and passes at its second run of the same command.
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-tidy", "tasks.md"), '# Tasks\n\n- [x] one\n  Verify: node -e "process.exit(0)"\n- [ ] two\n  Verify: node -e "process.exit(require(\'fs\').existsSync(\'ok\') ? 0 : 1)"\n');
    run(["change", "tick", "0001-tidy", "2"]);
    writeFileSync(path.join(dir, "ok"), "");
    run(["change", "tick", "0001-tidy", "2"]);

    assert.match(run(["metrics", "--cost"]).stdout, /not measured — no change has cost data \(set "cost": "record"/);
    const log = path.join(dir, "session.jsonl");
    writeFileSync(log, session);
    const shown = run(["metrics", "--cost", "--session", log]);
    assert.match(shown.stdout, /0001-tidy\s+3650 tok\s+3650 per criterion \(1\)\s+first try 1\/2/);
    assert.match(shown.stdout, /chore\s+1 change, 3650 tok, 3650 tok per proven criterion/);
    assert.match(shown.stdout, /10 tok charged to no change/);
    assert.match(run(["metrics", "--cost"]).stdout, /not measured/, "reading a session does not record it");

    assert.match(run(["metrics", "--cost", "--session", log, "--record"]).stdout, /recorded 3 turns/);
    run(["metrics", "--cost", "--session", log, "--record"]);
    const ledger = readFileSync(path.join(dir, ".git", "doctrina-cost.jsonl"), "utf8");
    assert.doesNotMatch(ledger, /secret request|session\.jsonl|\/tmp/, "numbers, model and change id only");
    assert.match(run(["metrics", "--cost"]).stdout, /0001-tidy\s+3650 tok/, "the same session recorded twice counts once");
    assert.match(run(["metrics", "--cost", "--session", path.join(dir, "nope.jsonl")]).stderr, /no session log/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the console's result events carry usage for the ledger", () => {
  const claude = /** @type {any} */ (AGENTS.find((a) => a.id === "claude")).parse(JSON.stringify({ type: "result", subtype: "success", usage: { input_tokens: 7, output_tokens: 8 }, total_cost_usd: 0.02, modelUsage: { "m-2": {} } }));
  assert.deepEqual(claude.find((/** @type {any} */ e) => e.type === "result")?.usage, { model: "m-2", input: 7, output: 8, cacheRead: 0, cacheWrite: 0, costUsd: 0.02 });
});
