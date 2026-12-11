// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { guardConfig, hookDecision, hookResponse, readHookPayload, scanText } from "../src/lib/guard.js";
import { installAgentHook } from "../src/lib/agent-hooks.js";

// THE GUARD DENIES BEFORE THE TOOL RUNS (change 0203).
//
// Secrets are errors, personal data and home paths are warnings, protected
// zones are not touched, a governed change's scope holds for the agent's own
// tool calls, and the human acts stay human.
//
// Every fake secret below is assembled at run time, so this file never
// carries one for the repository's own `guard scan` to find.

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");
const AWS = "AKIA" + "Z".repeat(16);
const PEM = "-----BEGIN " + "PRIVATE KEY-----";

function runCli(args, cwd, input) {
  return spawnSync(process.execPath, [cliEntry, ...args], {
    cwd, encoding: "utf8", input, env: { ...process.env, NO_COLOR: "1" },
  });
}

function project(guard) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-guard-"));
  assert.equal(runCli(["init", "--non-interactive", "--project-name", "Acme"], dir).status, 0);
  if (guard) {
    const cfgPath = path.join(dir, ".doctrina", "config.json");
    const cfg = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, "utf8")) : {};
    writeFileSync(cfgPath, JSON.stringify({ ...cfg, guard }));
  }
  return dir;
}

