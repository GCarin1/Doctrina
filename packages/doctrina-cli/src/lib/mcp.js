// @ts-check
// The MCP server's tools (change 0204).
//
// `doctrina mcp` speaks the Model Context Protocol over stdio, so an agent
// that supports MCP reads the tree through typed tools instead of composing
// shell lines. Every tool is READ-ONLY: it runs the same CLI command a person
// would run, in the same project, and returns its text. Nothing that writes
// — and none of the human acts — is exposed; an agent that needs to change
// the tree still goes through the commands its AGENTS.md names, where the
// guard hook can see it.
//
// A tool argument becomes a positional or a flag VALUE, never a flag: a
// string starting with "-" is refused, so `ref: "--write"` cannot smuggle a
// switch into the command line.

export const PROTOCOL_VERSION = "2025-06-18";

const str = (description) => ({ type: "string", description });

/** name → { description, schema, argv(args) } */
export const TOOLS = {
  doctrina_prime: {
    description: "Session primer: gates, standing rules, open work and the next steps, in one read.",
    schema: { type: "object", properties: {} },
    argv: () => ["prime"],
  },
  doctrina_context: {
    description: "The read pack for a task, in read order (AGENTS.md, product, spec, open changes, accepted ADRs).",
    schema: { type: "object", properties: { capability: str("Capability whose spec leads the pack"), for: str("The task, to rank what is included"), task: str("A task reference <change>#<task> for a per-task pack") } },
    argv: (a) => (a.task ? ["context", "--task", a.task] : ["context", ...(a.capability ? [a.capability] : []), ...(a.for ? ["--for", a.for] : []), "--concat"]),
  },
  doctrina_show: {
    description: "Point-read one requirement, criterion or ADR by reference (e.g. cli-R12, gates-C3, 0007).",
    schema: { type: "object", properties: { ref: str("The reference") }, required: ["ref"] },
    argv: (a) => ["show", a.ref],
  },
  doctrina_search: {
    description: "Search the artifact tree for a term, grouped by category.",
    schema: { type: "object", properties: { term: str("The term") }, required: ["term"] },
    argv: (a) => ["search", a.term],
  },
  doctrina_status: {
    description: "Index, coverage, trace and artifact counts at a glance.",
    schema: { type: "object", properties: {} },
    argv: () => ["status"],
  },
  doctrina_next: {
    description: "The recommended next workflow actions.",
    schema: { type: "object", properties: {} },
    argv: () => ["next"],
  },
  doctrina_why: {
    description: "Provenance of a capability: intent, proof, ADRs and history.",
    schema: { type: "object", properties: { capability: str("The capability") }, required: ["capability"] },
    argv: (a) => ["why", a.capability],
  },
  doctrina_validate: {
    description: "Schema, structure, EARS and index drift checks of the whole tree.",
    schema: { type: "object", properties: {} },
    argv: () => ["validate"],
  },
  doctrina_change_check: {
    description: "Preview whether a change would close: structure, deltas and every gate, writing nothing.",
    schema: { type: "object", properties: { id: str("The change id (its folder name)") }, required: ["id"] },
    argv: (a) => ["change", "check", a.id],
  },
  doctrina_change_next: {
    description: "The next ready task of a change: kind, tier, gate and covered criteria.",
    schema: { type: "object", properties: { id: str("The change id") }, required: ["id"] },
    argv: (a) => ["change", "next", a.id],
  },
  doctrina_guard_check: {
    description: "Whether a path may be read (or, with write, written) under the protected zones and the open changes' scopes.",
    schema: { type: "object", properties: { path: str("The path"), write: { type: "boolean", description: "Ask about a write" } }, required: ["path"] },
    argv: (a) => ["guard", "check", a.path, ...(a.write === true ? ["--write"] : [])],
  },
  doctrina_guard_scan_text: {
    description: "Scan a text for secrets (error) and personal data (warning) before it is written or sent.",
    schema: { type: "object", properties: { text: str("The text") }, required: ["text"] },
    argv: (a) => ["guard", "scan", "--text", a.text],
  },
};

/** The tools/list payload. */
export function toolList() {
  return Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, inputSchema: t.schema }));
}

/**
 * The CLI argv for one call, or an error message.
 * @returns {{ argv?: string[], error?: string }}
 */
export function toolArgv(name, args) {
  const tool = TOOLS[name];
  if (!tool) return { error: `unknown tool "${name}"` };
  const a = args && typeof args === "object" ? args : {};
  for (const key of tool.schema.required ?? []) {
    if (typeof a[key] !== "string" || !a[key].trim()) return { error: `"${key}" is required` };
  }
  for (const [key, value] of Object.entries(a)) {
    if (!(key in tool.schema.properties)) return { error: `unknown argument "${key}"` };
    if (typeof value === "string" && key !== "text" && value.startsWith("-")) return { error: `"${key}" must not start with "-"` };
  }
  return { argv: tool.argv(a) };
}
