// @ts-check
// Change 0265: the console a person can use — the wheel scrolls, a refused
// call is approved from the console, and a command's flags are offered.
import { test } from "node:test";
import assert from "node:assert/strict";
import { AGENTS, agentInvocation, permissionRule } from "../src/lib/agent-bridge.js";
import { agentEvent, flagsLoaded, initialState, parseHelpFlags, parseKeys, paletteOf, pressKey } from "../src/lib/console-model.js";
import { renderFrame } from "../src/lib/console-view.js";

const type = (/** @type {any} */ s, /** @type {string} */ text) => pressKey(s, { name: "char", text }).state;
const key = (/** @type {any} */ s, /** @type {string} */ name) => pressKey(s, /** @type {any} */ ({ name }));
const claudeHere = { id: "claude", label: "Claude Code", file: "/bin/claude", bins: ["claude"], exercised: true, about: "", models: [], listing: "", takesModel: true, custom: false, allows: true };
const withClaude = () => initialState({ agents: [{ id: "claude", label: "Claude Code", file: "/bin/claude", exercised: true }], catalog: [claudeHere] });
const said = (/** @type {any} */ s) => s.transcript.map((/** @type {any} */ e) => e.text).join("\n");

test("the wheel is read from a mouse report and scrolls the conversation; spun past the top it stays there", () => {
  const { keys } = parseKeys("\x1b[<64;10;5M\x1b[<65;10;5M\x1b[<0;3;3M\x1b[<0;3;3m\x1b[<68;1;1M");
  assert.deepEqual(keys.map((k) => k.name), ["wheel-up", "wheel-down", "wheel-up"], "a click is not a key; shift+wheel is still the wheel");
  const cut = parseKeys("\x1b[<64;1");
  assert.deepEqual(cut.keys, []);
  assert.equal(cut.rest, "\x1b[<64;1", "a report cut by the chunk boundary waits for the rest");

  let s = withClaude();
  s = { ...s, said: true, transcript: [...s.transcript, ...Array.from({ length: 80 }, (_, i) => ({ kind: /** @type {const} */ ("out"), text: `line ${i}` }))] };
  const bottom = renderFrame(s, { cols: 100, rows: 24, color: false });
  assert.match(bottom.lines.join("\n"), /line 79/);
  s = key(s, "wheel-up").state;
  assert.equal(s.scroll, 3);
  const up = renderFrame(s, { cols: 100, rows: 24, color: false }).lines.join("\n");
  assert.doesNotMatch(up, /line 79/);
  assert.match(up, /↓ 3 more lines below/);
  for (let i = 0; i < 100; i++) s = key(s, "wheel-up").state;
  const top = renderFrame(s, { cols: 100, rows: 24, color: false });
  assert.ok(top.maxScroll < s.scroll, "the frame says how far the conversation scrolls");
  // The session clamps to it after drawing: one turn down leaves the top.
  s = { ...s, scroll: top.maxScroll };
  s = key(s, "wheel-down").state;
  assert.equal(s.scroll, top.maxScroll - 3);
});

