// @ts-check
import { maskComments } from "./doc-model.js";

// Top-level bullets of the "## Requirements (EARS)" section, in file order,
// each with its `### <grammar>` sub-section name and continuation lines.
export function parseRequirements(text) {
  // The scaffolded spec writes the five-line EARS legend as bullets inside
  // an HTML comment under `## Requirements (EARS)`. Counted as content, the
  // legend became R1..R5 and the capability's first real requirement was R6
  // — on every spec `doctrina spec new` had ever created. Comments are
  // blanked by position (same offsets, same line count), so the numbering
  // below is over authored bullets only.
  const lines = maskComments(text).split(/\r?\n/);
  const out = [];
  let inSection = false;
  let sub = "";
  let cur = null;
  const flush = () => {
    if (cur) out.push({ section: cur.section, text: cur.lines.join("\n").trimEnd() });
    cur = null;
  };
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      flush();
      inSection = /^##\s+Requirements\b/i.test(line);
      sub = "";
      continue;
    }
    if (!inSection) continue;
    const subMatch = line.match(/^###\s+(.+)$/);
    if (subMatch) {
      flush();
      sub = subMatch[1].trim();
      continue;
    }
    if (/^-\s+/.test(line)) {
      flush();
      cur = { section: sub || "Requirements", lines: [line] };
    } else if (cur && (line.startsWith("  ") || line.trim() === "")) {
      cur.lines.push(line);
    } else {
      flush();
    }
  }
  flush();
  return out;
}

