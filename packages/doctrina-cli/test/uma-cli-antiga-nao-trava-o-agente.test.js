// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { runningPackageDir } from "../src/lib/install.js";

// AN OLDER CLI DOES NOT LOCK THE AGENT (change 0398).
//
// The guard hook runs the `doctrina` the PATH finds. One older than the guard
// answers "unknown command" with exit 2, and exit 2 from a hook is how the
// agent is told to refuse: a teammate who pulled the project and had not
// updated lost every tool, with a message about an unknown command. The hook
// now puts that to the person with the line that updates it, and doctor asks
// the doctrina the hook runs instead of comparing version numbers.

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");
const win = process.platform === "win32";

/** A folder holding a `doctrina` that runs `script`, as npm lays one out. */
function fakeDoctrina(/** @type {string} */ root, /** @type {string} */ name, /** @type {string} */ script) {
  const bin = path.join(root, name);
  const js = path.join(bin, "node_modules", "doctrina-cli", "src", "cli.mjs");
  mkdirSync(path.dirname(js), { recursive: true });
  writeFileSync(path.join(bin, "node_modules", "doctrina-cli", "package.json"), JSON.stringify({ name: "doctrina-cli", version: "0.27.0" }));
  writeFileSync(js, script);
  writeFileSync(path.join(bin, "doctrina"), `#!/bin/sh\nexec "${process.execPath.replaceAll("\\", "/")}" "${js.replaceAll("\\", "/")}" "$@"\n`);
  chmodSync(path.join(bin, "doctrina"), 0o755);
  writeFileSync(path.join(bin, "doctrina.cmd"), `@"${process.execPath}" "${js}" %*\r\n`);
  return bin;
}
const OLD = `console.error('error: unknown command "guard"'); process.exit(2);`;
const CURRENT = `await import(${JSON.stringify(new URL("../src/index.js", import.meta.url).href)});`;

const envWith = (/** @type {string} */ bin) => {
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, NO_COLOR: "1" };
  const key = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  env[key] = [bin, path.dirname(process.execPath), env[key]].join(path.delimiter);
  return env;
};

