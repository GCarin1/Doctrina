// @ts-check
// Change 0269: three defects a person found using Doctrina in a project —
// the IDE hooks called a `doctrina` that a local install does not put on the
// PATH, the console's verify gate showed the check count with every check
// failing, and coverage took any existing file as the proof of a criterion.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { doctrinaRunner, hookRunnerProblem, retireDoctrinaHooks } from "../src/lib/adapters.js";
import { recordRun, verifyFingerprint } from "../src/lib/verify-cache.js";
import { verifyGate } from "../src/lib/console-state.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");

function project(name = "p") {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0269-"));
  const root = path.join(dir, name);
  mkdirSync(root);
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, "home") };
  delete env.FORCE_COLOR;
  const run = (/** @type {string[]} */ args, cwd = root) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
  spawnSync("git", ["init", "-q"], { cwd: root });
  spawnSync("git", ["config", "user.email", "t@example.com"], { cwd: root });
  spawnSync("git", ["config", "user.name", "t"], { cwd: root });
  run(["init", "--non-interactive", "--project-name", name]);
  return { dir, root, env, run, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("a hook runs the doctrina the project has: global by name, the project's through npx, npx's cache by version", () => {
  const root = "/work/app";
  assert.equal(doctrinaRunner(root, { pkgDir: "/usr/lib/node_modules/doctrina-cli", version: "0.22.2" }), "doctrina");
  assert.equal(doctrinaRunner(root, { pkgDir: "/work/app/node_modules/doctrina-cli", version: "0.22.2" }), "npx --no-install doctrina");
  assert.equal(doctrinaRunner(root, { pkgDir: "/home/u/.npm/_npx/1a2b/node_modules/doctrina-cli", version: "0.22.2" }), "npx --yes doctrina-cli@0.22.2");
  assert.equal(doctrinaRunner(root, { pkgDir: "/work/application/node_modules/doctrina-cli", version: "0.22.2" }), "doctrina", "a sibling folder is not this project");
});

test("reinstalling an adapter replaces an earlier Doctrina hook, keeps the person's own, and says when the primer does not run", () => {
  const ours = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "npx --no-install doctrina prime --hook claude 2>/dev/null || echo x" }] }] } };
  const theirs = { model: "opus", hooks: { SessionStart: [
    { hooks: [{ type: "command", command: "doctrina prime --hook claude 2>/dev/null || true" }] },
    { hooks: [{ type: "command", command: "./my-own-hook.sh" }] },
  ] } };
  assert.deepEqual(retireDoctrinaHooks(theirs, ours), { model: "opus", hooks: { SessionStart: [{ hooks: [{ type: "command", command: "./my-own-hook.sh" }] }] } });
  assert.deepEqual(retireDoctrinaHooks(ours, ours), ours, "the current hook stays");

  const p = project();
  try {
    mkdirSync(path.join(p.root, ".claude"), { recursive: true });
    writeFileSync(path.join(p.root, ".claude", "settings.json"), JSON.stringify(theirs, null, 2));
    const r = p.run(["adapter", "add", "claude"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const settings = JSON.parse(readFileSync(path.join(p.root, ".claude", "settings.json"), "utf8"));
    const starts = settings.hooks.SessionStart.flatMap((/** @type {any} */ g) => g.hooks.map((/** @type {any} */ h) => h.command));
    assert.equal(starts.filter((/** @type {string} */ c) => /prime --hook claude/.test(c)).length, 1, `one primer, not two: ${JSON.stringify(starts)}`);
    assert.ok(starts.includes("./my-own-hook.sh"), "the person's hook is kept");
    assert.equal(settings.model, "opus");
    const primer = starts.find((/** @type {string} */ c) => /prime --hook claude/.test(c));
    assert.match(primer, /\|\| echo 'Doctrina: the session primer did not run/, "a failed primer is said, not swallowed");
    if (process.platform !== "win32") {
      // Run the hook as Claude Code would, with no doctrina to be found.
      const out = spawnSync("sh", ["-c", primer], { cwd: p.root, encoding: "utf8", env: { PATH: "/usr/bin:/bin" } });
      assert.equal(out.status, 0, "the session still starts");
      assert.match(out.stdout, /the session primer did not run/);
    }
  } finally {
    p.done();
  }
});

test("doctor names a hook that would not run here", () => {
  const p = project();
  try {
    mkdirSync(path.join(p.root, ".claude"), { recursive: true });
    const settings = (/** @type {string} */ command) => writeFileSync(path.join(p.root, ".claude", "settings.json"), JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: "command", command }] }] } }));
    settings("npx --no-install doctrina prime --hook claude 2>/dev/null || true");
    assert.match(String(hookRunnerProblem(p.root, () => true)), /node_modules has no doctrina/);
    mkdirSync(path.join(p.root, "node_modules", ".bin"), { recursive: true });
    writeFileSync(path.join(p.root, "node_modules", ".bin", "doctrina"), "");
    assert.equal(hookRunnerProblem(p.root, () => false), null, "the project's own doctrina runs it");
    settings("doctrina prime --hook claude 2>/dev/null || true");
    assert.match(String(hookRunnerProblem(p.root, () => false)), /no doctrina is on the PATH — the hook does nothing/);
    assert.equal(hookRunnerProblem(p.root, () => true), null);
  } finally {
    p.done();
  }
});

