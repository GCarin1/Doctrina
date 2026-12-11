// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { globToRegExp, governanceBlockers, mayWrite, parseScope, parseTasks, readyTasks, scopeHash, taskGraphErrors } from "../src/lib/governance.js";

// EXECUTION IS GOVERNED, NOT TRUSTED (change 0200).
//
// A change states the files it may write and the commands it may run; a
// human approves that scope by fingerprint; each task carries its own gate,
// and a gate that keeps failing stops the change for a human instead of
// being retried forever.

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");

function runCli(args, cwd) {
  return spawnSync(process.execPath, [cliEntry, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" },
  });
}
const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8" });

const ID = "0001-export";

function project({ withGit = false } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-gov-"));
  assert.equal(runCli(["init", "--non-interactive", "--project-name", "Acme"], dir).status, 0);
  assert.equal(runCli(["change", "new", ID, "Export"], dir).status, 0);
  if (withGit) {
    git(dir, "init", "-q");
    git(dir, "-c", "user.email=t@t", "-c", "user.name=t", "add", "-A");
    git(dir, "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "-m", "base");
  }
  return dir;
}

const changeDir = (dir) => path.join(dir, ".doctrina", "changes", ID);
const proposalPath = (dir) => path.join(changeDir(dir), "proposal.md");

function govern(dir, { mode = "bounded", scope = ["- write: src/export/**", "- commands: npm test", "- expires: 2999-01-01"] } = {}) {
  let p = readFileSync(proposalPath(dir), "utf8");
  p = p.replace(/(- \*\*Status:\*\*[^\n]*\n)/, `$1- **Mode:** ${mode}\n`);
  p = p.replace(/## Verification/, `## Scope\n\n${scope.join("\n")}\n\n## Verification`);
  writeFileSync(proposalPath(dir), p);
}

function tasks(dir, lines) {
  writeFileSync(path.join(changeDir(dir), "tasks.md"), `# Tasks — Change ${ID}\n\n${lines.join("\n")}\n`);
}

test("task attributes parse, and the graph orders and checks itself", () => {
  const t = parseTasks([
    "- [x] T1 Write the parser {kind: code; covers: core-C1}",
    "- [ ] T2 Test the parser {depends: T1; gate: npm test; kind: tests; tier: t2}",
    "- [ ] T3 Document it {depends: T2; kind: docs}",
  ].join("\n"));
  assert.equal(t[1].id, "T2");
  assert.equal(t[1].text, "T2 Test the parser");
  assert.deepEqual(t[1].attrs, { depends: ["T1"], covers: [], gate: "npm test", kind: "tests", tier: "t2" });
  assert.deepEqual(readyTasks(t).map((x) => x.id), ["T2"]);

  const bad = parseTasks([
    "- [ ] T1 a {depends: T2}",
    "- [ ] T2 b {depends: T1; kind: vibes; colour: red}",
    "- [ ] T3 c {depends: T9; covers: nope}",
  ].join("\n"));
  const errs = taskGraphErrors(os.tmpdir(), bad).join("\n");
  assert.match(errs, /cycle: T1 → T2 → T1/);
  assert.match(errs, /T9, which no task declares/);
  assert.match(errs, /kind "vibes"/);
  assert.match(errs, /colour/);
  assert.match(errs, /not a <capability>-C<n> reference/);
});

test("validate names a task graph that cannot be ordered", () => {
  const dir = project();
  try {
    tasks(dir, ["- [ ] T1 a {depends: T2}", "- [ ] T2 b {depends: T1}"]);
    const r = runCli(["validate"], dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /cycle/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("scope globs, the always-writable tree, and the fingerprint", () => {
  assert.ok(globToRegExp("src/**/*.js").test("src/a/b/c.js"));
  assert.ok(globToRegExp("src/**/*.js").test("src/c.js"));
  assert.ok(!globToRegExp("src/*.js").test("src/a/c.js"));
  assert.ok(globToRegExp("docs/").test("docs/en/x.md"));
  const scope = parseScope("## Scope\n\n- write: `src/**`, test/**\n- exclude: src/secret/**\n- expires: 2999-01-01\n");
  assert.deepEqual(scope.write, ["src/**", "test/**"]);
  assert.ok(mayWrite("bounded", scope, "src/a.js"));
  assert.ok(!mayWrite("bounded", scope, "src/secret/k.js"));
  assert.ok(!mayWrite("bounded", scope, "README.md"));
  assert.ok(mayWrite("bounded", scope, ".doctrina/changes/x/tasks.md"));
  assert.ok(!mayWrite("plan", scope, "src/a.js"));
  const widened = { ...scope, write: [...scope.write, "**"] };
  assert.notEqual(scopeHash("bounded", scope), scopeHash("bounded", widened));
  assert.match(parseScope("## Scope\n\n- writes: x\n- expires: soon\n").errors.join("\n"), /writes.*expires/s);
});

test("a bounded scope closes only once a human approved it, and only as approved", () => {
  const dir = project();
  try {
    govern(dir);
    assert.match(governanceBlockers(dir, changeDir(dir)).join("\n"), /never approved/);

    const agent = runCli(["change", "approve", ID], dir);
    assert.equal(agent.status, 3, "off a terminal with no --confirm, approval is refused");
    assert.match(agent.stderr, /human act/);
    assert.equal(runCli(["change", "approve", ID, "--confirm", "0002-other"], dir).status, 2);
    assert.doesNotMatch(readFileSync(proposalPath(dir), "utf8"), /Scope approved/);

    const ok = runCli(["change", "approve", ID, "--confirm", ID], dir);
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(readFileSync(proposalPath(dir), "utf8"), /- \*\*Scope approved:\*\* [0-9a-f]{12} on \d{4}-\d{2}-\d{2}/);
    assert.deepEqual(governanceBlockers(dir, changeDir(dir)), []);

    // Widening the scope after approval un-approves it.
    writeFileSync(proposalPath(dir), readFileSync(proposalPath(dir), "utf8").replace("src/export/**", "src/**"));
    assert.match(governanceBlockers(dir, changeDir(dir)).join("\n"), /changed after it was approved/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an expired scope and an undeclared one both block a bounded change", () => {
  const dir = project();
  try {
    govern(dir, { scope: ["- write: src/**", "- expires: 2000-01-01"] });
    assert.match(governanceBlockers(dir, changeDir(dir)).join("\n"), /expired on 2000-01-01/);
    assert.equal(runCli(["change", "approve", "0001-export", "--confirm", ID], dir).status, 0);
    const r = runCli(["change", "check", ID], dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /governance/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a write outside the scope, or any write in plan mode, blocks the close", () => {
  const dir = project({ withGit: true });
  try {
    govern(dir, { mode: "bounded", scope: ["- write: src/export/**"] });
    assert.equal(runCli(["change", "approve", ID, "--confirm", ID], dir).status, 0);
    writeFileSync(path.join(dir, "README.md"), "changed\n");
    assert.match(governanceBlockers(dir, changeDir(dir)).join("\n"), /outside the declared scope: README\.md/);

    let p = readFileSync(proposalPath(dir), "utf8").replace("- **Mode:** bounded", "- **Mode:** plan");
    writeFileSync(proposalPath(dir), p);
    assert.match(governanceBlockers(dir, changeDir(dir)).join("\n"), /plan-mode change wrote outside \.doctrina\/: README\.md/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a change with no mode and no scope is not governed", () => {
  const dir = project();
  try {
    assert.deepEqual(governanceBlockers(dir, changeDir(dir)), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("tick runs a task's gate first; repeated failure escalates, then stops for a human", () => {
  const dir = project();
  try {
    writeFileSync(path.join(dir, "flag.txt"), "red");
    const gate = `"${process.execPath}" -e "process.exit(require('fs').readFileSync('flag.txt','utf8')==='green'?0:1)"`;
    tasks(dir, [`- [ ] T1 Make it green {gate: ${gate}; kind: code; tier: t1}`, "- [ ] T2 Ship it {depends: T1; kind: docs}"]);

    const next = runCli(["change", "next", ID], dir);
    assert.equal(next.status, 0, next.stdout + next.stderr);
    assert.match(next.stdout, /Next in 0001-export: 1\. T1 Make it green/);
    assert.match(next.stdout, /tier\s+t1/);
    assert.match(next.stdout, /context --task 0001-export#T1/);

    const first = runCli(["change", "tick", ID, "1"], dir);
    assert.equal(first.status, 1);
    assert.match(first.stderr, /failure 1/);
    assert.match(readFileSync(path.join(changeDir(dir), "tasks.md"), "utf8"), /- \[ \] T1/);
    assert.match(runCli(["change", "tick", ID, "1"], dir).stderr, /escalate:/);
    assert.match(runCli(["change", "next", ID], dir).stdout + "", /stopped|escalate/);
    const third = runCli(["change", "tick", ID, "1"], dir);
    assert.match(third.stderr, /waits for a human/);
    const state = JSON.parse(readFileSync(path.join(changeDir(dir), "state.json"), "utf8"));
    assert.equal(state.human_gate.task, "T1");

    // Stopped: even a passing gate does not tick, and close refuses.
    writeFileSync(path.join(dir, "flag.txt"), "green");
    assert.match(runCli(["change", "tick", ID, "1"], dir).stderr, /stopped for a human/);
    assert.equal(runCli(["change", "next", ID], dir).status, 1);
    assert.match(governanceBlockers(dir, changeDir(dir)).join("\n"), /stopped for a human/);

    // Lifting it is a human act with a reason.
    assert.equal(runCli(["change", "unblock", ID], dir).status, 2);
    assert.equal(runCli(["change", "unblock", ID, "--reason", "fixed the flag"], dir).status, 3);
    const lift = runCli(["change", "unblock", ID, "--reason", "fixed the flag", "--confirm", ID], dir);
    assert.equal(lift.status, 0, lift.stdout + lift.stderr);

    const tick = runCli(["change", "tick", ID, "1"], dir);
    assert.equal(tick.status, 0, tick.stdout + tick.stderr);
    assert.match(readFileSync(path.join(changeDir(dir), "tasks.md"), "utf8"), /- \[x\] T1/);
    assert.match(runCli(["change", "next", ID], dir).stdout, /T2 Ship it/);
    const history = JSON.parse(readFileSync(path.join(changeDir(dir), "state.json"), "utf8")).history.map((h) => h.event);
    assert.deepEqual(history, ["gate-failed", "gate-failed", "gate-failed", "unblocked", "gate-passed"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("context --task assembles labelled capsules with a stable fingerprint", () => {
  const dir = project();
  try {
    assert.equal(runCli(["spec", "new", "billing"], dir).status, 0);
    const spec = path.join(dir, ".doctrina", "specs", "billing", "spec.md");
    let s = readFileSync(spec, "utf8");
    s = s.replace(/## Acceptance criteria[\s\S]*?(\n## |$)/, "## Acceptance criteria\n\n1. [unverified] An invoice totals its lines — verified by `test/x.test.js`.\n$1");
    s = s.replace(/### Unwanted-behavior[^\n]*\n/, "$&\n- The system shall not round a total before summing.\n");
    writeFileSync(spec, s);
    writeFileSync(path.join(dir, "example.js"), "export const total = (xs) => xs.reduce((a, b) => a + b, 0);\n");
    tasks(dir, ["- [ ] T1 Sum invoice lines like `example.js` {covers: billing-C1; kind: code}"]);

    const r = runCli(["context", "--task", `${ID}#T1`], dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /\[normative\] task T1/);
    assert.match(r.stdout, /\[normative\] billing-C1\n.*invoice totals its lines/);
    assert.match(r.stdout, /\[anti-pattern\] billing must-not\n.*shall not round/);
    assert.match(r.stdout, /\[illustrative\] example\.js\nexport const total/);
    const fp = r.stdout.match(/fingerprint ([0-9a-f]{12})/)?.[1];
    assert.ok(fp);
    assert.equal(runCli(["context", "--task", `${ID}#1`], dir).stdout.match(/fingerprint ([0-9a-f]{12})/)?.[1], fp);

    assert.equal(runCli(["context", "--task", `${ID}#T9`], dir).status, 2);
    assert.equal(runCli(["context", "--task", "nonsense"], dir).status, 2);
    assert.equal(runCli(["context", "--task"], dir).status, 2);
    assert.ok(!existsSync(path.join(changeDir(dir), "state.json")), "the pack is a read: it writes nothing");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
