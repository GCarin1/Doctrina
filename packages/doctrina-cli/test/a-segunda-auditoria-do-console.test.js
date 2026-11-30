// @ts-check
// Change 0267: the second audit of the console — a request that starts with
// the word "doctrina", and a long conversation that must keep the frame fast.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initialState, pressKey } from "../src/lib/console-model.js";
import { conversationLines, transcriptLines } from "../src/lib/console-view.js";
import { consolePrefs, saveConsolePrefs } from "../src/lib/console-prefs.js";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const type = (/** @type {any} */ s, /** @type {string} */ text) => pressKey(s, { name: "char", text }).state;
const key = (/** @type {any} */ s, /** @type {string} */ name) => pressKey(s, /** @type {any} */ ({ name }));
const claude = () => initialState({
  agents: [{ id: "claude", label: "Claude Code", file: "/bin/claude", exercised: true }],
  catalog: [{ id: "claude", label: "Claude Code", file: "/bin/claude", bins: ["claude"], exercised: true, about: "", models: [], listing: "", takesModel: true, custom: false, allows: true }],
});

test("a request that starts with the word doctrina stays a request; doctrina and a command or flag is the command", () => {
  const asked = key(type(claude(), "doctrina me ajude a criar o login com google"), "enter");
  assert.deepEqual(asked.effects.map((e) => e.type), ["ask"], "it went to the agent, not to a command /me");
  for (const [line, argv] of [["doctrina next", ["next"]], ["doctrina status --json", ["status", "--json"]], ["doctrina --version", ["--version"]]]) {
    const ran = key(type(claude(), line), "enter");
    assert.deepEqual(/** @type {any} */ (ran.effects.find((e) => e.type === "run"))?.argv, argv, line);
  }
  assert.match(key(type(claude(), "doctrina"), "enter").state.transcript.map((e) => e.text).join("\n"), /Type a request in your own words/);
});

test("the lines kept between frames are the lines drawn from scratch, whatever was appended", () => {
  // A fixed sequence of every kind of entry, appended one at a time as the
  // console does, compared after each append with a drawing from nothing.
  /** @type {import("../src/lib/console-model.js").Entry[]} */
  const pool = [
    { kind: "banner", text: "" }, { kind: "blank", text: "" }, { kind: "user", text: "open the change" },
    { kind: "out", text: "A paragraph the CLI wrapped at seventy-two columns, long enough to need the" },
    { kind: "out", text: "next line joined back onto it before the console wraps it again." },
    { kind: "out", text: "7. A list item that runs past the width of the conversation column here" },
    { kind: "out", text: "   and goes on under its text." },
    { kind: "ok", text: "0.1s" }, { kind: "blank", text: "" },
    { kind: "agent", text: "## Done\n\nI ran `doctrina next`:\n\n```\ndoctrina close 0001\n```\n- one\n- two" },
    { kind: "tool", text: "Bash  npm test" }, { kind: "note", text: "refused  1  Bash(npm test)" },
    { kind: "err", text: "boom" }, { kind: "fail", text: "exit 1 · 0.2s" }, { kind: "peer", text: "loja  asked: run the tests" },
    { kind: "quote", text: "a report\nin two lines" },
  ];
  let seed = 7;
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
  for (const width of [60, 91]) {
    /** @type {any[]} */
    let transcript = [];
    for (let i = 0; i < 120; i++) {
      transcript = [...transcript, { ...pool[next() % pool.length] }];
      const kept = conversationLines(transcript, width, "project");
      const fresh = transcriptLines(transcript, width, "project");
      assert.deepEqual(kept, fresh, `after ${i + 1} entries at ${width} columns`);
    }
    // A cleared conversation, and another width, start over.
    assert.deepEqual(conversationLines([], width, "project"), []);
  }
});

test("a long conversation draws in a few milliseconds a frame", () => {
  /** @type {any[]} */
  let transcript = Array.from({ length: 20000 }, (_, i) => ({ kind: i % 3 ? "out" : "agent", text: `line ${i} of a text long enough to wrap in the conversation column of the console` }));
  conversationLines(transcript, 100, "project");
  const start = performance.now();
  for (let k = 0; k < 20; k++) {
    transcript = [...transcript, { kind: "tool", text: `Bash  ls ${k}` }];
    conversationLines(transcript, 100, "project");
  }
  const perFrame = (performance.now() - start) / 20;
  // Drawn from nothing, 20,000 entries took ~186 ms a frame.
  assert.ok(perFrame < 40, `${perFrame.toFixed(1)} ms a frame`);
});

test("two consoles open in one directory keep each other's choices", () => {
  const home = mkdtempSync(path.join(os.tmpdir(), "doctrina-prefs-"));
  try {
    const env = { DOCTRINA_HOME: home };
    const a = consolePrefs("/x", env);
    const b = consolePrefs("/x", env);
    // A approves a call; B, opened before it, then chooses a model.
    const savedA = saveConsolePrefs("/x", { ...a, allowed: { claude: ["Bash(npm test)"] } }, env, a);
    assert.ok(savedA);
    const savedB = saveConsolePrefs("/x", { ...b, models: { claude: "opus" } }, env, b);
    assert.deepEqual(consolePrefs("/x", env), { agent: null, models: { claude: "opus" }, allowed: { claude: ["Bash(npm test)"] } }, "B's model did not wipe A's approval");
    assert.ok(savedB && savedB.allowed?.claude?.includes("Bash(npm test)"), "B learns of A's approval from its save");
    // What a console removes is removed, and only that.
    saveConsolePrefs("/x", { agent: null, models: {}, allowed: { claude: ["Bash(npm test)"] } }, env, /** @type {any} */ (savedB));
    assert.deepEqual(consolePrefs("/x", env).models, {}, "/model default is kept as a removal");
    assert.deepEqual(consolePrefs("/x", env).allowed, { claude: ["Bash(npm test)"] });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
