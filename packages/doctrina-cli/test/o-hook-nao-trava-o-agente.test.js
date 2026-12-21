// @ts-check
// Change 0410 (a person's GitHub Copilot session, 2026-12-21): Copilot runs
// the hooks in `.claude/settings.json`, and a preToolUse hook that exits
// with anything but 0 or 2 "errored" — Copilot then denies the tool call.
// The wrapper of change 0398 passed every failure but exit 2 on, so a
// `doctrina` missing from the hook's PATH (exit 127, or 1 under cmd) denied
// every call, `doctrina prime` included, until the person deleted the file.
// And the guard read Copilot's `view` of `.env` as no tool it knew.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const win = process.platform === "win32";

/** A folder holding a `doctrina` that runs `script`. */
function fakeDoctrina(/** @type {string} */ root, /** @type {string} */ name, /** @type {string} */ script) {
  const bin = path.join(root, name);
  mkdirSync(bin, { recursive: true });
  const js = path.join(bin, "cli.mjs");
  writeFileSync(js, script);
  writeFileSync(path.join(bin, "doctrina"), `#!/bin/sh\nexec "${process.execPath.replaceAll("\\", "/")}" "${js.replaceAll("\\", "/")}" "$@"\n`);
  chmodSync(path.join(bin, "doctrina"), 0o755);
  writeFileSync(path.join(bin, "doctrina.cmd"), `@"${process.execPath}" "${js}" %*\r\n`);
  return bin;
}
const CURRENT = `await import(${JSON.stringify(new URL("../src/index.js", import.meta.url).href)});`;
const pathKey = (/** @type {NodeJS.ProcessEnv} */ env) => Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
const envWith = (/** @type {string[]} */ dirs) => {
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, NO_COLOR: "1" };
  env[pathKey(env)] = dirs.join(path.delimiter);
  return env;
};

function project() {
  const root = mkdtempSync(path.join(os.tmpdir(), "doctrina-0410-"));
  const dir = path.join(root, "p");
  mkdirSync(dir);
  const run = (/** @type {string[]} */ args) => {
    const r = spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
    return r.stdout + r.stderr;
  };
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p", "--agent", "claude"]);
  run(["adapter", "add", "cursor"]);
  writeFileSync(path.join(dir, ".env"), "K=1\n");
  return { root, dir, run };
}
const settingsOf = (/** @type {string} */ dir, /** @type {string} */ rel) => JSON.parse(readFileSync(path.join(dir, rel), "utf8"));
const claudeGuard = (/** @type {string} */ dir) => settingsOf(dir, ".claude/settings.json").hooks.PreToolUse[0].hooks[0].command;
const cursorGuard = (/** @type {string} */ dir) => settingsOf(dir, ".cursor/hooks.json").hooks.beforeReadFile[0].command;
const call = (/** @type {string} */ dir, /** @type {string} */ command, /** @type {object} */ payload, /** @type {NodeJS.ProcessEnv} */ env) =>
  spawnSync(command, { cwd: dir, env, shell: true, input: JSON.stringify(payload), encoding: "utf8" });

test("a hook whose doctrina does not start asks, says why, and exits 0 — it never denies every call", () => {
  const { root, dir } = project();
  try {
    const node = path.dirname(process.execPath);
    const failing = envWith([fakeDoctrina(root, "failing", `console.error("'doctrina' is not recognized as an internal or external command"); process.exit(1);`), node, ...(win ? [path.join(process.env.SystemRoot ?? "C:\\Windows", "System32")] : [])]);
    const cases = [["failing", failing]];
    if (!win) cases.push(["missing", envWith([node])]);
    for (const [name, env] of /** @type {Array<[string, NodeJS.ProcessEnv]>} */ (cases)) {
      const asked = call(dir, claudeGuard(dir), { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "doctrina prime" } }, env);
      assert.equal(asked.status, 0, `${name}: a non-zero exit is an errored hook, and Copilot denies the call — ${asked.stderr}`);
      const out = JSON.parse(asked.stdout).hookSpecificOutput;
      assert.equal(out.permissionDecision, "ask", name);
      assert.match(out.permissionDecisionReason, /did not start \(exit \d+: .+\), so nothing checked this call\. Put doctrina on the PATH/, name);
      const cursor = call(dir, cursorGuard(dir), { hook_event_name: "beforeReadFile", file_path: "README.md" }, env);
      assert.equal(cursor.status, 0, name);
      assert.equal(JSON.parse(cursor.stdout).permission, "ask", name);
    }
    const current = envWith([fakeDoctrina(root, "current", CURRENT), path.dirname(process.execPath), process.env[pathKey(process.env)] ?? ""]);
    const denied = call(dir, claudeGuard(dir), { hook_event_name: "PreToolUse", tool_name: "Read", tool_input: { file_path: ".env" } }, current);
    assert.equal(JSON.parse(denied.stdout).hookSpecificOutput.permissionDecision, "deny", denied.stderr);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("the guard reads Copilot's tools: a view of .env is denied, in either payload shape", () => {
  const { root, dir } = project();
  try {
    const guard = (/** @type {object} */ payload) => {
      const r = spawnSync(process.execPath, [cliEntry, "guard", "hook", "--agent", "claude"], { cwd: dir, encoding: "utf8", input: JSON.stringify(payload) });
      return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput?.permissionDecision ?? "" : "";
    };
    assert.equal(guard({ hook_event_name: "PreToolUse", tool_name: "view", tool_input: { path: ".env" } }), "deny");
    assert.equal(guard({ toolName: "view", toolArgs: JSON.stringify({ path: ".env" }) }), "deny");
    assert.equal(guard({ hook_event_name: "PreToolUse", tool_name: "view", tool_input: { path: "README.md" } }), "");
    assert.equal(guard({ hook_event_name: "PreToolUse", tool_name: "bash", tool_input: { command: "cat .env" } }), "deny");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("upgrade --write replaces the wrapper 0.29 wrote, and doctor names it until then", () => {
  const { root, dir, run } = project();
  try {
    const file = path.join(dir, ".claude", "settings.json");
    const settings = settingsOf(dir, ".claude/settings.json");
    const old = "node -e \"const r=require('child_process').spawnSync('doctrina guard hook --agent claude',{shell:true,stdio:['inherit','pipe','pipe']});if(r.status===2)console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'PreToolUse',permissionDecision:'ask',permissionDecisionReason:'x'}}));else{process.stdout.write(r.stdout);process.stderr.write(r.stderr);process.exitCode=r.status===null?1:r.status}\"";
    settings.hooks.PreToolUse[0].hooks[0].command = old;
    writeFileSync(file, JSON.stringify(settings, null, 2) + "\n");
    assert.match(run(["upgrade"]), /secret-guard hook in \.claude\/settings\.json/);
    run(["upgrade", "--write"]);
    assert.match(claudeGuard(dir), /did not start/);
    assert.doesNotMatch(claudeGuard(dir), /process\.exitCode=r\.status/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