test("scanText names secrets, personal data and home paths, and masks the excerpt", () => {
  const dir = project();
  try {
    const cfg = guardConfig(dir);
    const found = scanText(`key = "${AWS}"\n${PEM}\nwrite to ana@example.org\nC:\\Users\\ana\\notes`, cfg);
    const ids = found.map((f) => `${f.kind}:${f.id}`);
    assert.ok(ids.includes("secret:aws-access-key"));
    assert.ok(ids.includes("secret:private-key"));
    assert.ok(ids.includes("pii:email"));
    assert.ok(ids.includes("path:home-path"));
    for (const f of found) assert.ok(!f.excerpt.includes(AWS), "the report must not repeat the secret");
    assert.deepEqual(scanText("When a file is written, the system shall log its path.", cfg), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("guard scan exits 1 on a secret, 0 on warnings, and --strict fails warnings; allow globs are skipped", () => {
  const dir = project({ allow: ["fixtures/**"], secrets: ["INTERNAL-[0-9]{6}"] });
  try {
    writeFileSync(path.join(dir, "notes.md"), "contact: ana@example.org\n");
    let r = runCli(["guard", "scan"], dir);
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /0 secrets, 1 warning/);
    assert.equal(runCli(["guard", "scan", "--strict"], dir).status, 1);

    mkdirSync(path.join(dir, "fixtures"));
    writeFileSync(path.join(dir, "fixtures", "k.txt"), `${AWS}\n`);
    assert.equal(runCli(["guard", "scan"], dir).status, 0, "an allowed path is not scanned");

    writeFileSync(path.join(dir, "app.js"), `const k = "INTERNAL-123456";\n`);
    r = runCli(["guard", "scan"], dir);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /secret\s+app\.js:1\s+secret-config-1/);
    assert.equal(runCli(["guard", "scan", "--stdin"], dir, `token ${AWS}`).status, 1, "stdin is scanned");
    assert.equal(runCli(["guard", "scan", "--text", "plain words"], dir).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a bad pattern in config guard is a usage error, not a silent skip", () => {
  const dir = project({ secrets: ["("] });
  try {
    assert.equal(runCli(["guard", "scan"], dir).status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the hook denies protected zones, human acts and secrets, in each agent's format", () => {
  const dir = project({ zones: ["secrets/**", "infra/prod/"] });
  try {
    const decide = (payload) => hookDecision(dir, payload);
    assert.equal(decide({ tool_name: "Read", tool_input: { file_path: path.join(dir, "secrets", "db.env") } }).allow, false);
    assert.equal(decide({ tool_name: "Grep", tool_input: { path: "infra/prod/values.yaml" } }).allow, false);
    assert.equal(decide({ tool_name: "Bash", tool_input: { command: "cat secrets/db.env" } }).allow, false);
    assert.equal(decide({ tool_name: "Read", tool_input: { file_path: "src/app.js" } }).allow, true);
    for (const act of ["approve", "unblock", "waive"]) {
      assert.equal(decide({ tool_name: "Bash", tool_input: { command: `doctrina change ${act} 0001-x --confirm 0001-x` } }).allow, false, act);
    }
    assert.equal(decide({ tool_name: "Write", tool_input: { file_path: "src/k.js", content: `const k = "${AWS}";` } }).allow, false);
    assert.equal(decide({ tool_name: "Edit", tool_input: { file_path: "src/k.js", new_string: "const k = process.env.KEY;" } }).allow, true);

    // Cursor's events carry no tool name; the event names one.
    assert.equal(readHookPayload({ hook_event_name: "beforeShellExecution", command: "ls" }).tool, "Bash");
    assert.deepEqual(hookResponse("cursor", { allow: true, reason: "" }), { permission: "allow" });
    assert.equal(hookResponse("claude", { allow: true, reason: "" }), null);

    const r = runCli(["guard", "hook"], dir, JSON.stringify({ tool_name: "Read", tool_input: { file_path: "secrets/a" } }));
    assert.equal(r.status, 0);
    assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, "deny");
    const cur = runCli(["guard", "hook", "--agent", "cursor"], dir, JSON.stringify({ hook_event_name: "beforeReadFile", file_path: "secrets/a" }));
    assert.equal(JSON.parse(cur.stdout).permission, "deny");
    assert.equal(runCli(["guard", "hook"], dir, "{not json").status, 2, "an unreadable payload fails closed");
    assert.equal(runCli(["guard", "check", "secrets/a"], dir).status, 1);
    assert.equal(runCli(["guard", "check", "src/a.js"], dir).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("in a bounded change the hook holds writes and commands to the scope", () => {
  const dir = project();
  try {
    assert.equal(runCli(["change", "new", "0001-export", "Export"], dir).status, 0);
    const p = path.join(dir, ".doctrina", "changes", "0001-export", "proposal.md");
    let text = readFileSync(p, "utf8");
    text = text.replace(/(- \*\*Status:\*\*[^\n]*\n)/, "$1- **Mode:** bounded\n")
      .replace(/## Verification/, "## Scope\n\n- write: src/export/**\n- commands: npm test\n- expires: 2999-01-01\n\n## Verification");
    writeFileSync(p, text);
    const decide = (payload) => hookDecision(dir, payload);
    assert.equal(decide({ tool_name: "Write", tool_input: { file_path: "src/export/csv.js", content: "x" } }).allow, true);
    assert.equal(decide({ tool_name: "Write", tool_input: { file_path: "src/billing/a.js", content: "x" } }).allow, false);
    assert.equal(decide({ tool_name: "Write", tool_input: { file_path: ".doctrina/changes/0001-export/tasks.md", content: "x" } }).allow, true);
    assert.equal(decide({ tool_name: "Bash", tool_input: { command: "npm test -- --grep csv" } }).allow, true);
    assert.equal(decide({ tool_name: "Bash", tool_input: { command: "git status" } }).allow, true, "read-only commands pass");
    assert.equal(decide({ tool_name: "Bash", tool_input: { command: "npm publish" } }).allow, false);
    assert.equal(runCli(["guard", "check", "src/billing/a.js", "--write"], dir).status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("hooks install --agent merges the guard hook into the agent's settings, once", () => {
  const dir = project();
  try {
    mkdirSync(path.join(dir, ".claude"));
    writeFileSync(path.join(dir, ".claude", "settings.json"), JSON.stringify({ permissions: { allow: ["Bash(ls)"] } }));
    const r = runCli(["hooks", "install", "--agent", "claude"], dir);
    assert.equal(r.status, 0, r.stderr);
    const first = JSON.parse(readFileSync(path.join(dir, ".claude", "settings.json"), "utf8"));
    assert.deepEqual(first.permissions, { allow: ["Bash(ls)"] }, "the rest of the file is kept");
    assert.equal(first.hooks.PreToolUse[0].hooks[0].command, "doctrina guard hook --agent claude");
    assert.equal(installAgentHook(dir, "claude").changed, false, "a second install changes nothing");

    assert.equal(runCli(["hooks", "install", "--agent", "cursor"], dir).status, 0);
    const cursor = JSON.parse(readFileSync(path.join(dir, ".cursor", "hooks.json"), "utf8"));
    assert.deepEqual(Object.keys(cursor.hooks).sort(), ["beforeReadFile", "beforeShellExecution"]);
    assert.equal(runCli(["hooks", "install", "--agent", "vim"], dir).status, 2);

    writeFileSync(path.join(dir, ".claude", "settings.json"), "{ broken");
    assert.equal(runCli(["hooks", "install", "--agent", "claude"], dir).status, 2, "a broken settings file is refused, not overwritten");
    assert.equal(readFileSync(path.join(dir, ".claude", "settings.json"), "utf8"), "{ broken");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
