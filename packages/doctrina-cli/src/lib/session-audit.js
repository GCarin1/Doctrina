// @ts-check
// Session audit (change 0199).
//
// `metrics` measures what reached git. What it cannot see is how the work got
// there: the files an agent read three times, the tool it leaned on, the
// tokens a change cost. Those live in the agent's own session transcript,
// and an agent cannot be improved on a quantity nobody measured.
//
// The reader is deliberately format-tolerant. Agent transcripts are JSON
// Lines in shapes that differ by tool and by version, so instead of one
// schema per vendor it walks every record looking for the two things all of
// them carry: a tool invocation (a name and an input object) and a usage
// block (token counts). It keeps METADATA only — tool name, the path an
// input names, numbers — and never the text of a prompt, an answer, or a
// command's arguments beyond its first word.

import { isFile, read } from "./fs-ops.js";

const READ_TOOLS = /^(read|view|open|cat|read_file|readfile|fs_read)$/i;
const WRITE_TOOLS = /^(write|edit|multiedit|multi_edit|str_replace|create|create_file|apply_patch|notebookedit|write_file|fs_write|search_replace)$/i;
const PATH_KEYS = ["file_path", "filePath", "path", "target_file", "targetFile", "notebook_path", "filename"];

/** Parse a transcript file into records; unreadable lines are counted, not fatal. */
export function readTranscript(file) {
  if (!isFile(file)) return { records: [], bad: 0, missing: true };
  const records = [];
  let bad = 0;
  for (const line of read(file).split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { records.push(JSON.parse(line)); } catch { bad += 1; }
  }
  return { records, bad, missing: false };
}

// Every tool invocation inside a record, at any depth.
function* toolCalls(node) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const n of node) yield* toolCalls(n);
    return;
  }
  const name = node.type === "tool_use" || node.type === "tool_call" || node.type === "function_call"
    ? (node.name ?? node.function?.name)
    : (node.tool_name ?? node.toolName ?? null);
  if (typeof name === "string" && name) {
    let input = node.input ?? node.tool_input ?? node.toolInput ?? node.arguments ?? node.function?.arguments ?? {};
    if (typeof input === "string") {
      try { input = JSON.parse(input); } catch { input = {}; }
    }
    yield { name, input: input && typeof input === "object" ? input : {} };
    return;
  }
  for (const v of Object.values(node)) yield* toolCalls(v);
}

// Usage blocks (token counts) inside a record, at any depth.
function* usageBlocks(node) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const n of node) yield* usageBlocks(n);
    return;
  }
  if (node.usage && typeof node.usage === "object" && !Array.isArray(node.usage)) {
    yield node.usage;
    return;
  }
  for (const v of Object.values(node)) yield* usageBlocks(v);
}

const pathOf = (input) => {
  for (const k of PATH_KEYS) if (typeof input[k] === "string" && input[k]) return input[k];
  return null;
};

/**
 * Summarise a transcript: tool counts, reads per path (re-reads), writes per
 * path, and token totals. `inScope(path)` — optional — classifies each
 * written path against a change's declared scope.
 */
export function auditSession(records, { inScope = null } = {}) {
  const tools = {};
  const reads = {};
  const writes = {};
  const tokens = { input: 0, output: 0, cache_read: 0, cache_write: 0 };
  for (const rec of records) {
    for (const call of toolCalls(rec)) {
      tools[call.name] = (tools[call.name] ?? 0) + 1;
      const p = pathOf(call.input);
      if (!p) continue;
      if (READ_TOOLS.test(call.name)) reads[p] = (reads[p] ?? 0) + 1;
      else if (WRITE_TOOLS.test(call.name)) writes[p] = (writes[p] ?? 0) + 1;
    }
    for (const u of usageBlocks(rec)) {
      tokens.input += num(u.input_tokens ?? u.inputTokens ?? u.prompt_tokens);
      tokens.output += num(u.output_tokens ?? u.outputTokens ?? u.completion_tokens);
      tokens.cache_read += num(u.cache_read_input_tokens ?? u.cacheReadTokens);
      tokens.cache_write += num(u.cache_creation_input_tokens ?? u.cacheWriteTokens);
    }
  }
  const reReads = Object.entries(reads).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
  const outOfScope = inScope ? Object.keys(writes).filter((p) => !inScope(p)).sort() : null;
  return { tools, reads, writes, reReads, tokens, outOfScope };
}

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