test("the console's verify gate is the last run's result, not the number of checks", () => {
  const p = project();
  try {
    const config = JSON.stringify({ checks: [{ name: "test", run: "node -e \"process.exit(1)\"" }, { name: "lint", run: "node -e \"\"" }] });
    writeFileSync(path.join(p.root, ".doctrina", "verify.json"), config);
    const verify = { configured: true, invalid: false, checks: 2 };
    assert.deepEqual(verifyGate(p.root, verify), { id: "verify", state: "off", text: "not run · 2 checks" });

    // A real run that fails is what the gate shows.
    assert.equal(p.run(["verify"]).status, 1);
    const failed = verifyGate(p.root, verify);
    assert.equal(failed.state, "fail");
    assert.match(failed.text, /^failed: test/);
    const panel = JSON.parse(p.run(["ui", "--json"]).stdout);
    assert.equal(panel.gates.find((/** @type {any} */ g) => g.id === "verify").state, "fail", "and the console reads it");

    // Green on this code, then the code moves.
    const fingerprint = verifyFingerprint(p.root, config);
    recordRun(p.root, { fingerprint, ok: true, passed: 2, total: 2, failed: [] });
    assert.deepEqual(verifyGate(p.root, verify), { id: "verify", state: "ok", text: "2/2" });
    writeFileSync(path.join(p.root, "app.js"), "console.log(1)\n");
    assert.deepEqual(verifyGate(p.root, verify), { id: "verify", state: "warn", text: "2/2 · changed since" });
  } finally {
    p.done();
  }
});

test("a [verified] criterion is proven by a test or a verify check; reading a file is [inspected], counted apart", () => {
  const p = project();
  try {
    writeFileSync(path.join(p.root, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "docs", run: "node scripts/check.js" }] }));
    mkdirSync(path.join(p.root, "scripts"));
    writeFileSync(path.join(p.root, "scripts", "check.js"), "");
    mkdirSync(path.join(p.root, "test"));
    writeFileSync(path.join(p.root, "test", "auth.test.js"), "test('x', () => {});\n");
    p.run(["spec", "new", "auth"]);
    const specPath = path.join(p.root, ".doctrina", "specs", "auth", "spec.md");
    const withCriteria = (/** @type {string[]} */ lines) => {
      const text = readFileSync(specPath, "utf8");
      writeFileSync(specPath, text.replace(/(## Acceptance criteria[\s\S]*?\n)\d+\.[\s\S]*?(\n## |\s*$)/, (_m, head, tail) => `${head}\n${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}\n${tail}`));
    };
    withCriteria(["[verified] the rules are written — verified by `AGENTS.md`."]);
    let r = p.run(["coverage", "--strict"]);
    assert.equal(r.status, 1, "a file that is not a test proves no [verified] criterion");
    assert.match(r.stdout, /verified by no test: `AGENTS.md` is not a test/);

    withCriteria([
      "[inspected] the rules are written — verified by `AGENTS.md`.",
      "[verified] login works — verified by `test/auth.test.js`.",
      "[verified] the docs hold — verified by `scripts/check.js`.",
      "[verified] the docs hold — verified by `verify:docs`.",
    ]);
    r = p.run(["coverage", "--strict"]);
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /4\/4 criteria {2}\(1 inspected\)/);
    const json = JSON.parse(p.run(["coverage", "--json"]).stdout);
    assert.equal(json.summary.inspected, 1);
    assert.equal(p.run(["spec", "set", "auth", "--criterion", "2:inspected"]).status, 0, "inspected is a mark the CLI writes");
  } finally {
    p.done();
  }
});
