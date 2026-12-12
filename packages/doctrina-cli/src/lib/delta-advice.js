// @ts-check
// What a MODIFIED delta leaves behind, said before it lands (change 0280).
//
// Two findings of the dogfood rounds surfaced only at the very end of a
// close, after the archive, or not at all:
//
//   - a requirement appended in the wrong EARS shape ("unwanted" with no
//     negation) passed `change delta` and `change check`, and the validate
//     step of the close warned once the change was already archived;
//   - a delta that replaced a value ("até 60 dias" → "até 90 dias") left the
//     spec's prose — Purpose, Maturity — saying 60, and nothing noticed:
//     ops rewrite requirements and criteria; prose stays a by-hand merge.
//
// Both are advisory: the change author decides, the gate does not.
import { checkEars, isEarsSpec } from "./ears.js";
import { maskComments } from "./doc-model.js";

/** The sections ops rewrite: everything else is prose a person merges. */
const OPS_SECTION = /^##\s+(?:Requirements \(EARS\)|Acceptance criteria\b)/i;

/**
 * Split a spec into the text ops own and the prose lines (with their line
 * numbers and the `##` section they sit in). Comments and fences are prose
 * nobody reads as a claim, so they are left out.
 * @param {string} text
 */
function sections(text) {
  const owned = [];
  /** @type {{ line: number, section: string, text: string }[]} */
  const prose = [];
  /** @type {{ line: number, section: string, text: string }[]} */
  const ownedRows = [];
  let section = "";
  let inOps = false;
  let inComment = false;
  let inFence = false;
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (inComment) { if (line.includes("-->")) inComment = false; continue; }
    if (line.includes("<!--")) { if (!line.includes("-->")) inComment = true; continue; }
    const h = /^##\s+(.*)$/.exec(line);
    if (h) {
      section = h[1].trim();
      inOps = OPS_SECTION.test(line);
      continue;
    }
    if (inOps) {
      owned.push(line);
      if (line.trim() !== "" && !/^###\s/.test(line)) ownedRows.push({ line: i + 1, section, text: line });
    }
    else if (line.trim() !== "" && !/^\*\*[^*]+:\*\*/.test(line) && !/^#\s/.test(line)) prose.push({ line: i + 1, section, text: line });
  }
  return { owned: owned.join("\n"), prose, ownedRows };
}

// The tokens a replaced value is made of: a number with the word after it
// ("60 dias", "3 tentativas"), or a code span (`total(itens)`).
const TOKEN = /`[^`]+`|(?<![\p{L}\p{N}])\d+(?:[.,]\d+)?(?:\s*%|\s+[\p{L}]+)?/gu;

const tokensOf = (/** @type {string} */ text) => new Set((text.match(TOKEN) ?? []).map((t) => t.trim()));

/**
 * Lines that still cite a value the delta replaced: the tokens of the lines
 * it removed from requirements and criteria that none of the lines it added
 * carries. Prose (Purpose, Maturity) and the untouched requirements and
 * criteria are all read — a criterion left at "60 dias" after the
 * requirement moved to 90 is as stale as a paragraph. One finding per line.
 * @param {string} before the spec as it is
 * @param {string} after the spec once the ops apply
 * @returns {{ line: number, section: string, token: string, text: string }[]}
 */
export function staleProse(before, after) {
  const was = sections(before);
  const now = sections(after);
  // A criterion's number is its address, not its content (change 0325): a
  // removal renumbers every criterion after it, and read as text each of
  // them looked rewritten — a spec split printed 48 findings for "1".
  const unnumbered = (/** @type {string} */ l) => l.trim().replace(/^\d+\.\s+/, "");
  const beforeLines = was.owned.split("\n").map(unnumbered).filter(Boolean);
  const afterLines = now.owned.split("\n").map(unnumbered).filter(Boolean);
  const removedLines = beforeLines.filter((l) => !afterLines.includes(l));
  const addedLines = afterLines.filter((l) => !beforeLines.includes(l));
  /** @type {{ line: number, section: string, token: string, text: string, now?: string }[]} */
  const out = [];
  const added = tokensOf(addedLines.join("\n"));
  // A pure removal replaces no value: what it took out is gone, not
  // rewritten, so a line elsewhere that cites it is not stale for that.
  const removed = addedLines.length === 0 ? [] : [...tokensOf(removedLines.join("\n"))].filter((t) => !added.has(t));
  // A call the delta writes with other arguments (change 0301): an appended
  // requirement saying `total(itens, percentual)` beside an untouched one
  // still saying `total(itens)`. Nothing was removed, so the value check
  // above has nothing to compare; the name of the call is the link.
  const calls = new Map();
  for (const span of addedLines.join("\n").match(CALL) ?? []) {
    const name = callName(span);
    if (name) calls.set(name, [...(calls.get(name) ?? []), span]);
  }
  for (const p of [...now.prose, ...now.ownedRows]) {
    if (addedLines.includes(unnumbered(p.text))) continue;
    const hit = removed.find((t) => p.text.includes(t));
    if (hit) { out.push({ line: p.line, section: p.section, token: hit, text: p.text.trim() }); continue; }
    for (const span of p.text.match(CALL) ?? []) {
      const written = calls.get(callName(span) ?? "");
      if (written && !written.includes(span)) {
        out.push({ line: p.line, section: p.section, token: span, text: p.text.trim(), now: written[0] });
        break;
      }
    }
  }
  return out.sort((a, b) => a.line - b.line);
}

// A code span that is a call: `name(…)`, `obj.method(…)`.
const CALL = /`[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\([^`]*\)`/g;
const callName = (/** @type {string} */ span) => /^`([^(]+)\(/.exec(span)?.[1] ?? null;

/**
 * EARS findings the merged spec has and the current one does not: the
 * requirements this delta writes in a shape the validate will warn about.
 * @param {string} before
 * @param {string} after
 * @param {{ language?: string | null }} [opts]
 */
export function newEarsFindings(before, after, opts = {}) {
  if (!isEarsSpec(after)) return [];
  const lineOf = (/** @type {string} */ text, /** @type {number} */ n) => (text.split(/\r?\n/)[n - 1] ?? "").trim();
  const seen = new Set(isEarsSpec(before) ? checkEars(before, opts).map((f) => `${f.message}|${lineOf(before, f.line)}`) : []);
  const where = earsPositions(after);
  return checkEars(after, opts).filter((f) => !seen.has(`${f.message}|${lineOf(after, f.line)}`))
    .map((f) => {
      const at = where.get(f.line);
      return { ...f, text: lineOf(after, f.line), ...(at?.section ? { section: at.section, n: at.n } : {}) };
    });
}

// The `<section> <n>` a replace-requirement op names, and the `<cap>-R<n>`
// `show` and a task card read, per bullet line of a spec's Requirements
// (change 0342): the EARS advice names the op that rewrites the line, and
// `change delta` the number a new requirement gets. Numbered as `show`
// numbers them — authored bullets only, comments masked.
/** @type {[RegExp, string][]} */
const SECTION_WORD = [[/^ubiquitous/i, "ubiquitous"], [/^event/i, "event"], [/^state/i, "state"], [/^unwanted/i, "unwanted"], [/^optional/i, "optional"]];
/** @param {string} text @returns {Map<number, { section: string | null, n: number, r: number }>} */
export function earsPositions(text) {
  const out = new Map();
  let inReq = false;
  /** @type {string | null} */
  let section = null;
  let n = 0;
  let r = 0;
  const lines = maskComments(text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^##\s+/.test(line)) { inReq = /^##\s+Requirements\b/i.test(line); section = null; n = 0; continue; }
    if (!inReq) continue;
    const h = /^###\s+(.*)$/.exec(line);
    if (h) { section = SECTION_WORD.find(([re]) => re.test(h[1].trim()))?.[1] ?? null; n = 0; continue; }
    if (/^-\s+/.test(line)) { n += 1; r += 1; out.set(i + 1, { section, n, r }); }
  }
  return out;
}

/**
 * Replace ops whose new text shares almost no words with the line they took
 * out (change 0311, field report P5): `replace-requirement` names its
 * target by number, and a miscount overwrote the OpenAPI requirement with an
 * unrelated one in silence. A rewrite keeps most of its words; a swap does
 * not. Advisory: the author confirms the number.
 * @param {{ verb: string, label: string, old: string, now: string }[]} replaced
 */
export function suspiciousSwaps(replaced) {
  const words = (/** @type {string} */ t) => new Set((t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((w) => !STOP.has(w)));
  // A section is rewritten whole on purpose (change 0319): only a numbered
  // item can be swapped for its neighbour.
  return replaced.filter((r) => r.verb !== "replace-section").filter((r) => {
    const a = words(r.old.replace(/\s+[—–-]+\s+verified by\b.*$/i, "").replace(/^\[[^\]]*\]\s*/, ""));
    const b = words(r.now.replace(/\s+[—–-]+\s+verified by\b.*$/i, "").replace(/^\[[^\]]*\]\s*/, ""));
    if (a.size < 3 || b.size < 3) return false;
    const shared = [...a].filter((w) => b.has(w)).length;
    return shared / Math.min(a.size, b.size) < 0.3;
  });
}

// Words every requirement shares, which say nothing about which one it is.
const STOP = new Set(["the", "system", "shall", "and", "for", "when", "with", "while", "where", "that", "this", "not",
  "sistema", "deve", "deverá", "quando", "para", "com", "que", "não", "uma", "dos", "das", "pelo", "pela"]);
