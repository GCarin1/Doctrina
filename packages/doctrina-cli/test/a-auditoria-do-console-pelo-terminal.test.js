// @ts-check
// The console audit run through a real terminal (change 0264): what a person
// meets in `doctrina ui` that the earlier tests, driving the model alone,
// did not see.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { PassThrough, Writable } from "node:stream";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { withConsoleCli } from "../src/lib/agent-bridge.js";
import { initialState, pressKey } from "../src/lib/console-model.js";
import { hangOf, reflow, renderFrame } from "../src/lib/console-view.js";
import { session } from "../src/commands/ui.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");
const version = JSON.parse(readFileSync(path.resolve(here, "..", "package.json"), "utf8")).version;
const type = (/** @type {any} */ s, /** @type {string} */ text) => pressKey(s, { name: "char", text }).state;
const key = (/** @type {any} */ s, /** @type {string} */ name) => pressKey(s, /** @type {any} */ ({ name }));

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-console-audit-"));
  const home = path.join(dir, ".home");
  const root = path.join(dir, "loja");
  mkdirSync(root);
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: home, DOCTRINA_AGENT: "none" };
  delete env.FORCE_COLOR;
  const run = (/** @type {string[]} */ args, cwd = root) => {
    const r = spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
    return { status: r.status, stdout: r.stdout, stderr: r.stderr };
  };
  run(["init", "--non-interactive", "--project-name", "loja"]);
  run(["spec", "new", "auth"]);
  return { dir, root, home, env, run, done: () => rmSync(dir, { recursive: true, force: true }) };
}

