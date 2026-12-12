// @ts-check
// Change 0270: Cursor in print mode will not run in a folder it has not
// trusted. It exits 1 and advises `--trust`, `--yolo` or `-f`; the console
// showed that advice and offered no way to answer. Now the refusal is a
// numbered approval: `/allow 1` trusts the folder (Cursor's `--trust`), kept
// per directory, and the refused request is asked again. `--yolo` and `-f`,
// which run every command unasked, are never passed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { PassThrough, Writable } from "node:stream";
import { spawnSync } from "node:child_process";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { AGENTS, agentInvocation, isTrustRefusal } from "../src/lib/agent-bridge.js";
import { agentEvent, agentExit, initialState, pressKey } from "../src/lib/console-model.js";
import { session } from "../src/commands/ui.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");
const cursorSpec = /** @type {import("../src/lib/agent-bridge.js").AgentSpec} */ (AGENTS.find((a) => a.id === "cursor"));
const type = (/** @type {any} */ s, /** @type {string} */ text) => pressKey(s, { name: "char", text }).state;
const enter = (/** @type {any} */ s) => pressKey(s, /** @type {any} */ ({ name: "enter" }));

// What cursor-agent prints, word for word, in a folder it has not trusted.
const REFUSAL = [
  "C:\\Users\\qa\\OneDrive - Empresa\\Área de Trabalho\\projeto",
  "To proceed, you can either:",
  " • Run 'agent' interactively to decide",
  " • Pass --trust, --yolo, or -f if you trust this directory",
];

function withCursor() {
  const catalog = [{ id: "cursor", label: "Cursor", file: "/bin/cursor-agent", bins: ["cursor-agent"], exercised: false, about: "", models: [], listing: "", takesModel: true, custom: false, allows: ["trust"] }];
  return initialState({ agents: [{ id: "cursor", label: "Cursor", file: "/bin/cursor-agent", exercised: false }], catalog });
}

test("Cursor's refusal of an untrusted folder is read as an approval to give, not its advice to pass --yolo", () => {
  const events = REFUSAL.flatMap((l) => cursorSpec.parse(l));
  assert.deepEqual(events.slice(0, 3).map((e) => e.type), ["raw", "raw", "raw"], "what it says before the advice is shown");
  const result = /** @type {any} */ (events.at(-1));
  assert.equal(result.type, "result");
  assert.equal(result.ok, false);
  assert.deepEqual(result.rules, ["trust"]);
  assert.ok(events.every((e) => !("text" in e) || !/--yolo/.test(String(e.text))), "the --yolo advice is not repeated");
  assert.ok(isTrustRefusal("Workspace Trust Required"));
  assert.equal(cursorSpec.parse(JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "Pass --trust" }] } }))[0].type, "text", "an agent's own words are never the refusal");
});

test("a trusted folder reaches Cursor as --trust, and nothing else it was not built to take", () => {
  const agent = { id: "cursor", file: "/bin/cursor-agent" };
  const before = agentInvocation(agent, "Oi", { platform: "linux", env: {} });
  assert.ok(!before.args.includes("--trust"), "untrusted until the person says so");
  const after = agentInvocation(agent, "Oi", { platform: "linux", env: {}, allowed: ["trust", "Bash(npm test)"] });
  assert.ok(after.args.includes("--trust"));
  assert.ok(!after.args.includes("Bash(npm test)"), "a rule Cursor has no flag for is not passed");
  for (const flag of ["--yolo", "-f", "--force"]) assert.ok(!after.args.includes(flag), `never ${flag}`);
  assert.equal(after.args.at(-1), "Oi");
  const claude = agentInvocation({ id: "claude", file: "/bin/claude" }, "Oi", { platform: "linux", env: {}, allowed: ["trust"] });
  assert.ok(!claude.args.includes("--trust"), "Claude Code has no such flag");
});

test("/allow 1 trusts the folder, keeps it, and asks the refused request again; a command rule goes to Cursor's own settings", () => {
  let s = withCursor();
  const sent = enter(type(s, "Oi"));
  assert.deepEqual(sent.effects, [{ type: "ask", prompt: "Oi" }]);
  s = sent.state;
  for (const ev of REFUSAL.flatMap((l) => cursorSpec.parse(l))) s = agentEvent(s, ev);
  s = agentExit(s, 1, null, "");
  const said = s.transcript.map((e) => e.text).join("\n");
  assert.match(said, /refused {2}1 {2}trust this folder \(--trust\)/);
  assert.match(said, /\/allow 1 trusts this folder for the agent and asks again/);
  assert.doesNotMatch(said, /Pass --trust, --yolo/);
  assert.equal(s.busy, null);

  const approved = enter(type(s, "/allow 1"));
  assert.deepEqual(approved.state.allowed.cursor, ["trust"]);
  assert.deepEqual(approved.effects, [{ type: "save" }, { type: "ask", prompt: "Oi" }], "kept, and the request goes again");
  assert.ok(approved.state.busy);

  const command = enter(type(withCursor(), "/allow Bash(npm test)"));
  assert.match(command.state.transcript.map((e) => e.text).join("\n"), /Cursor takes only \/allow trust from the console/);
  assert.deepEqual(command.effects, []);
  const byHand = enter(type(withCursor(), "/allow trust"));
  assert.deepEqual(byHand.state.allowed.cursor, ["trust"]);
});

