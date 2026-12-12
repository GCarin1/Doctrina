// @ts-check
// Change 0358: a change's scope is the union of its cards' `Files:` lines.
// A `## Scope` section written in a proposal was ignored without an error;
// the cards' Files: lines were information for whoever read them. Now a
// write outside them is said by the hook at the moment it happens, listed by
// `change scope`, `change check` and `review --change`, and named by the
// close — which refuses with config "scope": "block" until the file is in a
// card or added with `change scope --add` and its reason.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { changeScope, entryRegExp, inScope } from "../src/lib/task-scope.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project(/** @type {string[]} */ cards) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "scope-"));
  const run = (/** @type {string[]} */ args, input = "") => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input, env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p", "--agent", "claude"]);
  run(["verify", "--init"]);
  spawnSync("git", ["add", "-A"], { cwd: dir });
  spawnSync("git", ["-c", "user.email=t@e.x", "-c", "user.name=t", "commit", "-qm", "init"], { cwd: dir });
  run(["work", "--chore", "tidy things", "--id", "0001-tidy", "--quiet"]);
  const ch = path.join(dir, ".doctrina", "changes", "0001-tidy");
  const proposal = path.join(ch, "proposal.md");
  writeFileSync(proposal, readFileSync(proposal, "utf8").replace(/## What\n\n[\s\S]*?\n## /, "## What\n\n- Tidy the API.\n\n## "));
  writeFileSync(path.join(ch, "tasks.md"), ["# Tasks", "", ...cards, ""].join("\n"));
  const write = (/** @type {string} */ rel) => { mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); writeFileSync(path.join(dir, rel), "x\n"); };
  return { dir, run, ch, write };
}

test("a Files: entry is a file, a directory and all under it, or a glob; Doctrina's own files are always inside", () => {
  assert.ok(entryRegExp("src/api").test("src/api/x.js"));
  assert.ok(entryRegExp("src/api/**").test("src/api/v1/x.js"));
  assert.ok(entryRegExp("`README.md`").test("README.md"));
  assert.ok(!entryRegExp("src/api").test("src/apis/x.js"));
  assert.ok(!entryRegExp("src/*.js").test("src/a/b.js"));
  const scope = { declared: true, entries: ["src/api/**"], added: [{ path: "docs/x.md", reason: "r", at: "" }] };
  assert.ok(inScope(scope, "docs/x.md"));
  assert.ok(inScope(scope, ".doctrina/changes/0001/tasks.md"));
  assert.ok(!inScope(scope, "src/ui/y.js"));
});

test("writes outside the cards are said by the hook, change scope, check, review and the close; --add widens it with a reason", () => {
  const p = project(["- [ ] api", "  Files: src/api/**", `  Verify: node -e "process.exit(0)"`]);
  try {
    p.write("src/api/x.js");
    p.write("src/ui/y.js");
    const hook = JSON.parse(p.run(["guard", "hook"], JSON.stringify({ tool_name: "Write", tool_input: { file_path: "src/ui/z.js", content: "x" } })).stdout);
    assert.match(hook.systemMessage, /src\/ui\/z\.js is outside the Files: of the open change 0001-tidy/);
    assert.equal(hook.hookSpecificOutput.permissionDecision, undefined, "the call is not approved on the agent's behalf");
    assert.equal(p.run(["guard", "hook"], JSON.stringify({ tool_name: "Write", tool_input: { file_path: "src/api/w.js", content: "x" } })).stdout.trim(), "", "a write inside says nothing");

    assert.match(p.run(["change", "scope", "0001-tidy"]).stdout, /outside src\/ui\/y\.js/);
    assert.match(p.run(["change", "check", "0001-tidy"]).stdout, /! 1 changed file outside the cards' Files: src\/ui\/y\.js/);
    assert.match(p.run(["review", "--change", "0001-tidy"]).stdout, /outside the cards' Files: src\/ui\/y\.js/);

    // Warn (the default): the close says it and goes on.
    p.run(["change", "tick", "0001-tidy", "--all"]);
    const tasks = path.join(p.ch, "tasks.md");
    const before = readFileSync(tasks, "utf8");

    // Block: the close refuses until the file is added with a reason.
    const cfgPath = path.join(p.dir, ".doctrina", "config.json");
    writeFileSync(cfgPath, JSON.stringify({ ...JSON.parse(readFileSync(cfgPath, "utf8")), scope: "block" }, null, 2));
    const refused = p.run(["close", "0001-tidy"]);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /close stopped before applying anything — 1 changed file outside the cards' Files: src\/ui\/y\.js/);
    assert.equal(readFileSync(tasks, "utf8"), before);

    assert.equal(p.run(["change", "scope", "0001-tidy", "--add", "src/ui/y.js"]).status, 2, "a reason is required");
    assert.equal(p.run(["change", "scope", "0001-tidy", "--add", "src/ui/y.js", "--reason", "the button calls the new endpoint"]).status, 0);
    assert.equal(JSON.parse(readFileSync(path.join(p.ch, "receipts.json"), "utf8")).scope[0].reason, "the button calls the new endpoint");
    const closed = p.run(["close", "0001-tidy"]);
    assert.equal(closed.status, 0, closed.stdout + closed.stderr);
    assert.doesNotMatch(closed.stdout, /outside the cards/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("a change whose cards carry no Files: line has no declared scope — said, never read as approved", () => {
  const p = project(["- [ ] something", `  Verify: node -e "process.exit(0)"`]);
  try {
    assert.equal(changeScope(p.ch).declared, false);
    p.write("src/anything.js");
    assert.match(p.run(["change", "scope", "0001-tidy"]).stdout, /no declared scope — no card carries a Files: line/);
    assert.match(p.run(["change", "check", "0001-tidy"]).stdout, /no declared scope — the cards of 0001-tidy carry no Files: line/);
    assert.equal(p.run(["guard", "hook"], JSON.stringify({ tool_name: "Write", tool_input: { file_path: "src/b.js", content: "x" } })).stdout.trim(), "", "nothing to compare a write with");
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
