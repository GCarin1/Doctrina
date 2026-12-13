// @ts-check
// Change 0395: the approval of a high-risk change hung on one header anyone
// could edit. `spec set --risk normal` by the agent, or a hand edit, let the
// change out of its approval with nothing on the record.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { approvalState, riskOf } from "../src/lib/risk-approval.js";
import { hookDecision } from "../src/lib/secret-guard.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "riskdown-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  const commit = () => {
    spawnSync("git", ["add", "-A"], { cwd: dir });
    const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", "x"], { cwd: dir, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
  };
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["spec", "new", "auth"]);
  run(["spec", "set", "auth", "--risk", "high"]);
  run(["work", "--capability", "auth", "harden login", "--id", "0001-login", "--quiet"]);
  const spec = path.join(dir, ".doctrina", "specs", "auth", "spec.md");
  const ch = path.join(dir, ".doctrina", "changes", "0001-login");
  return { dir, run, commit, spec, ch };
}

test("off a terminal a risk goes up and never down", () => {
  const p = project();
  try {
    const before = readFileSync(p.spec, "utf8");
    const r = p.run(["spec", "set", "auth", "--risk", "normal", "--bump", "patch"]);
    assert.equal(r.status, 3);
    assert.match(r.stderr, /auth is Risk: high, and lowering it is a person's decision.*nothing was written/);
    assert.equal(readFileSync(p.spec, "utf8"), before, "not even the bump");
    assert.equal(p.run(["spec", "set", "auth", "--risk", "high"]).status, 0);
    p.run(["spec", "new", "billing"]);
    assert.equal(p.run(["spec", "set", "billing", "--risk", "normal"]).status, 0, "normal over normal lowers nothing");
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("a header edited by hand lifts no approval until it is committed", () => {
  const p = project();
  try {
    p.commit();
    writeFileSync(p.spec, readFileSync(p.spec, "utf8").replace("**Risk:** high", "**Risk:** normal"));
    assert.equal(riskOf(p.dir, "auth"), "high", "the committed spec still counts");
    assert.equal(approvalState(p.dir, p.ch).needed, true);
    assert.match(p.run(["change", "check", "0001-login"]).stdout, /\[approval\]/);
    p.commit();
    assert.equal(riskOf(p.dir, "auth"), "normal");
    assert.equal(approvalState(p.dir, p.ch).needed, false);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("the hook denies the agent's --risk normal and asks before an edit that takes the header out", () => {
  const p = project();
  try {
    const bash = (/** @type {string} */ command) => hookDecision(p.dir, { tool_name: "Bash", tool_input: { command } }).decision;
    assert.equal(bash("doctrina spec set auth --risk normal"), "deny");
    assert.equal(bash("npx doctrina spec set auth --bump minor --risk=normal"), "deny");
    assert.equal(bash("doctrina spec set auth --risk high"), "allow");
    const file_path = ".doctrina/specs/auth/spec.md";
    const text = readFileSync(p.spec, "utf8");
    const tool = (/** @type {string} */ tool_name, /** @type {any} */ input) => hookDecision(p.dir, { tool_name, tool_input: { file_path, ...input } }).decision;
    assert.equal(tool("Edit", { old_string: "**Risk:** high", new_string: "**Risk:** normal" }), "ask");
    assert.equal(tool("Edit", { old_string: "**Risk:** high\n", new_string: "" }), "ask");
    assert.equal(tool("Write", { content: text.replace("**Risk:** high", "**Risk:** normal") }), "ask");
    assert.equal(tool("Write", { content: text + "\nmore\n" }), "allow");
    assert.equal(tool("Edit", { old_string: "## Purpose", new_string: "## Purpose\n" }), "allow");
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("in a terminal a person lowers it (linux, through script)", { skip: process.platform !== "linux" || !existsSync("/usr/bin/script") }, () => {
  const p = project();
  try {
    const r = spawnSync("script", ["-qec", `${JSON.stringify(process.execPath)} ${JSON.stringify(cliEntry)} spec set auth --risk normal`, "/dev/null"], { cwd: p.dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
    assert.match(readFileSync(p.spec, "utf8"), /^\*\*Risk:\*\* normal$/m, r.stdout);
    assert.match(r.stdout, /still needs its approval until this spec is committed/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
