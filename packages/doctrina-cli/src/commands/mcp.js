// @ts-check
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { exists } from "../lib/fs-ops.js";
import { notADoctrinaProject } from "../lib/exit-codes.js";
import { PROTOCOL_VERSION, toolArgv, toolList } from "../lib/mcp.js";
import { cliVersion } from "../lib/version.js";

// `doctrina mcp` (change 0204): a Model Context Protocol server on stdio.
// One JSON-RPC message per line in, one per line out. Each tool runs the CLI
// itself as a child process in the project, so a tool answers exactly what
// the command answers — same code, same exit code, no second implementation.

const here = path.dirname(fileURLToPath(import.meta.url));
const entry = path.resolve(here, "..", "index.js");

export const flags = { boolean: ["json"], string: [] };

export async function run(_positional, _flags) {
  const projectRoot = process.cwd();
  if (!exists(path.join(projectRoot, ".doctrina"))) throw notADoctrinaProject();
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  const send = (msg) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...msg }) + "\n");
  for await (const line of rl) {
    if (!line.trim()) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      send({ id: null, error: { code: -32700, message: "parse error" } });
      continue;
    }
    const reply = handle(projectRoot, msg);
    if (reply && msg.id !== undefined && msg.id !== null) send({ id: msg.id, ...reply });
  }
  return 0;
}

/** One request → `{ result }` or `{ error }`; null for a notification. */
function handle(projectRoot, msg) {
  switch (msg.method) {
    case "initialize":
      return { result: {
        protocolVersion: msg.params?.protocolVersion ?? PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: "doctrina", version: cliVersion() },
        instructions: "Read-only tools over this project's Doctrina tree. Start with doctrina_prime.",
      } };
    case "ping":
      return { result: {} };
    case "tools/list":
      return { result: { tools: toolList() } };
    case "tools/call": {
      const { argv, error } = toolArgv(msg.params?.name, msg.params?.arguments);
      if (error) return { result: { content: [{ type: "text", text: error }], isError: true } };
      const r = spawnSync(process.execPath, [entry, ...(argv ?? [])], {
        cwd: projectRoot, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" }, maxBuffer: 16 * 1024 * 1024,
      });
      const text = `${r.stdout ?? ""}${r.stderr ? `\n${r.stderr}` : ""}`.trim() + `\n[exit ${r.status}]`;
      // Exit 1 is a gate's answer, not a failed call: only a usage,
      // precondition or environment class marks the result as an error.
      return { result: { content: [{ type: "text", text }], isError: r.status === null || r.status >= 2 } };
    }
    default:
      if (typeof msg.method === "string" && msg.method.startsWith("notifications/")) return null;
      return { error: { code: -32601, message: `method not found: ${msg.method}` } };
  }
}

export const help = `
Usage: doctrina mcp

Serve this project's Doctrina tree over the Model Context Protocol on
stdio, for an agent that supports MCP. Every tool is read-only and runs
the matching CLI command in the project:

  doctrina_prime, doctrina_context, doctrina_show, doctrina_search,
  doctrina_status, doctrina_next, doctrina_why, doctrina_validate,
  doctrina_change_check, doctrina_change_next, doctrina_guard_check,
  doctrina_guard_scan_text

Nothing that writes is exposed, and none of the human acts. A tool
argument is passed as a value, never as a flag: one starting with "-" is
refused. Register it with the agent, e.g. for Claude Code:

  claude mcp add doctrina -- doctrina mcp
`;