test("a refused call becomes a numbered rule, /allow approves it, and the agent hears it and goes on", () => {
  assert.equal(permissionRule("Bash", { command: "npm test" }), "Bash(npm test)", "the exact command, not a prefix");
  assert.equal(permissionRule("WebFetch", { url: "https://docs.example.com/a" }), "WebFetch(domain:docs.example.com)");
  assert.equal(permissionRule("Grep", {}), "Grep");
  const claudeSpec = /** @type {(typeof AGENTS)[number]} */ (AGENTS.find((a) => a.id === "claude"));
  const events = claudeSpec.parse(JSON.stringify({ type: "result", subtype: "success", is_error: false, num_turns: 1, session_id: "s1", permission_denials: [{ tool_name: "Bash", tool_input: { command: "npm test" } }, { tool_name: "Bash", tool_input: { command: "git status" } }] }));
  const result = /** @type {any} */ (events.find((e) => e.type === "result"));
  assert.deepEqual(result.rules, ["Bash(npm test)", "Bash(git status)"]);

  let s = { ...withClaude(), session: "s1" };
  s = agentEvent({ ...s, busy: { kind: "agent", label: "Claude Code", since: Date.now() } }, result);
  assert.deepEqual(s.refused, ["Bash(npm test)", "Bash(git status)"]);
  assert.match(said(s), /refused {2}1 {2}Bash\(npm test\)\nrefused {2}2 {2}Bash\(git status\)/);
  assert.match(said(s), /\/allow <n> or \/allow all approves it and the agent goes on/);
  assert.equal((said(s).match(/npm test/g) ?? []).length, 1, "each refusal is shown once");

  const approved = key(type(s, "/allow 1"), "enter");
  assert.deepEqual(approved.state.allowed.claude, ["Bash(npm test)"]);
  assert.deepEqual(approved.state.refused, ["Bash(git status)"]);
  assert.deepEqual(approved.effects.map((e) => e.type), ["save", "ask"]);
  assert.match(/** @type {any} */ (approved.effects[1]).prompt, /approved in the console what you were refused: Bash\(npm test\)/);
  assert.ok(approved.state.busy, "the agent goes on in the same conversation");

  // The rule reaches the agent's command line as one more allowed rule — never a mode that skips the approvals.
  const call = agentInvocation({ id: "claude", file: "/bin/claude" }, "go on", { session: "s1", allowed: approved.state.allowed.claude });
  const at = call.args.indexOf("--allowedTools");
  assert.deepEqual(call.args.slice(at, at + 3), ["--allowedTools", "Bash(doctrina:*)", "Bash(npm test)"]);
  assert.ok(!call.args.some((a) => /dangerously|bypassPermissions|--yolo|skip-permissions/i.test(a)));
  const copilot = agentInvocation({ id: "copilot", file: "/bin/copilot" }, "go on", { allowed: ["shell(npm test)"] });
  assert.ok(copilot.args.includes("--allow-tool=write, shell(doctrina:*), shell(npm test)"));
  const codex = agentInvocation({ id: "codex", file: "/bin/codex" }, "go on", { allowed: ["anything"] });
  assert.ok(!codex.args.includes("anything"), "an agent that takes no approvals from the console gets none");
  assert.equal(AGENTS.filter((a) => a.allows === true).map((a) => a.id).join(","), "claude,copilot");
  assert.deepEqual(AGENTS.find((a) => a.id === "cursor")?.allows, ["trust"], "Cursor takes only the trust of a folder (change 0270)");

  // A rule of one's own, the list, and forgetting them.
  const own = key(type(withClaude(), "/allow Bash(npm run lint)"), "enter");
  assert.deepEqual(own.state.allowed.claude, ["Bash(npm run lint)"]);
  assert.deepEqual(own.effects.map((e) => e.type), ["save"], "a rule typed by hand applies from the next request");
  assert.match(said(key(type(own.state, "/allow"), "enter").state), /Approved here for Claude Code: Bash\(npm run lint\)/);
  assert.deepEqual(key(type(own.state, "/allow clear"), "enter").state.allowed.claude, []);
  assert.match(said(key(type(withClaude(), "/allow 3"), "enter").state), /Nothing was refused in the last turn/);
});

test("a command's flags are offered from its own --help, and a line typed as in the terminal runs as the command", () => {
  const help = [
    "Usage: doctrina status [--json] [--view <name>]",
    "",
    "Options:",
    "  --json                  Emit the snapshot as JSON",
    "  --view <name>           One view of the project",
    "  --since=REF             Only what changed since REF",
  ].join("\n");
  assert.deepEqual(parseHelpFlags(help), [
    { flag: "--json", about: "Emit the snapshot as JSON" },
    { flag: "--view", about: "<name>  One view of the project" },
    { flag: "--since", about: "=REF  Only what changed since REF" },
    { flag: "--help", about: "what the command does and every flag it takes" },
  ]);

  let s = initialState();
  const asked = pressKey(type(s, "/status "), { name: "char", text: "-" });
  assert.deepEqual(asked.effects, [{ type: "flags", command: "status" }], "the flags are read once, when a flag is being typed");
  s = asked.state;
  assert.equal(s.flags.status, "loading");
  assert.equal(pressKey(s, { name: "char", text: "-" }).effects.length, 0, "not read twice");
  s = flagsLoaded(s, "status", parseHelpFlags(help));
  s = type(s, "-j");
  const palette = paletteOf(s);
  assert.equal(palette?.kind, "flag");
  assert.deepEqual(palette?.items.map((i) => i.value), ["--json"]);
  s = key(s, "tab").state;
  assert.equal(s.input.join(""), "/status --json ");

  for (const [line, argv] of [["doctrina status --json", ["status", "--json"]], ["--version", ["--version"]], ["doctrina", ["--help"]]]) {
    const ran = key(type(initialState(), line), "enter");
    const run = /** @type {any} */ (ran.effects.find((e) => e.type === "run"));
    if (line === "doctrina") {
      assert.match(said(ran.state), /Type a request in your own words/, "doctrina alone is the help");
      continue;
    }
    assert.deepEqual(run?.argv, argv, line);
    assert.equal(ran.state.transcript.find((e) => e.kind === "user")?.text, line, "the line is shown as it was typed");
  }
  const request = key(type(withClaude(), "- fix the login"), "enter");
  assert.deepEqual(request.effects.map((e) => e.type), ["ask"], "a request that starts with a dash is still a request");
});
