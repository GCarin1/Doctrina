// @ts-check
// Change 0354: the guard's known gaps, closed. Every case below was
// reproduced in a test project before the fix: a PowerShell read of .env
// passed (the hook was not called for that tool), a Grep over .env handed
// its lines to the model, a new project's own contract failed the secrets
// check `verify --init` seeds, `validate` called the `guard` key ignored
// (inviting a person to delete a working configuration), and an adapter
// installed before the guard shipped carried no hook while nothing said so.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { CLAUDE_HOOK_MATCHER, hookDecision } from "../src/lib/secret-guard.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");
const repoRoot = path.resolve(here, "..", "..", "..");

const call = (/** @type {string} */ root, /** @type {string} */ tool, /** @type {Record<string, string>} */ input) =>
  hookDecision(root, { tool_name: tool, tool_input: input }, { home: path.join(root, "home") }).allow;

test("the hook reads PowerShell, Grep and Glob: a .env read by any of them is denied, ordinary searches pass", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "guard-gaps-"));
  try {
    assert.equal(call(root, "PowerShell", { command: "Get-Content .\\.env" }), false, "PowerShell path with a backslash");
    assert.equal(call(root, "PowerShell", { command: "Get-Content -Path:.env" }), false, "PowerShell parameter:value");
    assert.equal(call(root, "PowerShell", { command: "Get-ChildItem src" }), true);
    assert.equal(call(root, "Grep", { pattern: "KEY", path: ".env" }), false, "a search in .env");
    assert.equal(call(root, "Grep", { pattern: "KEY", glob: ".env*" }), false, "a search filtered to .env");
    assert.equal(call(root, "Grep", { pattern: "KEY", path: "config/.env.local" }), false);
    assert.equal(call(root, "Grep", { pattern: "KEY", glob: "*.js" }), true);
    assert.equal(call(root, "Grep", { pattern: "KEY", path: "src" }), true);
    assert.equal(call(root, "Glob", { pattern: "**/*.pem" }), false, "a listing of key files");
    assert.equal(call(root, "Glob", { pattern: "**/*" }), true, "a glob with no literal name lists the tree");
    assert.equal(call(root, "Glob", { pattern: "**/.env.example" }), true, "the example file is exempt");
    assert.equal(call(root, "Bash", { command: "ls *" }), true, "a shell * skips dotfiles");
    assert.equal(call(root, "Bash", { command: "cat .e*" }), false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("the claude adapter's matcher names every tool the hook guards", () => {
  const settings = JSON.parse(readFileSync(path.join(repoRoot, ".doctrina", "templates", "adapters", "claude", ".claude", "settings.json.template"), "utf8").replaceAll("{{DOCTRINA_RUN}}", "doctrina"));
  const guarded = settings.hooks.PreToolUse.find((/** @type {any} */ g) => JSON.stringify(g).includes("guard hook"));
  assert.equal(guarded.matcher, CLAUDE_HOOK_MATCHER);
  for (const tool of ["PowerShell", "Grep", "Glob", "Bash", "Read"]) assert.ok(CLAUDE_HOOK_MATCHER.split("|").includes(tool), tool);
});

test("a new project is green end to end: init, contract new, verify --init, guard scan; the guard key is a known one", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "guard-e2e-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    assert.equal(run(["init", "--non-interactive", "--project-name", "p", "--agent", "claude"]).status, 0);
    assert.equal(run(["contract", "new", "env"]).status, 0);
    assert.equal(run(["verify", "--init"]).status, 0);
    const scan = run(["guard", "scan"]);
    assert.equal(scan.status, 0, scan.stdout + scan.stderr);
    assert.doesNotMatch(scan.stdout, /url-credentials/);

    const cfgPath = path.join(dir, ".doctrina", "config.json");
    const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
    writeFileSync(cfgPath, JSON.stringify({ ...cfg, guard: { zones: ["secrets/**"] } }, null, 2));
    const validate = run(["validate"]);
    assert.doesNotMatch(validate.stdout + validate.stderr, /unknown key "guard"/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("doctor names an adapter without the guard; upgrade --write merges the hook in and keeps the person's own hooks", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "guard-upgrade-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    assert.equal(run(["init", "--non-interactive", "--project-name", "p", "--agent", "claude"]).status, 0);
    const file = path.join(dir, ".claude", "settings.json");
    // As an adapter installed before the guard shipped, plus a hook of the person's own.
    const old = JSON.parse(readFileSync(file, "utf8"));
    delete old.hooks.PreToolUse;
    old.hooks.Stop = [{ hooks: [{ type: "command", command: "echo mine" }] }];
    writeFileSync(file, JSON.stringify(old, null, 2));

    const before = run(["doctor"]);
    assert.match(before.stdout, /guard\s+\.claude\/settings\.json has the Doctrina hooks but not the secret guard/);
    assert.match(before.stdout, /doctrina upgrade --write/);
    assert.match(run(["upgrade"]).stdout, /would\s+add the secret-guard hook in \.claude\/settings\.json/);

    assert.equal(run(["upgrade", "--write"]).status, 0);
    const after = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(after.hooks.PreToolUse[0].matcher, CLAUDE_HOOK_MATCHER);
    assert.match(JSON.stringify(after.hooks.PreToolUse), /guard hook --agent claude/);
    assert.deepEqual(after.hooks.Stop, old.hooks.Stop, "the person's own hook stays");
    assert.deepEqual(after.hooks.SessionStart, old.hooks.SessionStart, "the primer is kept as it was, not doubled");
    assert.doesNotMatch(run(["doctor"]).stdout, /\bguard\s+\.claude/);

    // A guard on fewer tools than this CLI guards is named and widened.
    after.hooks.PreToolUse[0].matcher = "Read|Bash";
    writeFileSync(file, JSON.stringify(after, null, 2));
    assert.match(run(["doctor"]).stdout, /fewer tools than it guards — .*PowerShell/);
    run(["upgrade", "--write"]);
    const widened = JSON.parse(readFileSync(file, "utf8")).hooks.PreToolUse[0].matcher.split("|");
    for (const t of CLAUDE_HOOK_MATCHER.split("|")) assert.ok(widened.includes(t), t);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
