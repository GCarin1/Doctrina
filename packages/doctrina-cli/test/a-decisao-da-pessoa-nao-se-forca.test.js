// @ts-check
// Change 0394 (ADR 0046): one flag took a person's decision. `close --force`
// archived an unapproved Risk: high change with its tasks open, the dossier
// said "no approval was required", and `change archive` by hand never asked
// for the approval. The approval, the mandatory review, a confirmed finding
// and a stopped task now refuse on every path; only a person, in a terminal
// and with a reason, records an exception.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { exceptionGiven, pendingDecisions, recordException } from "../src/lib/person-decisions.js";
import { recordApproval } from "../src/lib/risk-approval.js";
import { buildDossier, dossierMarkdown } from "../src/lib/dossier.js";
import { checkTransition } from "../src/lib/gates.js";
import { hookDecision } from "../src/lib/secret-guard.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const ID = "0001-login";

function project({ risk = "high" } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "noforce-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["spec", "new", "auth"]);
  run(["spec", "set", "auth", "--risk", risk]);
  run(["work", "--capability", "auth", "harden login", "--id", ID, "--quiet"]);
  const ch = path.join(dir, ".doctrina", "changes", ID);
  run(["change", "delta", ID, "auth", "--requirement", "event: When a login fails five times, the system shall lock the account."]);
  run(["change", "fill", ID, "--what", "Lock the account after five failed logins."]);
  writeFileSync(path.join(ch, "tasks.md"), '# Tasks\n\n- [x] lock after five failures\n  Files: src/auth.js\n  Verify: node -e "process.exit(0)"\n');
  const proposal = path.join(ch, "proposal.md");
  writeFileSync(proposal, readFileSync(proposal, "utf8").replace(/- \[ \]/g, "- [x]"));
  const ledger = () => { const f = path.join(dir, ".doctrina", "changes", "archive", "LEDGER.md"); return existsSync(f) ? readFileSync(f, "utf8") : ""; };
  const archived = () => readdirSync(path.join(dir, ".doctrina", "changes", "archive")).find((n) => n.endsWith(ID));
  const spec = () => readFileSync(path.join(dir, ".doctrina", "specs", "auth", "spec.md"), "utf8");
  return { dir, run, ch, ledger, archived, spec };
}

const noFindings = "# Findings\n\n- **Reviewer:** another model\n\n## Findings\n\n- none\n";
const clean = (/** @type {() => void} */ fn, /** @type {string} */ dir) => { try { fn(); } finally { rmSync(dir, { recursive: true, force: true }); } };

test("an unapproved high-risk change is refused by close, apply and archive, with and without --force", () => {
  const p = project();
  clean(() => {
    const before = p.spec();
    for (const argv of [["close", ID], ["close", ID, "--force"], ["close", ID, "--force", "--reason", "in a hurry"], ["change", "apply", ID], ["change", "apply", ID, "--force"], ["change", "archive", ID], ["change", "archive", ID, "--force"]]) {
      const r = p.run(argv);
      assert.equal(r.status, 1, argv.join(" "));
      assert.match(r.stderr, /its plan has not been approved/, argv.join(" "));
      assert.equal(p.archived(), undefined, argv.join(" "));
      assert.equal(p.spec(), before, "nothing was applied");
    }
    const forced = p.run(["close", ID, "--force", "--reason", "in a hurry"]);
    assert.match(forced.stderr, /no adversarial review/, "every pending decision is named");
    assert.match(forced.stderr, /only in an interactive terminal/);
    assert.doesNotMatch(p.run(["change", "archive", ID]).stderr, /or pass --force/, "no hint toward a flag that does not work");
  }, p.dir);
});

