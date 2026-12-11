// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { toolArgv, toolList } from "../src/lib/mcp.js";
import { aliasRefs } from "../src/lib/workspaces.js";
import { parsePins, upsertPin } from "../src/lib/pins.js";

// THE TREE IS READ THROUGH TOOLS (change 0204).
//
// An agent reads the tree through read-only MCP tools; artifacts cite a
// sibling repository by alias and `validate` holds the citations; a contract
// pins the files it was written against; a task's tier names a model; and
// the primer speaks briefly when asked to, or gives a first-session tour.

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");

function runCli(args, cwd, input) {
  return spawnSync(process.execPath, [cliEntry, ...args], {
    cwd, encoding: "utf8", input, env: { ...process.env, NO_COLOR: "1" },
  });
}

function project() {
  const root = mkdtempSync(path.join(os.tmpdir(), "doctrina-tools-"));
  const dir = path.join(root, "app");
  mkdirSync(dir);
  assert.equal(runCli(["init", "--non-interactive", "--project-name", "Acme"], dir).status, 0);
  return { root, dir };
}

function setConfig(dir, extra) {
  const p = path.join(dir, ".doctrina", "config.json");
  let cfg = {};
  try { cfg = JSON.parse(readFileSync(p, "utf8")); } catch { /* none yet */ }
  writeFileSync(p, JSON.stringify({ ...cfg, ...extra }));
}

test("the MCP server initializes, lists read-only tools, runs one, and refuses a flag smuggled as a value", () => {
  const { root, dir } = project();
  try {
    const lines = [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "doctrina_status", arguments: {} } },
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "doctrina_show", arguments: { ref: "--write" } } },
      { jsonrpc: "2.0", id: 5, method: "no/such" },
    ].map((m) => JSON.stringify(m)).join("\n") + "\n";
    const r = runCli(["mcp"], dir, lines);
    assert.equal(r.status, 0, r.stderr);
    const out = r.stdout.trim().split("\n").map((l) => JSON.parse(l));
    assert.deepEqual(out.map((m) => m.id), [1, 2, 3, 4, 5], "a notification gets no answer");
    assert.equal(out[0].result.serverInfo.name, "doctrina");
    const names = out[1].result.tools.map((t) => t.name);
    assert.ok(names.includes("doctrina_prime") && names.includes("doctrina_guard_check"));
    assert.ok(!names.some((n) => /approve|unblock|waive|apply|archive|close|new/.test(n)), "nothing that writes is exposed");
    assert.match(out[2].result.content[0].text, /\[exit 0\]$/);
    assert.equal(out[3].result.isError, true);
    assert.equal(out[4].error.code, -32601);
    assert.equal(runCli(["mcp"], root, "").status, 3, "outside a project it is a precondition");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("tool arguments are checked: required, known, and never a flag", () => {
  assert.ok(toolList().length >= 10);
  assert.deepEqual(toolArgv("doctrina_guard_check", { path: "src/a.js", write: true }).argv, ["guard", "check", "src/a.js", "--write"]);
  assert.match(toolArgv("doctrina_show", {}).error ?? "", /required/);
  assert.match(toolArgv("doctrina_show", { ref: "x", extra: 1 }).error ?? "", /unknown argument/);
  assert.match(toolArgv("nope", {}).error ?? "", /unknown tool/);
  assert.deepEqual(toolArgv("doctrina_guard_scan_text", { text: "-- a dash is fine in text" }).argv?.slice(0, 3), ["guard", "scan", "--text"]);
});

