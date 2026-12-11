// @ts-check
import path from "node:path";
import { readdirSync } from "node:fs";
import { isDir, isFile, read } from "./fs-ops.js";
import { listHeader } from "./scan.js";

// The standing-rules MODEL: the accepted ADRs and the named sections of
// product.md that together are the project's constitution. `constitution`
// renders them in full and `prime` digests them to titles, so the reading
// belongs here rather than in either command (audit finding F7).

// Accepted ADRs (NNNN-slug.md with Status: accepted), oldest first, with the
// title read from the `# ADR NNNN — <title>` heading. Exported for `prime`,
// which digests the same standing rules into the session primer.
export function acceptedDecisions(projectRoot) {
  const dir = path.join(projectRoot, ".doctrina", "decisions");
  const out = [];
  if (!isDir(dir)) return out;
  for (const f of readdirSync(dir).sort()) {
    const m = f.match(/^(\d{4})-.*\.md$/);
    if (!m) continue;
    const text = read(path.join(dir, f));
    if ((listHeader(text, "Status") ?? "").toLowerCase() !== "accepted") continue;
    const titleMatch = text.match(/^#\s+ADR\s+\d{4}\s*[—-]\s*(.+)$/m);
    out.push({ id: m[1], title: titleMatch ? titleMatch[1].trim() : f });
  }
  return out;
}

// Bullets under a named `## <section>` of product.md, each accumulated across
// its continuation lines so a wrapped bullet reads as one rule. Exported for
// `prime`.
/**
 * Does `product.md` carry this `## ` section at all? Separate from whether it
 * holds anything, so a finding can name the remedy that actually resolves it
 * (rule C2): "add the section" and "fill the section" are different asks.
 *
 * @param {string} projectRoot
 * @param {string} name
 * @returns {boolean}
 */
export function hasProductSection(projectRoot, name) {
  const p = path.join(projectRoot, ".doctrina", "product.md");
  if (!isFile(p)) return false;
  return new RegExp(`^##\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "im")
    .test(read(p));
}

export function productSection(projectRoot, name) {
  const p = path.join(projectRoot, ".doctrina", "product.md");
  if (!isFile(p)) return [];
  const lines = read(p).split(/\r?\n/);
  let inSection = false;
  let inComment = false;
  const out = [];
  let cur = null;
  const flush = () => {
    if (cur) out.push(cur.replace(/\s+/g, " ").trim());
    cur = null;
  };
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      if (inSection) {
        flush();
        break;
      }
      if (new RegExp(`^##\\s+${name}\\b`, "i").test(line)) inSection = true;
      continue;
    }
    if (!inSection) continue;
    // An HTML comment is annotation, not content (change 0055): the template's
    // own instruction for this section must never read as a declared item.
    if (inComment) {
      if (line.includes("-->")) inComment = false;
      continue;
    }
    if (line.trim().startsWith("<!--")) {
      if (!line.includes("-->")) inComment = true;
      continue;
    }
    const m = line.match(/^\s*[-*]\s+(.+)$/);
    if (m) {
      flush();
      cur = m[1];
    } else if (cur && line.trim() !== "") {
      cur += " " + line.trim();
    } else if (line.trim() === "") {
      flush();
    } else {
      // PROSE (change 0069). The section's own template comment invites it —
      // "Explicit things this project will NOT try to be" asks for no bullets
      // — and reading only bullets made `prime --rules` report a filled
      // section as "none declared" and tell the author to add a section that
      // was already there. Rule C2: a finding may only name a remedy that
      // resolves it, and this one named an act already done. A paragraph is
      // one item; a blank line ends it, exactly as it ends a bullet.
      cur = line.trim();
    }
  }
  flush();
  return out;
}

// The authority chain (ADR 0031): when two sources disagree, the higher one
// wins and the lower one is the thing to fix. One list, printed by
// `prime --rules`, so an agent never has to guess which file outranks which.
export const AUTHORITY_CHAIN = Object.freeze([
  ["accepted ADRs", ".doctrina/decisions/ — supersede to change"],
  ["capability specs", ".doctrina/specs/<cap>/spec.md — change through a delta"],
  ["contracts", ".doctrina/contracts/ — the integration surface"],
  ["product intent", ".doctrina/product.md"],
  ["AGENTS.md and config rules", "the hub and .doctrina/config.json"],
  ["skills and lessons", ".doctrina/skills/ — procedure and memory, never a decision"],
  ["the session", "chat, handoff notes, an agent's own memory"],
]);
