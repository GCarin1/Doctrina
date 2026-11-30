// @ts-check
// Change 0266: the console on Windows, where Cursor and Claude Code are
// started from `.cmd` launchers, npm leaves an extensionless script beside
// each, Node's raw input carries no mouse report, and Claude Code runs its
// commands in Git Bash. The pure halves run everywhere; the last test starts
// real processes and runs on Windows only (CI has a Windows job).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { agentInvocation, cmdArgument, findOnPath, resolveLauncher, withConsoleCli } from "../src/lib/agent-bridge.js";
import { parseKeys } from "../src/lib/console-model.js";
import { terminalModes } from "../src/commands/ui.js";

const NPM_SHIM = (/** @type {string} */ target) => `@ECHO off\r
GOTO start\r
:find_dp0\r
SET dp0=%~dp0\r
EXIT /b\r
:start\r
SETLOCAL\r
CALL :find_dp0\r
\r
IF EXIST "%dp0%\\node.exe" (\r
  SET "_prog=%dp0%\\node.exe"\r
) ELSE (\r
  SET "_prog=node"\r
  SET PATHEXT=%PATHEXT:;.JS;=;%\r
)\r
\r
endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\${target}" %*\r
`;

function scratch() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-windows-"));
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("on Windows only what PATHEXT names is an agent: npm's extensionless script beside claude.cmd is not", () => {
  const s = scratch();
  try {
    writeFileSync(path.join(s.dir, "claude"), "#!/bin/sh\nexec node cli.js \"$@\"\n");
    chmodSync(path.join(s.dir, "claude"), 0o755);
    writeFileSync(path.join(s.dir, "claude.cmd"), NPM_SHIM("cli.js"));
    assert.equal(findOnPath("claude", { PATH: s.dir, PATHEXT: ".com;.exe;.bat;.cmd" }, "win32"), path.join(s.dir, "claude.cmd"));
    assert.equal(findOnPath("claude", { PATH: s.dir }, "linux"), path.join(s.dir, "claude"), "elsewhere the script is the agent");
  } finally {
    s.done();
  }
});

test("a .cmd launcher is read, and what it runs is started directly — no cmd.exe, no refusal", () => {
  const s = scratch();
  try {
    // npm's shim for Claude Code: node and the package's script.
    mkdirSync(path.join(s.dir, "node_modules", "@anthropic-ai", "claude-code"), { recursive: true });
    const cli = path.join(s.dir, "node_modules", "@anthropic-ai", "claude-code", "cli.js");
    writeFileSync(cli, "");
    writeFileSync(path.join(s.dir, "claude.cmd"), NPM_SHIM("node_modules\\@anthropic-ai\\claude-code\\cli.js"));
    assert.deepEqual(resolveLauncher(path.join(s.dir, "claude.cmd")), { file: process.execPath, prefix: [cli] });
    // A launcher with its own node.exe beside a script, as Cursor's agent ships.
    const cursor = path.join(s.dir, "cursor");
    mkdirSync(cursor);
    writeFileSync(path.join(cursor, "node.exe"), "");
    writeFileSync(path.join(cursor, "index.js"), "");
    writeFileSync(path.join(cursor, "cursor-agent.cmd"), '@echo off\r\n"%~dp0node.exe" "%~dp0index.js" %*\r\n');
    assert.deepEqual(resolveLauncher(path.join(cursor, "cursor-agent.cmd")), { file: path.join(cursor, "node.exe"), prefix: [path.join(cursor, "index.js")] });
    // One that names an .exe.
    writeFileSync(path.join(s.dir, "tool.exe"), "");
    writeFileSync(path.join(s.dir, "tool.cmd"), '@"%~dp0tool.exe" %*\r\n');
    assert.deepEqual(resolveLauncher(path.join(s.dir, "tool.cmd")), { file: path.join(s.dir, "tool.exe"), prefix: [] });

    // Cursor takes the prompt as an argument: it was refused behind a .cmd; now it is passed whole.
    const call = agentInvocation({ id: "cursor", file: path.join(cursor, "cursor-agent.cmd") }, "fix the login & the logout\nplease", { platform: "win32", env: {} });
    assert.equal(call.refused, "");
    assert.equal(call.file, path.join(cursor, "node.exe"));
    assert.equal(call.args[0], path.join(cursor, "index.js"));
    assert.equal(call.args.at(-1), "fix the login & the logout\nplease", "the prompt reaches it as typed, newline included");
    assert.equal(call.verbatim, false);
    const claude = agentInvocation({ id: "claude", file: path.join(s.dir, "claude.cmd") }, "go", { platform: "win32", env: {}, allowed: ["Bash(npm test)"] });
    assert.deepEqual([claude.file, claude.args[0]], [process.execPath, cli]);
    assert.ok(claude.args.includes("Bash(npm test)"), "a rule with a space stays one argument");
    assert.equal(claude.stdin, "go");
  } finally {
    s.done();
  }
});

