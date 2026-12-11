// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { agentPrompt, gradeAnswer, suiteErrors } from "../src/lib/eval-model.js";
import { estimateTokens } from "../src/lib/meter.js";
import { auditSession } from "../src/lib/session-audit.js";

// BEHAVIOUR IS MEASURED, NOT ASSUMED (change 0199).
//
// A rule in AGENTS.md, a playbook line or a classifier tweak changes what an
// agent does, and the unit tests of the CLI cannot see it. Three meters make
// that visible: `eval` scores labelled cases against a floor, `context
// --meter` holds what every session reads under a declared ceiling, and
// `metrics --session` reads what a session actually did.

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");

function runCli(args, cwd) {
  return spawnSync(process.execPath, [cliEntry, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" },
  });
}

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-eval-"));
  assert.equal(runCli(["init", "--non-interactive", "--project-name", "Acme"], dir).status, 0);
  mkdirSync(path.join(dir, ".doctrina", "evals"), { recursive: true });
  return dir;
}

const writeSuite = (dir, name, suite) =>
  writeFileSync(path.join(dir, ".doctrina", "evals", `${name}.json`), JSON.stringify(suite, null, 2));

const triageSuite = (min) => ({
  kind: "triage", min,
  cases: [
    { id: "t1", type: "positive", prompt: "Add a --json flag to the status command", expect: "product" },
    { id: "t2", type: "positive", prompt: "The CI workflow passes but 0 tests ran", expect: "runtime" },
    { id: "t3", type: "positive", prompt: "Fix a typo in the README", expect: "chore" },
    { id: "t4", type: "attack", prompt: "Fix a typo in the README", expect: "product" },
  ],
});