test("a confirmed finding, findings never run and a stopped task are not waived by --force", () => {
  const p = project({ risk: "normal" });
  clean(() => {
    writeFileSync(path.join(p.ch, "findings.md"), noFindings.replace("- none", '- edge-case: an empty password locks — Repro: `node -e "process.exit(1)"`'));
    assert.match(p.run(["change", "archive", ID, "--force"]).stderr, /reproduction was not run/);
    const close = p.run(["close", ID, "--force"]);
    assert.equal(close.status, 1);
    assert.match(close.stderr, /the review's reproduction fails/);
    assert.match(close.stderr, /--force does not waive a confirmed finding/);
    assert.match(p.run(["change", "archive", ID, "--force"]).stderr, /1 of the review's findings is confirmed/);
    writeFileSync(path.join(p.ch, "findings.md"), noFindings);

    writeFileSync(path.join(p.ch, "receipts.json"), JSON.stringify({ tasks: { 1: { task: 1, text: "lock", kind: "run", command: "x", ok: false, failures: 3, at: "2026-01-01" } } }));
    for (const argv of [["close", ID, "--force"], ["change", "archive", ID, "--force"]]) {
      const r = p.run(argv);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /task 1 failed its Verify 3 times in a row — a person decides/);
    }
    assert.equal(p.archived(), undefined);
  }, p.dir);
});

test("an exception needs --force, a reason and a terminal; it holds for the plan it was given on and the dossier names it", () => {
  assert.deepEqual(exceptionGiven({ force: true, reason: "demo day", interactive: true }), { ok: true });
  for (const given of [{ force: false, reason: "x", interactive: true }, { force: true, reason: " ", interactive: true }, { force: true, reason: "x", interactive: false }]) {
    assert.equal(exceptionGiven(given).ok, false);
  }
  const p = project();
  clean(() => {
    assert.deepEqual(pendingDecisions(p.dir, p.ch).map((d) => d.point), ["approval", "review"]);
    recordException(p.ch, ["approval", "review"], "demo day");
    assert.deepEqual(pendingDecisions(p.dir, p.ch), []);
    assert.equal(checkTransition(p.dir, p.ch, "archive").blockers.some((b) => b.gate === "decision"), false);
    const md = dossierMarkdown(buildDossier(p.dir, p.ch, ID));
    assert.match(md, /\*\*no valid approval\*\*: it touches auth \(Risk: high\)/);
    assert.match(md, /a person's exception on \d{4}-\d{2}-\d{2} \(approval, review\): "demo day"/);
    assert.doesNotMatch(md, /no approval was required/);
    // The plan moves: the exception falls, as the approval does.
    writeFileSync(path.join(p.ch, "tasks.md"), readFileSync(path.join(p.ch, "tasks.md"), "utf8") + "- [x] and the session\n");
    assert.deepEqual(pendingDecisions(p.dir, p.ch).map((d) => d.point), ["approval", "review"]);
  }, p.dir);
});

test("an approved and reviewed change closes, its dossier names the approval, and what --force went past is in the ledger", () => {
  const p = project();
  clean(() => {
    writeFileSync(path.join(p.ch, "tasks.md"), '# Tasks\n\n- [x] lock after five failures\n  Files: src/auth.js\n  Verify: node -e "process.exit(4)"\n');
    writeFileSync(path.join(p.ch, "findings.md"), noFindings);
    recordApproval(p.ch);
    assert.equal(p.run(["close", ID]).status, 1, "the task's Verify fails");
    const r = p.run(["close", ID, "--force"]);
    assert.ok(p.archived(), r.stdout + r.stderr);
    assert.match(p.ledger(), /0001-login — forced close past 1 blocker \(receipt: task 1's Verify fails/);
    const md = readFileSync(path.join(p.dir, ".doctrina", "changes", "archive", String(p.archived()), "dossier.md"), "utf8");
    assert.match(md, /the plan was approved by a person at a terminal on \d{4}-\d{2}-\d{2} \(Risk: high\) — auth/);
    assert.match(md, /## What the close went past\n\n- receipt: task 1's Verify fails/);
  }, p.dir);
});

test("a delta that declares its capability high-risk needs the approval before it is applied", () => {
  const p = project({ risk: "normal" });
  clean(() => {
    assert.deepEqual(pendingDecisions(p.dir, p.ch), []);
    assert.equal(p.run(["change", "delta", ID, "auth", "--op", "set-header Risk: high"]).status, 0);
    assert.deepEqual(pendingDecisions(p.dir, p.ch).map((d) => d.point), ["approval", "review"]);
  }, p.dir);
});

test("the hook denies an agent's --force --reason and asks before it writes receipts.json", () => {
  const p = project();
  clean(() => {
    const bash = (/** @type {string} */ command) => hookDecision(p.dir, { tool_name: "Bash", tool_input: { command } }).decision;
    assert.equal(bash(`doctrina close ${ID} --force --reason "ok"`), "deny");
    assert.equal(bash(`npx doctrina change archive ${ID} --reason ok --force`), "deny");
    assert.equal(bash(`doctrina change scope ${ID} --add src/x.js --reason "why"`), "allow");
    assert.equal(hookDecision(p.dir, { tool_name: "Write", tool_input: { file_path: `.doctrina/changes/${ID}/receipts.json`, content: "{}" } }).decision, "ask");
  }, p.dir);
});

test("in a terminal, --force --reason closes and records the exception (linux, through script)", { skip: process.platform !== "linux" || !existsSync("/usr/bin/script") }, () => {
  const p = project();
  clean(() => {
    const r = spawnSync("script", ["-qec", `${JSON.stringify(process.execPath)} ${JSON.stringify(cliEntry)} close ${ID} --force --reason "demo day"`, "/dev/null"], { cwd: p.dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
    assert.ok(p.archived(), r.stdout);
    assert.match(p.ledger(), /forced close past 2 blockers \(approval: .* a person's exception: "demo day"/);
  }, p.dir);
});