test("validate holds workspace references, and warns when the workspace is not on this machine", () => {
  const { root, dir } = project();
  try {
    mkdirSync(path.join(root, "norms", "backend"), { recursive: true });
    writeFileSync(path.join(root, "norms", "backend", "errors.md"), "# errors\n");
    setConfig(dir, { workspaces: { norms: "../norms", gone: "../not-cloned" } });
    const product = path.join(dir, ".doctrina", "product.md");
    writeFileSync(product, readFileSync(product, "utf8") + "\nSee norms:/backend/errors.md and gone:/x.md.\n");
    assert.equal(runCli(["validate"], dir).status, 0);
    assert.match(runCli(["validate"], dir).stdout + runCli(["validate"], dir).stderr, /workspace "gone" points to \.\.\/not-cloned/);
    writeFileSync(product, readFileSync(product, "utf8") + "\nAnd norms:/backend/missing.md.\n");
    const r = runCli(["validate"], dir);
    assert.equal(r.status, 1);
    assert.match(r.stdout + r.stderr, /cites norms:\/backend\/missing\.md, which does not exist/);
    assert.deepEqual(aliasRefs("https://x.y and norms:/a.md.", ["norms"]).map((x) => x.rel), ["a.md"], "only declared aliases, trailing punctuation dropped");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("contract pin records a sha256, and check fails once the pinned file changes", () => {
  const { root, dir } = project();
  try {
    mkdirSync(path.join(root, "api"));
    writeFileSync(path.join(root, "api", "openapi.yaml"), "openapi: 3.1.0\n");
    setConfig(dir, { workspaces: { api: "../api" } });
    assert.equal(runCli(["contract", "new", "system"], dir).status, 0);
    assert.equal(runCli(["contract", "pin", "system", "api:/openapi.yaml"], dir).status, 0);
    const text = readFileSync(path.join(dir, ".doctrina", "contracts", "system.md"), "utf8");
    assert.equal(parsePins(text).length, 1);
    assert.equal(runCli(["contract", "check", "system"], dir).status, 0);
    writeFileSync(path.join(root, "api", "openapi.yaml"), "openapi: 3.1.0\npaths: {}\n");
    const r = runCli(["contract", "check", "system"], dir);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /pinned file api:\/openapi\.yaml changed since it was pinned/);
    assert.equal(runCli(["contract", "pin", "system", "api:/openapi.yaml"], dir).status, 0, "re-pinning after review");
    assert.equal(parsePins(readFileSync(path.join(dir, ".doctrina", "contracts", "system.md"), "utf8")).length, 1, "a re-pin replaces its line");
    assert.equal(runCli(["contract", "check", "system"], dir).status, 0);
    assert.equal(runCli(["contract", "pin", "system", "api:/nope.yaml"], dir).status, 2);
    assert.equal(runCli(["contract", "pin", "ghost", "api:/openapi.yaml"], dir).status, 2);
    assert.match(upsertPin("# C\n", "a.txt", "0".repeat(64), "2026-01-01"), /## Pins\n\n- `a\.txt` sha256:0{64} \(2026-01-01\)\n$/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("change next names the model a task's tier maps to; a malformed models.json fails validate", () => {
  const { root, dir } = project();
  try {
    assert.equal(runCli(["change", "new", "0001-export", "Export"], dir).status, 0);
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-export", "tasks.md"),
      "# Tasks — Change 0001-export\n\n- [ ] T1 Design the format {kind: code; tier: t1}\n");
    writeFileSync(path.join(dir, ".doctrina", "models.json"), JSON.stringify({ tiers: { t1: "deep-model", t3: "quick-model" } }));
    const r = runCli(["change", "next", "0001-export"], dir);
    assert.match(r.stdout, /model\s+deep-model/);
    writeFileSync(path.join(dir, ".doctrina", "models.json"), JSON.stringify({ tiers: ["t1"] }));
    const v = runCli(["validate"], dir);
    assert.equal(v.status, 1);
    assert.match(v.stdout + v.stderr, /models\.json needs "tiers"/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("voice brief trims the primer, and --tour walks every live command", () => {
  const { root, dir } = project();
  try {
    const guided = runCli(["prime"], dir).stdout;
    assert.match(guided, /Read deeper:/);
    setConfig(dir, { voice: "brief" });
    const brief = runCli(["prime"], dir).stdout;
    assert.doesNotMatch(brief, /Read deeper:/);
    assert.ok(brief.split("\n").length < guided.split("\n").length);
    const tour = runCli(["prime", "--tour"], dir);
    assert.equal(tour.status, 0);
    for (const moment of ["Bootstrap", "Orient", "Change", "Gate", "Maintain"]) assert.match(tour.stdout, new RegExp(`^${moment}$`, "m"));
    assert.match(tour.stdout, /doctrina guard/);
    assert.doesNotMatch(tour.stdout, /doctrina analyze|doctrina report/, "deprecated names are not toured");
    assert.match(tour.stdout, /Start here: no capability spec yet — `doctrina intake/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