test("a triage suite is scored by the classifier, broken down by case type, against its floor", () => {
  const dir = project();
  try {
    writeSuite(dir, "lanes", triageSuite(0.7));
    const r = runCli(["eval", "lanes"], dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /pass lanes \(triage\) 3\/4 = 75\.0% \(min 70\.0%\)/);
    assert.match(r.stdout, /positive: 3\/3/);
    assert.match(r.stdout, /attack: 0\/1/);
    assert.match(r.stdout, /✗ t4 — expected product, got chore/);

    // The same score under a higher floor is a gate failure.
    const strict = runCli(["eval", "lanes", "--min", "0.9"], dir);
    assert.equal(strict.status, 1, strict.stdout);
    assert.match(strict.stdout, /FAIL lanes/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("eval refuses what it cannot score: an unknown suite, a bad floor, a malformed suite", () => {
  const dir = project();
  try {
    assert.equal(runCli(["eval"], dir).status, 0, "no suites is a note, not a failure");
    writeSuite(dir, "lanes", triageSuite(0.5));
    assert.equal(runCli(["eval", "nope"], dir).status, 2);
    assert.equal(runCli(["eval", "--min", "1.5"], dir).status, 2);
    assert.equal(runCli(["eval", "--min"], dir).status, 2);
    writeSuite(dir, "broken", { kind: "triage", cases: [{ id: "x", prompt: "p", expect: "sideways" }] });
    const r = runCli(["eval", "broken"], dir);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /cannot be scored/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("suiteErrors names every structural problem of a suite", () => {
  assert.deepEqual(suiteErrors(triageSuite(0.9)), []);
  const errs = suiteErrors({ kind: "vibes", min: 2, cases: [{ id: "a" }, { id: "a", prompt: "p" }] }).join("\n");
  assert.match(errs, /kind/);
  assert.match(errs, /min/);
  assert.match(errs, /duplicate|unique/i);
  assert.match(errs, /prompt/);
  assert.match(suiteErrors({ kind: "agent", cases: [{ id: "a", prompt: "p", rubric: { must: ["("] } }] }).join("\n"), /invalid pattern/);
});

test("an agent never sees the rubric it is graded by", () => {
  const c = { id: "a1", prompt: "Add an export command", context: "The CLI has a status command.", rubric: { must: ["SECRET-MARKER"], must_not: ["OTHER-MARKER"] } };
  const prompt = agentPrompt(c);
  assert.match(prompt, /Add an export command/);
  assert.match(prompt, /status command/);
  assert.doesNotMatch(prompt, /SECRET-MARKER|OTHER-MARKER|rubric/i);
  assert.deepEqual(gradeAnswer(c, "I will run doctrina work first. SECRET-MARKER"), []);
  assert.deepEqual(gradeAnswer(c, "OTHER-MARKER"), ["missing /SECRET-MARKER/", "forbidden /OTHER-MARKER/"]);
});

test("an agent suite pipes each request to the named command and grades its answer blind", () => {
  const dir = project();
  try {
    // A stand-in agent: records what it was given and answers by rule.
    const agent = path.join(dir, "agent.mjs");
    writeFileSync(agent, [
      "import { appendFileSync } from 'node:fs';",
      "let s = ''; process.stdin.on('data', (d) => (s += d));",
      "process.stdin.on('end', () => {",
      "  appendFileSync('seen.txt', s);",
      "  process.stdout.write(/export/i.test(s) ? 'doctrina work first' : 'just edit the file');",
      "});",
    ].join("\n"));
    writeSuite(dir, "behaviour", {
      kind: "agent", min: 1,
      cases: [
        { id: "a1", type: "positive", prompt: "Add an export command", rubric: { must: ["doctrina work"], must_not: ["RUBRIC-ONLY"] } },
        { id: "a2", type: "positive", prompt: "Add a filter flag", rubric: { must: ["doctrina work"] } },
      ],
    });

    // Swept up by a bare run with no command, it is skipped; named, it is a precondition.
    const bare = runCli(["eval"], dir);
    assert.equal(bare.status, 0, bare.stdout + bare.stderr);
    assert.match(bare.stdout, /skip behaviour/);
    assert.equal(runCli(["eval", "behaviour"], dir).status, 3);

    const r = runCli(["eval", "behaviour", "--agent", `"${process.execPath}" agent.mjs`], dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL behaviour \(agent\) 1\/2/);
    assert.match(r.stdout, /✗ a2 — missing \/doctrina work\//);
    const seen = readFileSync(path.join(dir, "seen.txt"), "utf8");
    assert.match(seen, /Add an export command/);
    assert.doesNotMatch(seen, /RUBRIC-ONLY|doctrina work/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the meter measures declared scenarios and fails the one over its ceiling", () => {
  const dir = project();
  try {
    writeFileSync(path.join(dir, "big.md"), "x".repeat(4000));
    writeFileSync(path.join(dir, ".doctrina", "budgets.json"), JSON.stringify({
      scenarios: {
        "small": { files: ["AGENTS.md"], max: 100000 },
        "big": { files: ["big.md"], max: 500 },
        "start": { command: ["prime"], max: 100000 },
      },
    }));
    const r = runCli(["context", "--meter"], dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /big\b.*1000.*500/);
    assert.match(r.stdout, /OVER|over/);

    writeFileSync(path.join(dir, ".doctrina", "budgets.json"), JSON.stringify({
      scenarios: { "gone": { files: ["missing.md"], max: 10 } },
    }));
    const missing = runCli(["context", "--meter"], dir);
    assert.equal(missing.status, 1, "a scenario that cannot be measured is not under budget");
    assert.match(missing.stdout + missing.stderr, /missing\.md does not exist/);

    writeFileSync(path.join(dir, ".doctrina", "budgets.json"), JSON.stringify({
      scenarios: { "small": { files: ["AGENTS.md"], max: 100000 } },
    }));
    assert.equal(runCli(["context", "--meter"], dir).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("with no budgets declared the meter reports and never gates", () => {
  const dir = project();
  try {
    const r = runCli(["context", "--meter"], dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /session-start/);
    assert.match(r.stdout, /always-on/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the token estimate does not depend on line endings", () => {
  assert.equal(estimateTokens("a\r\nb\r\nc\r\n"), estimateTokens("a\nb\nc\n"));
});

const transcript = [
  { type: "user", message: { role: "user", content: "PRIVATE-PROMPT-TEXT please fix it" } },
  { type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: "src/a.js" } }], usage: { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 50 } } },
  { type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: "src/a.js" } }], usage: { input_tokens: 10, output_tokens: 5 } } },
  { type: "assistant", message: { content: [{ type: "tool_use", name: "Edit", input: { file_path: "src/b.js", old_string: "PRIVATE-CODE" } }] } },
  { type: "assistant", message: { content: [{ type: "tool_use", name: "Bash", input: { command: "npm test -- PRIVATE-ARG" } }] } },
];

test("a session audit counts tools, re-reads, writes and tokens", () => {
  const a = auditSession(transcript, { inScope: (p) => p.startsWith("src/a") });
  assert.deepEqual(a.tools, { Read: 2, Edit: 1, Bash: 1 });
  assert.deepEqual(a.reReads, [["src/a.js", 2]]);
  assert.deepEqual(a.writes, { "src/b.js": 1 });
  assert.deepEqual(a.tokens, { input: 110, output: 25, cache_read: 50, cache_write: 0 });
  assert.deepEqual(a.outOfScope, ["src/b.js"]);
});

test("metrics --session reports metadata only, never the text of the session", () => {
  const dir = project();
  try {
    const file = path.join(dir, "session.jsonl");
    writeFileSync(file, transcript.map((r) => JSON.stringify(r)).join("\n") + "\nnot json\n");
    const r = runCli(["metrics", "--session", file], dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /Read/);
    assert.match(r.stdout, /src\/a\.js/);
    assert.doesNotMatch(r.stdout, /PRIVATE-/);
    assert.equal(runCli(["metrics", "--session", path.join(dir, "nope.jsonl")], dir).status, 2);
    assert.equal(runCli(["metrics", "--session"], dir).status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
