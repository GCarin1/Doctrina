// @ts-check
// The MCP server's tools (change 0350; ported from the study branch
// estudo/comparativo-orquestracao, its change 0204).
//
// `doctrina mcp` speaks the Model Context Protocol over stdio, so an agent
// that supports MCP reads the tree through typed tools instead of composing
// shell lines. Every tool is READ-ONLY and says so (`readOnlyHint`, which a
// client reads to skip its approval prompt — the branch left it out): it
// runs the same CLI command a person would run, in the same project, and
// returns its text. Nothing that writes is exposed; an agent that changes
// the tree goes through the commands its AGENTS.md names, where the guard
// hook sees it.
//
// A tool argument becomes a positional or a flag VALUE, never a flag: a
// string starting with "-" is refused, so `ref: "--write"` cannot smuggle a
// switch into the command line.

export const PROTOCOL_VERSION = "2025-06-18";

const str = (/** @type {string} */ description) => ({ type: "string", description });
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

/** @type {Record<string, { title: string, description: string, schema: { type: string, properties: Record<string, any>, required?: string[] }, argv: (a: any) => string[] }>} */
export const TOOLS = {
  doctrina_prime: {
    title: "Session primer",
    description: "Session primer: gates, standing rules, open work and the next steps, in one read.",
    schema: { type: "object", properties: {} },
    argv: () => ["prime"],
  },
  doctrina_context: {
    title: "Read pack for a task",
    description: "The read pack for a task, in read order (product, the capability's spec, open changes, accepted ADRs), cut to the task.",
    schema: { type: "object", properties: { capability: str("Capability whose spec leads the pack"), for: str("The task, to rank what is included") } },
    argv: (a) => ["context", ...(a.capability ? [a.capability] : []), ...(a.for ? ["--for", a.for] : []), "--concat"],
  },
  doctrina_show: {
    title: "Read one reference",
    description: "Point-read one requirement, criterion or ADR by reference (e.g. cli-R12, gates-C3, 0007).",
    schema: { type: "object", properties: { ref: str("The reference") }, required: ["ref"] },
    argv: (a) => ["show", a.ref],
  },
  doctrina_search: {
    title: "Search the tree",
    description: "Search the artifact tree for a term, grouped by category.",
    schema: { type: "object", properties: { term: str("The term") }, required: ["term"] },
    argv: (a) => ["search", a.term],
  },
  doctrina_status: {
    title: "Project status",
    description: "Index, coverage, trace and artifact counts at a glance.",
    schema: { type: "object", properties: {} },
    argv: () => ["status"],
  },
  doctrina_next: {
    title: "Next actions",
    description: "The recommended next workflow actions.",
    schema: { type: "object", properties: {} },
    argv: () => ["next"],
  },
  doctrina_why: {
    title: "Provenance",
    description: "Provenance of a capability or anchor: intent, proof, ADRs and history.",
    schema: { type: "object", properties: { capability: str("The capability or anchor") }, required: ["capability"] },
    argv: (a) => ["why", a.capability],
  },
  doctrina_validate: {
    title: "Validate the tree",
    description: "Schema, structure, EARS and index drift checks of the whole tree.",
    schema: { type: "object", properties: {} },
    argv: () => ["validate"],
  },
  doctrina_change_check: {
    title: "Preview a close",
    description: "Preview whether a change would close: structure, deltas and every gate the close asks, writing nothing.",
    schema: { type: "object", properties: { id: str("The change id (its folder name)") }, required: ["id"] },
    argv: (a) => ["change", "check", a.id],
  },
  doctrina_guard_check: {
    title: "Is a path protected",
    description: "Whether a path is a protected zone that holds credentials (with write: whether it may be written).",
    schema: { type: "object", properties: { path: str("The path"), write: { type: "boolean", description: "Ask about a write" } }, required: ["path"] },
    argv: (a) => ["guard", "check", a.path, ...(a.write === true ? ["--write"] : [])],
  },
  doctrina_guard_scan_text: {
    title: "Scan a text for secrets",
    description: "Scan a text for secrets (error) and personal data (warning) before it is written or sent.",
    schema: { type: "object", properties: { text: str("The text") }, required: ["text"] },
    argv: (a) => ["guard", "scan", "--text", a.text],
  },
};

/** The tools/list payload. */
export function toolList() {
  return Object.entries(TOOLS).map(([name, t]) => ({ name, title: t.title, description: t.description, inputSchema: t.schema, annotations: { title: t.title, ...READ_ONLY } }));
}

/**
 * The CLI argv for one call, or an error message.
 * @param {string} name
 * @param {any} args
 * @returns {{ argv?: string[], error?: string }}
 */
export function toolArgv(name, args) {
  const tool = TOOLS[name];
  if (!tool) return { error: `unknown tool "${name}" — every tool is read-only; changes go through the commands AGENTS.md names` };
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
