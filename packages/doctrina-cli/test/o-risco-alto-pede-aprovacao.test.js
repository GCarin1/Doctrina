// @ts-check
// Change 0366 (plan item 1.4): the same rite applied to a typo and to
// authentication. A spec declares `**Risk:** high`; a change whose deltas
// touch it needs a person's `change approve`, run in a terminal, before its
// tasks are ticked or it is closed. The approval fixes the plan's
// fingerprint — cards, scope, deltas — and falls when the plan changes. The
// guard hook denies the agent running approve or unblock itself, and asks
// before a write in the scope of an unapproved high-risk change.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { approvalState, planFingerprint } from "../src/lib/risk-approval.js";
import { hookDecision } from "../src/lib/secret-guard.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "risk-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["verify", "--init"]);
  run(["spec", "new", "auth"]);
  run(["spec", "new", "billing"]);
  run(["work", "--capability", "auth", "harden login", "--id", "0001-login", "--quiet"]);
  const ch = path.join(dir, ".doctrina", "changes", "0001-login");
  run(["change", "delta", "0001-login", "auth", "--requirement", "event: When a login fails five times, the system shall lock the account."]);
  writeFileSync(path.join(ch, "tasks.md"), '# Tasks\n\n- [ ] lock after five failures\n  Files: src/auth.js\n  Verify: node -e "process.exit(0)"\n');
  return { dir, run, ch };
}

test("Risk: high is declared through spec set, and only high or normal is accepted", () => {
  const p = project();
  try {
    assert.equal(p.run(["spec", "set", "auth", "--risk", "critical"]).status, 2);
    assert.equal(p.run(["spec", "set", "auth", "--risk", "high"]).status, 0);
    assert.match(readFileSync(path.join(p.dir, ".doctrina", "specs", "auth", "spec.md"), "utf8"), /^\*\*Risk:\*\* high$/m);
    assert.equal(p.run(["validate"]).status, 0);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("an unapproved high-risk change cannot be ticked or closed; the hook asks before its writes and denies the agent's own approve", () => {
  const p = project();
  try {
    // Normal risk: nothing changes.
    assert.equal(approvalState(p.dir, p.ch).needed, false);
    assert.match(p.run(["change", "approve", "0001-login"]).stdout, /nothing to approve/);

    p.run(["spec", "set", "auth", "--risk", "high"]);
    const tick = p.run(["change", "tick", "0001-login", "1"]);
    assert.equal(tick.status, 1);
    assert.match(tick.stderr, /nothing ticked — 0001-login touches a high-risk capability \(auth\) and its plan has not been approved/);
    assert.match(p.run(["change", "check", "0001-login"]).stdout, /✗ \[approval\]/);
    // Ticked by hand to slip past the tick: the close stops on the approval.
    const tasks = path.join(p.ch, "tasks.md");
    writeFileSync(tasks, readFileSync(tasks, "utf8").replace("- [ ]", "- [x]"));
    const close = p.run(["close", "0001-login"]);
    assert.equal(close.status, 1);
    assert.match(close.stderr, /close stopped before applying anything — 0001-login touches a high-risk capability/);

    const write = hookDecision(p.dir, { tool_name: "Write", tool_input: { file_path: "src/auth.js", content: "x" } });
    assert.equal(write.decision, "ask");
    assert.match(write.reason, /no approved plan/);
    assert.equal(hookDecision(p.dir, { tool_name: "Write", tool_input: { file_path: "src/other.js", content: "x" } }).decision, "allow", "outside the change's scope");
    for (const command of ["doctrina change approve 0001-login", "npx doctrina change unblock 0001-login --reason x"]) {
      assert.equal(hookDecision(p.dir, { tool_name: "Bash", tool_input: { command } }).decision, "deny", command);
    }

    const offTerminal = p.run(["change", "approve", "0001-login"]);
    assert.equal(offTerminal.status, 3);
    assert.match(offTerminal.stderr, /runs only in an interactive terminal — nothing was recorded/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("the fingerprint ignores ticks and moves with the plan", () => {
  const p = project();
  try {
    const tasks = path.join(p.ch, "tasks.md");
    const before = planFingerprint(p.ch);
    writeFileSync(tasks, readFileSync(tasks, "utf8").replace("- [ ]", "- [x]"));
    assert.equal(planFingerprint(p.ch), before, "ticking a box is not changing the plan");
    writeFileSync(tasks, readFileSync(tasks, "utf8") + "- [ ] also touch billing\n  Files: src/billing.js\n");
    assert.notEqual(planFingerprint(p.ch), before);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("in a terminal, a person's approval lets the tick run and falls when the plan changes (linux, through script)", { skip: process.platform !== "linux" || !existsSync("/usr/bin/script") }, () => {
  const p = project();
  try {
    p.run(["spec", "set", "auth", "--risk", "high"]);
    const approve = spawnSync("script", ["-qec", `${JSON.stringify(process.execPath)} ${JSON.stringify(cliEntry)} change approve 0001-login`, "/dev/null"], { cwd: p.dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
    assert.match(approve.stdout, /Plan of 0001-login — touches auth \(Risk: high\)/);
    assert.match(approve.stdout, /lock after five failures/);
    assert.match(approve.stdout, /approved the plan of 0001-login/);
    assert.equal(approvalState(p.dir, p.ch).approved, true);
    assert.equal(p.run(["change", "tick", "0001-login", "1"]).status, 0);
    // The plan grows: the approval falls.
    p.run(["change", "scope", "0001-login", "--add", "src/session.js", "--reason", "the lock clears the session"]);
    const s = approvalState(p.dir, p.ch);
    assert.equal(s.approved, false);
    assert.equal(s.stale, true);
    assert.match(p.run(["change", "check", "0001-login"]).stdout, /its plan changed since it was approved — the approval fell/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
