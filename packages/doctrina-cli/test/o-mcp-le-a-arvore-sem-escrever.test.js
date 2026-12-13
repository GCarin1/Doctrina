// @ts-check
// Change 0350: `doctrina mcp`, a Model Context Protocol server on stdio, so
// an agent that speaks MCP reads the tree through typed tools instead of
// composing shell lines. Reimplemented from the study branch
// estudo/comparativo-orquestracao (its change 0204) on 0.28: every tool is
// read-only AND says so (`readOnlyHint`, which the branch left out), and no
// argument can become a flag.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { TOOLS, toolArgv, toolList } from "../src/lib/mcp.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("every tool is declared read-only, and an argument never becomes a flag", () => {
  for (const t of toolList()) {
    assert.equal(t.annotations.readOnlyHint, true, t.name);
    assert.equal(t.annotations.destructiveHint, false, t.name);
  }
  assert.match(String(toolArgv("doctrina_show", { ref: "--write" }).error), /must not start with "-"/);
  assert.match(String(toolArgv("doctrina_close", { id: "0001-x" }).error), /unknown tool "doctrina_close" — every tool is read-only/);
  assert.match(String(toolArgv("doctrina_show", {}).error), /"ref" is required/);
  assert.match(String(toolArgv("doctrina_show", { ref: "x", extra: "y" }).error), /unknown argument "extra"/);
  assert.deepEqual(toolArgv("doctrina_context", { capability: "cart", for: "a coupon" }).argv, ["context", "cart", "--for", "a coupon", "--concat"]);
  assert.ok(!Object.keys(TOOLS).some((n) => /close|apply|archive|tick|fill|delta|new|set|init/.test(n)), "no tool name that writes");
});

test("over stdio: initialize, tools/list and a tools/call answer as the CLI does; a notification gets no reply", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0350-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    spawnSync("git", ["init", "-q"], { cwd: dir });
    spawnSync(process.execPath, [cliEntry, "init", "--non-interactive", "--project-name", "p"], { cwd: dir, env });
    spawnSync(process.execPath, [cliEntry, "spec", "new", "cart", "--purpose", "The cart.", "--requirement", "ubiquitous: The system shall total the cart.", "--criterion", "[unverified] the cart totals", "--realizes", "n/a — test"], { cwd: dir, env });
    const child = spawn(process.execPath, [cliEntry, "mcp"], { cwd: dir, env });
    /** @type {Map<number, (m: any) => void>} */
    const pending = new Map();
    let buf = "";
    let lines = 0;
    child.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        if (!line.trim()) continue;
        lines++;
        const m = JSON.parse(line);
        pending.get(m.id)?.(m);
      }
    });
    let n = 0;
    const call = (/** @type {string} */ method, /** @type {any} */ params) => new Promise((res) => { const id = ++n; pending.set(id, res); child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n"); });
    try {
      const init = /** @type {any} */ (await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } }));
      assert.equal(init.result.serverInfo.name, "doctrina");
      assert.deepEqual(init.result.capabilities, { tools: {} });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
      const list = /** @type {any} */ (await call("tools/list", {}));
      assert.equal(list.result.tools.length, Object.keys(TOOLS).length);
      const show = /** @type {any} */ (await call("tools/call", { name: "doctrina_show", arguments: { ref: "cart-C1" } }));
      assert.equal(show.result.isError, false);
      assert.match(show.result.content[0].text, /cart-C1[\s\S]*the cart totals[\s\S]*\[exit 0\]/);
      const bad = /** @type {any} */ (await call("tools/call", { name: "doctrina_show", arguments: { ref: "--write" } }));
      assert.equal(bad.result.isError, true);
      const unknown = /** @type {any} */ (await call("nope/x", {}));
      assert.equal(unknown.error.code, -32601);
      assert.equal(lines, 5, "the notification got no reply");
    } finally {
      // Windows refuses to delete a folder that is still some process's cwd:
      // wait for the server to be gone, not only told to go.
      const gone = new Promise((res) => child.once("close", res));
      child.kill();
      await gone;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});
