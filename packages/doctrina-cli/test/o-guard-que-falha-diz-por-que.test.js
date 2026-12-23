// @ts-check
// Change 0412 (a person's Windows session on 0.29.3): `doctor` said the
// guard hook "exited 1 with no decision" and told them to install the CLI
// they already had. A guard that throws exited 1 — an errored hook, which
// Copilot answers by denying the call — and nobody saw the error.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");
const guardModule = new URL("../src/lib/secret-guard.js", import.meta.url).href;

test("a guard that throws asks with its error and exits 0", { skip: process.platform === "win32" }, () => {
  // A deleted working directory makes process.cwd() throw inside the hook.
  const root = mkdtempSync(path.join(os.tmpdir(), "doctrina-0412-"));
  try {
    const gone = path.join(root, "gone");
    const script = `process.chdir(${JSON.stringify(gone)}); require("node:fs").rmSync(${JSON.stringify(gone)}, { recursive: true });
import(${JSON.stringify(guardModule)}).then(async (m) => { process.exitCode = await m.runSecretHook(process.argv[1]); });`;
    for (const agent of ["claude", "cursor"]) {
      mkdirSync(gone, { recursive: true });
      const r = spawnSync(process.execPath, ["-e", script, agent], { cwd: root, encoding: "utf8", input: JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Read", tool_input: { file_path: "a.txt" } }) });
      assert.equal(r.status, 0, `${agent}: ${r.stderr}`);
      const out = JSON.parse(r.stdout);
      if (agent === "claude") {
        assert.equal(out.hookSpecificOutput.permissionDecision, "ask");
        assert.match(out.hookSpecificOutput.permissionDecisionReason, /the guard failed before deciding \(.+\), so nothing checked this call/);
      } else {
        assert.equal(out.permission, "ask");
      }
      assert.match(r.stderr, /doctrina guard: the guard failed before deciding/);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("doctor shows what a failing hook said, and asks a current CLI for its error instead of an update", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "doctrina-0412b-"));
  try {
    const dir = path.join(root, "p");
    mkdirSync(dir);
    const run = (/** @type {string[]} */ args, /** @type {NodeJS.ProcessEnv} */ env = { ...process.env, NO_COLOR: "1" }) => {
      const r = spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
      return r.stdout + r.stderr;
    };
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p", "--agent", "claude"]);
    const bin = path.join(root, "bin");
    const js = path.join(bin, "node_modules", "doctrina-cli", "src", "cli.mjs");
    mkdirSync(path.dirname(js), { recursive: true });
    writeFileSync(path.join(bin, "node_modules", "doctrina-cli", "package.json"), JSON.stringify({ name: "doctrina-cli", version: "0.29.3" }));
    writeFileSync(js, `console.error("error: EPERM: operation not permitted, scandir 'C:\\\\x'"); process.exit(1);`);
    writeFileSync(path.join(bin, "doctrina"), `#!/bin/sh\nexec "${process.execPath.replaceAll("\\", "/")}" "${js.replaceAll("\\", "/")}" "$@"\n`);
    chmodSync(path.join(bin, "doctrina"), 0o755);
    writeFileSync(path.join(bin, "doctrina.cmd"), `@"${process.execPath}" "${js}" %*\r\n`);
    /** @type {NodeJS.ProcessEnv} */
    const env = { ...process.env, NO_COLOR: "1" };
    const key = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
    env[key] = [bin, path.dirname(process.execPath), env[key]].join(path.delimiter);
    const out = run(["doctor"], env);
    assert.match(out, /exited 1 with no decision \(.*0\.29\.3\) — it said: error: EPERM: operation not permitted/);
    assert.match(out, /guard hook --agent cursor, given .* on stdin, shows the whole error/);
    assert.doesNotMatch(out.split(/\r?\n/).filter((l) => /it said/.test(l) || /shows the whole error/.test(l)).join("\n"), /npm install -g/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