test("said on stderr, the refusal is the same approval, and its --yolo line is left out", () => {
  let s = enter(type(withCursor(), "Oi")).state;
  s = agentExit(s, 1, null, ["Workspace Trust Required", ...REFUSAL].join("\n"));
  const said = s.transcript.map((e) => e.text).join("\n");
  assert.deepEqual(s.refused, ["trust"]);
  assert.match(said, /Cursor exited 1/);
  assert.doesNotMatch(said, /Pass --trust, --yolo/);
});

test("through a terminal: Cursor refuses, /allow 1, and it answers — trusted from then on in this folder", { skip: process.platform === "win32" }, async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0270-"));
  let closeSession = () => {};
  try {
    const root = path.join(dir, "loja");
    mkdirSync(root);
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, "home"), DOCTRINA_AGENT: "cursor" };
    delete env.FORCE_COLOR;
    spawnSync(process.execPath, [cliEntry, "init", "--non-interactive", "--project-name", "loja"], { cwd: root, env });
    const bin = path.join(dir, "bin");
    mkdirSync(bin);
    // A cursor-agent that behaves as the real one in an untrusted folder.
    writeFileSync(path.join(bin, "cursor-agent"), `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args.includes("--yolo") || args.includes("-f")) { console.log("RAN WITH EVERY APPROVAL SKIPPED"); process.exit(0); }
if (!args.includes("--trust")) {
  console.log(process.cwd());
  console.log("To proceed, you can either:");
  console.log(" • Run 'agent' interactively to decide");
  console.log(" • Pass --trust, --yolo, or -f if you trust this directory");
  process.exit(1);
}
console.log(JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "trusted answer to " + args.at(-1) } ] } }));
console.log(JSON.stringify({ type: "result", subtype: "success", is_error: false, duration_ms: 5 }));
`);
    chmodSync(path.join(bin, "cursor-agent"), 0o755);
    env.PATH = [bin, path.dirname(process.execPath), "/usr/bin", "/bin"].join(path.delimiter);

    let text = "";
    const out = /** @type {any} */ (new Writable({ write(chunk, _enc, cb) { text += chunk; cb(); } }));
    Object.assign(out, { columns: 110, rows: 34, isTTY: true });
    const inp = /** @type {any} */ (new PassThrough());
    Object.assign(inp, { isTTY: true, setRawMode: () => inp });
    const screen = () => (text.split("\x1b[?25l\x1b[H").pop() ?? "");
    const until = async (/** @type {RegExp} */ re) => {
      const end = Date.now() + 30_000;
      while (Date.now() < end) {
        if (re.test(screen())) return screen();
        await new Promise((r) => setTimeout(r, 25));
      }
      throw new Error(`never showed ${re}:\n${screen()}`);
    };
    const open = () => {
      /** @type {Promise<number>} */
      const ended = new Promise((resolve) => { session(root, resolve, { inp, out, env, color: false }); });
      let live = true;
      ended.then(() => { live = false; });
      closeSession = () => { if (live) inp.write("\x15/quit\r"); };
      return ended;
    };

    let ended = open();
    await until(/loja/);
    inp.write("Oi\r");
    await until(/trusts this folder for the agent/);
    assert.doesNotMatch(screen(), /EVERY APPROVAL SKIPPED/);
    inp.write("/allow 1\r");
    await until(/trusted answer to Oi/);
    inp.write("/quit\r");
    assert.equal(await ended, 0);

    // A new console in the same folder: trusted already.
    text = "";
    ended = open();
    await until(/loja/);
    inp.write("de novo\r");
    await until(/trusted answer to de novo/);
    inp.write("/quit\r");
    assert.equal(await ended, 0);
  } finally {
    closeSession();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("change 0272: /allow --trust is the same approval, /allow lists it by its label, and a certificate an agent cannot verify gets its remedy", () => {
  let s = enter(type(withCursor(), "Oi")).state;
  for (const ev of REFUSAL.flatMap((l) => cursorSpec.parse(l))) s = agentEvent(s, ev);
  const listed = enter(type(s, "/allow"));
  assert.match(listed.state.transcript.map((e) => e.text).join("\n"), / {2}1 {2}trust this folder \(--trust\)/);
  const flag = enter(type(withCursor(), "/allow --trust"));
  assert.deepEqual(flag.state.allowed.cursor, ["trust"], "Cursor's own name for it is accepted");

  // The certificate error, on stdout as Cursor printed it, then exit 1.
  let t = enter(type(withCursor(), "oi")).state;
  for (const ev of cursorSpec.parse("Error: [internal] unable to get local issuer certificate")) t = agentEvent(t, ev);
  t = agentExit(t, 1, null, "");
  const said = t.transcript.map((e) => e.text).join("\n");
  assert.match(said, /could not verify an HTTPS certificate/);
  assert.match(said, /NODE_EXTRA_CA_CERTS=<path to the \.pem>/);
  assert.match(said, /Never NODE_TLS_REJECT_UNAUTHORIZED=0/);
  // On stderr too, and from a result event; never for an unrelated failure.
  const err = agentExit(enter(type(withCursor(), "oi")).state, 1, null, "self-signed certificate in certificate chain");
  assert.match(err.transcript.map((e) => e.text).join("\n"), /NODE_EXTRA_CA_CERTS/);
  const res = agentEvent(enter(type(withCursor(), "oi")).state, { type: "result", ok: false, turns: null, ms: null, denials: [], error: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY" });
  assert.match(res.transcript.map((e) => e.text).join("\n"), /NODE_EXTRA_CA_CERTS/);
  const other = agentExit(enter(type(withCursor(), "oi")).state, 1, null, "rate limited");
  assert.doesNotMatch(other.transcript.map((e) => e.text).join("\n"), /certificate/);
});