test("a launcher that cannot be read goes through cmd.exe with every argument escaped", () => {
  const s = scratch();
  try {
    writeFileSync(path.join(s.dir, "agent.cmd"), '@node "C:\\agents\\x.js" %*\r\n');
    const call = agentInvocation({ id: "cursor", file: path.join(s.dir, "agent.cmd") }, "a & b", { platform: "win32", env: { ComSpec: "C:\\Windows\\system32\\cmd.exe" } });
    assert.equal(call.refused, "");
    assert.equal(call.file, "C:\\Windows\\system32\\cmd.exe");
    assert.deepEqual(call.args.slice(0, 3), ["/d", "/s", "/c"]);
    assert.equal(call.verbatim, true);
    assert.match(call.args[3], /\^\^\^"a\^\^\^ \^\^\^&\^\^\^ b\^\^\^"/, "the prompt is quoted and each metacharacter escaped twice — the launcher reads %* again");
  } finally {
    s.done();
  }
  assert.equal(cmdArgument('a b&c"d', false), '^"a^ b^&c\\^"d^"');
  assert.equal(cmdArgument("x\\", false), '^"x\\\\^"', "a trailing backslash does not eat the closing quote");
});

test("the agent's doctrina on Windows: a .cmd for cmd and PowerShell, a script for Git Bash", () => {
  const s = scratch();
  try {
    const env = withConsoleCli({ DOCTRINA_HOME: s.dir, Path: "C:\\Windows" }, { execPath: "C:\\Program Files\\nodejs\\node.exe", cli: "C:\\d\\index.js", platform: "win32" });
    const dir = String(env.Path).split(path.delimiter)[0];
    assert.equal(readFileSync(path.join(dir, "doctrina.cmd"), "utf8"), '@"C:\\Program Files\\nodejs\\node.exe" "C:\\d\\index.js" %*\r\n');
    assert.equal(readFileSync(path.join(dir, "doctrina"), "utf8"), "#!/bin/sh\nexec 'C:/Program Files/nodejs/node.exe' 'C:/d/index.js' \"$@\"\n");
  } finally {
    s.done();
  }
});

test("on Windows the wheel comes as a burst of arrows, and a burst scrolls while one arrow is still history", () => {
  assert.match(terminalModes("win32").enter, /\x1b\[\?1007h/);
  assert.doesNotMatch(terminalModes("win32").enter, /\?1000h/, "no mouse report Node's console input would swallow");
  assert.match(terminalModes("linux").enter, /\x1b\[\?1000h\x1b\[\?1006h/);
  assert.match(terminalModes("win32").leave, /\x1b\[\?1007l/);
  assert.deepEqual(parseKeys("\x1b[A\x1b[A\x1b[A").keys.map((k) => k.name), ["scroll-up", "scroll-up", "scroll-up"]);
  assert.deepEqual(parseKeys("\x1bOB\x1bOB").keys.map((k) => k.name), ["scroll-down", "scroll-down"], "in application mode too");
  assert.deepEqual(parseKeys("\x1b[A").keys.map((k) => k.name), ["up"], "a person's ↑ is history");
  assert.deepEqual(parseKeys("\x1b[Ax").keys.map((k) => k.name), ["up", "char"]);
});

test("on Windows a real agent behind each kind of launcher gets the request as it was typed", { skip: process.platform !== "win32" }, () => {
  const s = scratch();
  try {
    const agentJs = path.join(s.dir, "agent.js");
    writeFileSync(agentJs, "process.stdout.write(JSON.stringify(process.argv.slice(2)));\n");
    const request = 'run "npm test | head" & say 100% a^b (done) trailing\\';
    // npm's shim, with its extensionless twin beside it.
    const npmDir = path.join(s.dir, "npm");
    mkdirSync(npmDir);
    writeFileSync(path.join(npmDir, "fake"), "#!/bin/sh\n");
    writeFileSync(path.join(npmDir, "fake.cmd"), NPM_SHIM("..\\agent.js"));
    // One only cmd.exe can run: an absolute path, no %dp0%.
    const rawDir = path.join(s.dir, "raw");
    mkdirSync(rawDir);
    writeFileSync(path.join(rawDir, "fake.cmd"), `@"${process.execPath}" "${agentJs}" %*\r\n`);
    for (const [dir, kind] of [[npmDir, "npm shim, started directly"], [rawDir, "through cmd.exe, escaped"]]) {
      const file = findOnPath("fake", { PATH: dir, PATHEXT: process.env.PATHEXT }, "win32");
      assert.ok(file && file.endsWith(".cmd"), `found ${file}`);
      // opencode takes the request as an argument: `run <request>`.
      const call = agentInvocation({ id: "opencode", file }, request, { platform: "win32", env: { ...process.env, DOCTRINA_AGENT_ARGS: "" } });
      assert.equal(call.refused, "");
      assert.equal(call.verbatim, dir === rawDir, kind);
      const r = spawnSync(call.file, call.args, { encoding: "utf8", windowsVerbatimArguments: call.verbatim });
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(JSON.parse(r.stdout), ["run", request], `${kind}: the request arrives as typed`);
    }
  } finally {
    s.done();
  }
});