/** @param {(p: { dir: string, root: string, run: (args: string[], env?: NodeJS.ProcessEnv) => string }) => void} body */
function withProject(body) {
  const root = mkdtempSync(path.join(os.tmpdir(), "doctrina-old-cli-"));
  const dir = path.join(root, "p");
  mkdirSync(dir);
  const run = (/** @type {string[]} */ args, env = { ...process.env, NO_COLOR: "1" }) => {
    const r = spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    return r.stdout + r.stderr;
  };
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p", "--agent", "claude"]);
    run(["adapter", "add", "cursor"]);
    body({ dir, root, run });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const settingsOf = (/** @type {string} */ dir, /** @type {string} */ rel) => JSON.parse(readFileSync(path.join(dir, rel), "utf8"));
const claudeGuard = (/** @type {string} */ dir) => settingsOf(dir, ".claude/settings.json").hooks.PreToolUse[0].hooks[0].command;
const cursorGuard = (/** @type {string} */ dir) => settingsOf(dir, ".cursor/hooks.json").hooks.beforeReadFile[0].command;

/** The shells an agent may start a hook with on this system. */
const shells = win
  ? [["cmd", true], ["powershell", "powershell.exe"]]
  : [["sh", true]];

test("with an older doctrina the installed hook asks the person and names the update; with a current one it decides", () => {
  withProject(({ dir, root }) => {
    const old = envWith(fakeDoctrina(root, "old", OLD));
    const current = envWith(fakeDoctrina(root, "current", CURRENT));
    const call = (/** @type {string} */ command, /** @type {object} */ payload, /** @type {NodeJS.ProcessEnv} */ env, /** @type {any} */ shell) =>
      spawnSync(command, { cwd: dir, env, shell, input: JSON.stringify(payload), encoding: "utf8" });
    const read = (/** @type {string} */ file) => ({ hook_event_name: "PreToolUse", tool_name: "Read", tool_input: { file_path: file } });
    for (const [name, shell] of shells) {
      const asked = call(claudeGuard(dir), read("README.md"), old, shell);
      assert.equal(asked.status, 0, `${name}: exit 2 would block the tool — ${asked.stderr}`);
      const out = JSON.parse(asked.stdout).hookSpecificOutput;
      assert.equal(out.permissionDecision, "ask", String(name));
      assert.match(out.permissionDecisionReason, /has no guard command.*npm install -g doctrina-cli@latest/);

      const cursor = call(cursorGuard(dir), { hook_event_name: "beforeReadFile", file_path: "README.md" }, old, shell);
      assert.equal(cursor.status, 0, String(name));
      assert.equal(JSON.parse(cursor.stdout).permission, "ask");
      assert.match(JSON.parse(cursor.stdout).userMessage, /has no guard command/);

      const denied = call(claudeGuard(dir), read(".env"), current, shell);
      assert.equal(JSON.parse(denied.stdout).hookSpecificOutput.permissionDecision, "deny", `${name}: ${denied.stderr}`);
      const allowed = call(claudeGuard(dir), read("README.md"), current, shell);
      assert.deepEqual([allowed.status, allowed.stdout], [0, ""], String(name));
    }
  });
});

test("doctor asks the doctrina the hook runs, whatever its version says", () => {
  withProject(({ root, run }) => {
    const old = run(["doctor"], envWith(fakeDoctrina(root, "old", OLD)));
    assert.match(old, /warn {2}guard .*\.claude\/settings\.json runs \(`doctrina`\) did not answer the hook — it has no guard command \(.*0\.27\.0\), so no call is checked/);
    assert.match(old, /fix: npm install -g doctrina-cli@latest/);
    const current = run(["doctor"], envWith(fakeDoctrina(root, "current", CURRENT)));
    assert.match(current, /ok {4}guard .*\.claude\/settings\.json runs answered the hook/);
    assert.doesNotMatch(current, /did not answer the hook/);
    const broken = run(["doctor"], envWith(fakeDoctrina(root, "broken", "process.exit(0);")));
    assert.match(broken, /did not answer the hook — it exited 0 with no decision/, "a silent exit is not an answer");
  });
});

test("a hook installed before is named by doctor and replaced once, by upgrade or by adapter add", () => {
  withProject(({ dir, run }) => {
    const file = path.join(dir, ".claude", "settings.json");
    const fresh = readFileSync(file, "utf8");
    const bare = () => {
      const s = JSON.parse(fresh);
      s.hooks.PreToolUse[0].hooks[0].command = "doctrina guard hook --agent claude";
      s.hooks.PreToolUse.push({ matcher: "Bash", hooks: [{ type: "command", command: "my-wrapper doctrina guard hook --agent claude" }] });
      writeFileSync(file, JSON.stringify(s, null, 2));
    };
    const commands = () => settingsOf(dir, ".claude/settings.json").hooks.PreToolUse.flatMap((/** @type {any} */ g) => g.hooks.map((/** @type {any} */ h) => h.command));
    const ours = JSON.parse(fresh).hooks.PreToolUse[0].hooks[0].command;

    bare();
    assert.match(run(["doctor"]), /warn {2}guard .*\.claude\/settings\.json runs the secret guard with nothing to say for an older doctrina/);
    assert.match(run(["upgrade"]), /would\s+add the answer for an older doctrina to the secret-guard hook in \.claude\/settings\.json/);
    run(["upgrade", "--write"]);
    assert.deepEqual(commands(), [ours, "my-wrapper doctrina guard hook --agent claude"], "replaced in place; a wrapper of the person's own stays");
    assert.doesNotMatch(run(["doctor"]), /nothing to say for an older/);

    bare();
    run(["adapter", "add", "claude"]);
    assert.deepEqual(commands().filter((/** @type {string} */ c) => !c.startsWith("my-wrapper")), [ours], "never two guards");
  });
});

test("a drive letter typed in lower case is the same install", { skip: !win }, () => {
  const lower = cliEntry[0].toLowerCase() + cliEntry.slice(1);
  const r = spawnSync(process.execPath, ["--input-type=module", "-e",
    `const m = await import(${JSON.stringify("file:///" + path.join(path.dirname(lower), "lib", "install.js").replaceAll("\\", "/"))}); console.log(m.runningPackageDir())`], { encoding: "utf8" });
  assert.equal(r.stdout.trim(), runningPackageDir());
  assert.match(r.stdout, /^[A-Z]:/);
});