function terminal(cols = 100, rows = 30) {
  let text = "";
  const out = /** @type {any} */ (new Writable({ write(chunk, _enc, cb) { text += chunk; cb(); } }));
  Object.assign(out, { columns: cols, rows, isTTY: true });
  const inp = /** @type {any} */ (new PassThrough());
  Object.assign(inp, { isTTY: true, setRawMode: () => inp });
  const frame = () => (text.split("\x1b[?25l\x1b[H").pop() ?? "").replace(/\x1b\[\d+;\d+H\x1b\[\?25h[\s\S]*$/, "").split("\r\n");
  const until = async (/** @type {(screen: string) => boolean} */ ok, what = "") => {
    const end = Date.now() + 30_000;
    while (Date.now() < end) {
      if (ok(frame().join("\n"))) return frame().join("\n");
      await new Promise((r) => setTimeout(r, 25));
    }
    throw new Error(`the screen never showed ${what || ok}:\n${frame().join("\n")}`);
  };
  return { inp, out, frame, until };
}

test("the agent the console starts runs the console's own doctrina, even with none on PATH", { skip: process.platform === "win32" }, async () => {
  const p = project();
  // A failed assertion must not leave the console running: an open session
  // keeps node --test alive with no end (a CI job hung on it).
  let closeSession = () => {};
  try {
    const bin = path.join(p.dir, "bin");
    mkdirSync(bin);
    // An agent that does what Claude Code did in the audit: look for `doctrina`.
    writeFileSync(path.join(bin, "claude"), `#!/usr/bin/env node
let prompt = "";
process.stdin.on("data", (d) => { prompt += d; });
process.stdin.on("end", () => {
  const { spawnSync } = require("node:child_process");
  const where = spawnSync("sh", ["-c", "command -v doctrina"], { encoding: "utf8" }).stdout.trim() || "none";
  const r = spawnSync("doctrina", ["--version"], { encoding: "utf8" });
  const said = r.error ? "not found" : r.stdout.trim();
  console.log(JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "doctrina " + said + " at " + where }] } }));
  console.log(JSON.stringify({ type: "result", subtype: "success", is_error: false, num_turns: 1, duration_ms: 10, permission_denials: [] }));
});
`);
    chmodSync(path.join(bin, "claude"), 0o755);
    // PATH holds the agent and node, and no `doctrina`: as under `npx doctrina-cli`.
    const env = { ...p.env, PATH: [bin, path.dirname(process.execPath), "/usr/bin", "/bin"].join(path.delimiter), DOCTRINA_AGENT: "claude" };
    assert.notEqual(spawnSync("sh", ["-c", "command -v doctrina"], { env, encoding: "utf8" }).status, 0, "the PATH of this test has no doctrina of its own");
    const term = terminal(100, 30);
    /** @type {Promise<number>} */
    const ended = new Promise((resolve) => { session(p.root, resolve, { inp: term.inp, out: term.out, env, color: false }); });
    let open = true;
    ended.then(() => { open = false; });
    closeSession = () => { if (open) term.inp.write("\x15/quit\r"); };
    await term.until((s) => /loja/.test(s), "the console");
    term.inp.write("which doctrina do you run?\r");
    const screen = await term.until((s) => /doctrina \S+ at /.test(s), "the agent's answer");
    assert.match(screen, new RegExp(`doctrina ${version.replace(/\./g, "\\.")} at `), "the console's own version answers");
    assert.match(screen.replace(/\s+/g, ""), /console-bin/, "found through the console's launcher");
    term.inp.write("/quit\r");
    assert.equal(await ended, 0);
  } finally {
    closeSession();
    p.done();
  }
});

test("the launcher goes first on PATH, keeps the PATH key the platform spells, and quotes what it runs", () => {
  const home = mkdtempSync(path.join(os.tmpdir(), "doctrina-launcher-"));
  try {
    const posix = withConsoleCli({ DOCTRINA_HOME: home, PATH: "/usr/bin" }, { execPath: "/opt/node's/bin/node", cli: "/x/index.js", platform: "linux" });
    const [dir, rest] = String(posix.PATH).split(path.delimiter);
    assert.equal(rest, "/usr/bin");
    assert.ok(dir.startsWith(path.join(home, "console-bin")));
    assert.equal(readFileSync(path.join(dir, "doctrina"), "utf8"), "#!/bin/sh\nexec '/opt/node'\\''s/bin/node' '/x/index.js' \"$@\"\n");
    const win = withConsoleCli({ DOCTRINA_HOME: home, Path: "C:\\Windows" }, { execPath: "C:\\node\\node.exe", cli: "C:\\d\\index.js", platform: "win32" });
    assert.equal(win.PATH, undefined, "Windows' own spelling of the key is kept");
    assert.match(String(win.Path), /C:\\Windows$/);
    assert.equal(readFileSync(path.join(String(win.Path).split(path.delimiter)[0], "doctrina.cmd"), "utf8"), '@"C:\\node\\node.exe" "C:\\d\\index.js" %*\r\n');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("a workspace root opens on what works there, and its commands never advise doctrina init", () => {
  const p = project();
  try {
    const ws = path.join(p.dir, "ws");
    mkdirSync(ws);
    assert.equal(p.run(["workspace", "init", ".", "--name", "lojaws", "--no-git"], ws).status, 0);
    for (const args of [["work", "x", "--quiet"], ["close", "0001"]]) {
      const r = p.run(args, ws);
      assert.equal(r.status, 3);
      assert.match(r.stderr, /this is a workspace root, not a project/);
      assert.match(r.stderr, /doctrina delivery new/);
      assert.doesNotMatch(r.stderr, /doctrina init/, `${args[0]} at a workspace root`);
    }
    assert.match(p.run(["work", "x", "--quiet"], p.dir).stderr, /doctrina init/, "outside a workspace, init is still the remedy");

    // The panel each kind of directory really gives the console.
    const nowhere = path.join(p.dir, "nowhere");
    mkdirSync(nowhere);
    const frame = (/** @type {string} */ cwd) => {
      const panel = JSON.parse(p.run(["ui", "--json"], cwd).stdout);
      return renderFrame(initialState({ panel }), { cols: 110, rows: 30, color: false }).lines.join("\n");
    };
    const atRoot = frame(ws);
    assert.match(atRoot, /\/delivery new/);
    assert.doesNotMatch(atRoot, /\/work "…"|\/close <id>|@spec:/, "a project's commands fail at a workspace root");
    assert.match(frame(nowhere), /\/init {2}\/onboard/);
    assert.match(frame(p.root), /\/work "…" {2}\/close <id>/);
  } finally {
    p.done();
  }
});

test("prose the CLI already wrapped is wrapped once; a break that fits, a list, a table and a lead-in are kept", () => {
  const playbook = [
    "touched capability are flagged). Citing them only in prose keeps every",
    "tool blind to the link.",
    "",
    "7. Close in one attested pass (preferred — runs every gate and stops",
    "   at the first failure with the exact rerun command):",
    "       doctrina close 0002-google-login",
    "Run:",
    "doctrina next",
    "index       in sync and the rest of a row that runs past the width",
    "coverage    0%",
    "- a list item that runs well past the width of the conversation here",
    "- the next item",
  ];
  assert.deepEqual(reflow(playbook, 60), [
    "touched capability are flagged). Citing them only in prose keeps every tool blind to the link.",
    "",
    "7. Close in one attested pass (preferred — runs every gate and stops at the first failure with the exact rerun command):",
    "       doctrina close 0002-google-login",
    "Run:",
    "doctrina next",
    "index       in sync and the rest of a row that runs past the width",
    "coverage    0%",
    "- a list item that runs well past the width of the conversation here",
    "- the next item",
  ]);
  assert.deepEqual(reflow(["short line", "kept as written"], 60), ["short line", "kept as written"], "a break that fits is the author's");
});

test("a wrapped line continues under its text: past a list marker, at a description's column", () => {
  assert.equal(hangOf("7. Close in one attested pass", 80), 3);
  assert.equal(hangOf("  /            a Doctrina command", 80), 15);
  assert.equal(hangOf("● claude    Claude Code, also", 80), 12);
  assert.equal(hangOf("plain prose with no columns", 80), 0);
  assert.equal(hangOf("x                                              far", 60), 0, "a column past half the width is not a column");

  // In a frame: the help's descriptions line up.
  let s = initialState();
  s = key(type(s, "?"), "enter").state;
  const lines = renderFrame(s, { cols: 90, rows: 40, color: false }).lines;
  const at = lines.findIndex((l) => /\/peers {7}the consoles open/.test(l));
  assert.ok(at > 0, lines.join("\n"));
  const column = lines[at].indexOf("the consoles");
  assert.equal(lines[at + 1].search(/\S/), column, `the continuation starts under the description:\n${lines.slice(at, at + 3).join("\n")}`);
});

test("a notice is not glued to the hints, an unknown command starts nothing, and a tiny window is said in words", () => {
  let s = initialState();
  s = key(s, "ctrl-c").state;
  const bottom = renderFrame(s, { cols: 100, rows: 26, color: false }).lines.at(-1) ?? "";
  assert.match(bottom, /press ctrl\+c again to leave/);
  assert.doesNotMatch(bottom, /…press/, "the notice stands apart from the hints");

  const typo = key(type(initialState(), "/stauts"), "enter");
  assert.deepEqual(typo.effects, [], "no process is started for a name the CLI does not know");
  assert.match(typo.state.transcript.map((e) => e.text).join("\n"), /unknown command \/stauts — did you mean \/status\?/);
  const known = key(type(initialState(), "/status"), "enter");
  assert.deepEqual(known.effects.map((e) => e.type), ["run"]);

  const tiny = renderFrame(initialState(), { cols: 20, rows: 6, color: false }).lines;
  assert.equal(tiny.length, 6);
  assert.ok(tiny.every((l) => l.length === 20));
  assert.match(tiny.join(" ").replace(/\s+/g, " "), /Doctrina — the window is too small/, "said whole, not cut mid-word");
});
