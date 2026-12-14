// @ts-check
import { commentRanges, isInsideComment, listSections } from "./doc-model.js";
// Structured spec operations (ADR 0007 / review F3). A MODIFIED spec delta
// historically carried prose ("flip criterion 2 to verified", "bump to
// 0.3.0") that a human merged by hand — the single most error-prone step in
// the change flow, and the source of index/version drift. These functions
// turn that prose into a small, declarative, mechanically applicable
// operation set so `change apply` can edit the spec and regenerate the index
// in one transaction. The verbs are deliberately narrow: they touch headers
// and acceptance-criteria markers, never arbitrary spec prose — semantic
// rewriting stays the agent's job (ADR 0005); only the bookkeeping is
// automated.
//
// Delta format — an optional fenced block inside a MODIFIED delta body:
//
//   ```ops
//   set-header Implementation: verified — durable adapter (`src/db.ts`)
//   bump-version minor
//   set-criterion 1: verified
//   replace-criterion 2: [verified] new text — verified by `test/x.test.ts`
//   append-criterion [verified] new signal — verified by `test/y.test.ts`
//   append-requirement event: When X occurs, the system shall do Y.
//   replace-requirement ubiquitous 2: The system shall do Z.
//   ```
//
// The requirement verbs (operator review 2026-07-19 §4.1) cover the dominant
// MODIFIED case — inserting or rewording EARS bullets in a `## Requirements
// (EARS)` subsection — so a typical delta no longer falls back to a manual
// merge. Because append-* verbs resolve their position/number at APPLY time,
// concurrent open changes appending to the same spec cannot collide on
// numbering: order of application decides, mechanically.
//
// A `# comment` or blank line inside the block is ignored. When a delta has
// no ops block, apply falls back to the manual-merge pointer (backward
// compatible).

// The read grammar is the document model's (M3); this local pattern exists
// only because the ops verbs REWRITE headers in place and need the prefix
// captured to preserve it.
const HEADER_RE = (name) =>
  new RegExp(`^(\\s*(?:-\\s+)?\\*\\*${escapeRe(name)}:\\*\\*)\\s*(.*)$`, "m");

// The ENUMS behind the two machine-read headers and the criterion mark
// (change 0102). `--version` and `--bump` always validated their input;
// `--status`, `--implementation` and `--criterion` wrote whatever string they
// were given, synced it into the index, and `validate` passed it — so a spec
// could say `Status: bogus` and `prime` would report "1 banana" without
// finding anything odd. A header every gate branches on has a domain, and
// this is it. A note after the state word stays legal ("planned — deferred,
// see ADR 0007"): only the WORD is checked.
export const STATUS_VALUES = ["draft", "active", "deprecated"];
export const IMPLEMENTATION_VALUES = ["planned", "partial", "implemented", "verified"];
// `inspected` (change 0269): proven by reading the file it cites — a
// manifest, a template, a page of docs — not by a test.
export const CRITERION_MARKS = ["verified", "unverified", "orchestration", "property", "inspected", "manual"];

/** The state word of a header/mark value: the first token, note stripped. */
export function stateWord(value) {
  const first = String(value ?? "").trim().split(/\s+/)[0] ?? "";
  return first.replace(/[—:-]+$/, "").toLowerCase();
}

/** null when `value` is a legal value for `name`; otherwise the error text. */
export function headerValueError(name, value) {
  const allowed = name === "Status" ? STATUS_VALUES : name === "Implementation" ? IMPLEMENTATION_VALUES : name === "Risk" ? ["high", "normal"] : null;
  if (!allowed) return null;
  const word = stateWord(value);
  if (allowed.includes(word)) return null;
  return `${name} must be one of ${allowed.join("|")} (got "${String(value).trim()}") — a note may follow the value, the value itself does not change`;
}

/** null when `mark` is a legal criterion mark; otherwise the error text. */
export function criterionMarkError(mark) {
  const word = stateWord(mark);
  if (CRITERION_MARKS.includes(word)) return null;
  return `a criterion mark must be one of ${CRITERION_MARKS.join("|")} (got "${String(mark).trim()}")`;
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Pull the operations out of a delta body. Returns an array of parsed ops
// (or an empty array when there is no `ops` block). Parsing is line-based and
// tolerant of CRLF.
export function extractOps(deltaText) {
  const block = matchOpsBlock(deltaText);
  if (block === null) return [];
  const ops = [];
  for (const raw of block.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#") || line.startsWith("<!--")) continue;
    const op = parseOpLine(line);
    ops.push(op); // includes { verb: null, error } for unknown lines
  }
  return ops;
}

// Find the body of the first ```ops fenced block, or null if absent. The
// info string must be exactly "ops" (case-insensitive) so a normal code
// fence in the prose is never mistaken for operations.
//
// A fence sitting INSIDE an HTML comment is skipped: the scaffolded delta
// template carries an EXAMPLE ops block in its instructional comment, and
// executing an example against a real spec is exactly the surprise this
// guard removes. The comment is skipped by POSITION, never by deleting the
// comment text first — stripping mutated ops values that legitimately
// contain a comment (an `<!-- illustrative -->` marker inside an
// append-criterion landed in the spec with the marker silently gutted).
function matchOpsBlock(text) {
  const ranges = commentRanges(text);
  const insideComment = (offset) => isInsideComment(ranges, offset);

  const fenceRe = /^[ \t]*```[ \t]*ops[ \t]*\r?\n([\s\S]*?)^[ \t]*```[ \t]*$/gm;
  let m;
  while ((m = fenceRe.exec(text))) {
    if (!insideComment(m.index)) return m[1];
  }
  return null;
}

/** One op line, parsed by the grammar `apply` reads: `{ verb, ... }` or `{ verb, error }`. */
export function parseOp(line) {
  return parseOpLine(String(line).trim());
}

/**
 * Append op lines to a delta's live `ops` block — creating the block at the
 * end when there is none (change 0205). A `bump-version` line replaces the
 * block's existing one instead of stacking a second bump on it. Pure.
 *
 * @param {string} deltaText
 * @param {string[]} lines  already validated with `parseOp`
 * @returns {string}
 */
export function insertOps(deltaText, lines) {
  const ranges = commentRanges(deltaText);
  const fenceRe = /^([ \t]*```[ \t]*ops[ \t]*\r?\n)([\s\S]*?)(^[ \t]*```[ \t]*$)/gm;
  const bumps = lines.some((l) => parseOp(l).verb === "bump-version");
  let m;
  while ((m = fenceRe.exec(deltaText))) {
    if (isInsideComment(ranges, m.index)) continue;
    const kept = m[2].split(/\r?\n/).filter((l) => l.trim() !== "")
      .filter((l) => !(bumps && parseOp(l).verb === "bump-version"));
    // The bump goes last, where a reader looks for it.
    const ordered = [...kept, ...lines].sort((a, b) =>
      Number(parseOp(a).verb === "bump-version") - Number(parseOp(b).verb === "bump-version"));
    const block = `${m[1]}${ordered.join("\n")}\n${m[3]}`;
    return deltaText.slice(0, m.index) + block + deltaText.slice(m.index + m[0].length);
  }
  const ordered = [...lines].sort((a, b) =>
    Number(parseOp(a).verb === "bump-version") - Number(parseOp(b).verb === "bump-version"));
  return `${deltaText.replace(/\s*$/, "")}\n\n\`\`\`ops\n${ordered.join("\n")}\n\`\`\`\n`;
}

function parseOpLine(line) {
  // `<verb> <rest>` — the verb is the first whitespace-delimited token.
  const sp = line.indexOf(" ");
  const verb = (sp < 0 ? line : line.slice(0, sp)).toLowerCase();
  const rest = sp < 0 ? "" : line.slice(sp + 1).trim();

  switch (verb) {
    case "append-header": {
      // append-header <Name>: <text> — adds to the header's value instead of
      // rewriting it (change 0311, field report P14).
      const colon = rest.indexOf(":");
      if (colon < 0) return { verb, error: `append-header needs "<Name>: <text>" (got "${rest}")` };
      const name = rest.slice(0, colon).trim();
      const value = rest.slice(colon + 1).trim();
      if (!name || !value) return { verb, error: "append-header needs a header name and the text to add" };
      return { verb, name, value };
    }
    case "cite-criterion": {
      // cite-criterion <n>: <path>[, <path>] — marks criterion n [verified]
      // and appends its proof, without retyping it (change 0311, P30).
      const colon = rest.indexOf(":");
      if (colon < 0) return { verb, error: `cite-criterion needs "<n>: <path>[, <path>]" (got "${rest}")` };
      const n = Number(rest.slice(0, colon).trim());
      const paths = rest.slice(colon + 1).split(",").map((x) => x.trim().replace(/^`|`$/g, "")).filter(Boolean);
      if (!Number.isInteger(n) || n < 1) return { verb, error: `cite-criterion needs a positive criterion number (got "${rest}")` };
      if (paths.length === 0) return { verb, error: `cite-criterion ${n} names no proof` };
      return { verb, n, paths };
    }
    case "append-section":
    case "replace-section": {
      // append-section <Heading>: <text> / replace-section <Heading>: <text>
      // — the prose sections (Purpose, Out of scope, Maturity) had no op, so
      // a delta that changed one was merged by hand (change 0319, field
      // report P38).
      const colon = rest.indexOf(":");
      if (colon < 0) return { verb, error: `${verb} needs "<Heading>: <text>" (got "${rest}")` };
      const heading = rest.slice(0, colon).trim().replace(/^#+\s*/, "");
      const value = rest.slice(colon + 1).trim();
      if (!heading || !value) return { verb, error: `${verb} needs a section heading and the text` };
      return { verb, heading, value };
    }
    case "set-header": {
      // set-header <Name>: <value>
      const colon = rest.indexOf(":");
      if (colon < 0) return { verb, error: `set-header needs "<Name>: <value>" (got "${rest}")` };
      const name = rest.slice(0, colon).trim();
      const value = rest.slice(colon + 1).trim();
      if (!name) return { verb, error: "set-header is missing the header name" };
      return { verb, name, value };
    }
    case "bump-version": {
      const level = rest.toLowerCase();
      if (!["major", "minor", "patch"].includes(level)) {
        return { verb, error: `bump-version needs major|minor|patch (got "${rest}")` };
      }
      return { verb, level };
    }
    case "set-criterion":
    case "replace-criterion": {
      // <verb> <n>: <value>
      const colon = rest.indexOf(":");
      if (colon < 0) return { verb, error: `${verb} needs "<n>: <value>" (got "${rest}")` };
      const n = Number(rest.slice(0, colon).trim());
      const value = rest.slice(colon + 1).trim();
      if (!Number.isInteger(n) || n < 1) return { verb, error: `${verb} needs a positive criterion number (got "${rest}")` };
      if (!value) return { verb, error: `${verb} ${n} is missing a value` };
      return { verb, n, value };
    }
    case "append-criterion": {
      if (!rest) return { verb, error: "append-criterion is missing its text" };
      return { verb, value: rest };
    }
    case "append-requirement": {
      // append-requirement <section>: <text>
      const colon = rest.indexOf(":");
      if (colon < 0) return { verb, error: `append-requirement needs "<section>: <text>" (got "${rest}")` };
      const section = normalizeSection(rest.slice(0, colon).trim());
      const value = rest.slice(colon + 1).trim();
      if (!section) return { verb, error: `append-requirement: unknown section "${rest.slice(0, colon).trim()}" (use ${SECTION_TOKENS})` };
      if (!value) return { verb, error: "append-requirement is missing the requirement text" };
      return { verb, section, value };
    }
    case "replace-requirement": {
      // replace-requirement <section> <n>: <text>
      const colon = rest.indexOf(":");
      if (colon < 0) return { verb, error: `replace-requirement needs "<section> <n>: <text>" (got "${rest}")` };
      const head = rest.slice(0, colon).trim().split(/\s+/);
      const value = rest.slice(colon + 1).trim();
      const n = Number(head[head.length - 1]);
      const section = normalizeSection(head.slice(0, -1).join(" "));
      if (!section) return { verb, error: `replace-requirement: unknown section "${head.slice(0, -1).join(" ")}" (use ${SECTION_TOKENS})` };
      if (!Number.isInteger(n) || n < 1) return { verb, error: `replace-requirement needs a positive bullet number (got "${rest}")` };
      if (!value) return { verb, error: `replace-requirement ${n} is missing the requirement text` };
      return { verb, section, n, value };
    }
    case "extend-requirement": {
      // extend-requirement <section> <n>: <text> — adds to the end of a
      // requirement, before its closing period (change 0322, field report
      // P14: a requirement listing routes was recopied whole to add one).
      const colon = rest.indexOf(":");
      if (colon < 0) return { verb, error: `extend-requirement needs "<section> <n>: <text>" (got "${rest}")` };
      const head = rest.slice(0, colon).trim().split(/\s+/);
      const value = rest.slice(colon + 1).trim();
      const n = Number(head[head.length - 1]);
      const section = normalizeSection(head.slice(0, -1).join(" "));
      if (!section) return { verb, error: `extend-requirement: unknown section "${head.slice(0, -1).join(" ")}" (use ${SECTION_TOKENS})` };
      if (!Number.isInteger(n) || n < 1) return { verb, error: `extend-requirement needs a positive bullet number (got "${rest}")` };
      if (!value) return { verb, error: `extend-requirement ${n} is missing the text to add` };
      return { verb, section, n, value };
    }
    case "remove-requirement": {
      // remove-requirement <section> <n>[: <why>] — the reason is for the
      // reader of the delta; the spec loses the bullet either way.
      const colon = rest.indexOf(":");
      const head = (colon < 0 ? rest : rest.slice(0, colon)).trim().split(/\s+/);
      const n = Number(head[head.length - 1]);
      const section = normalizeSection(head.slice(0, -1).join(" "));
      if (!section) return { verb, error: `remove-requirement: unknown section "${head.slice(0, -1).join(" ")}" (use ${SECTION_TOKENS})` };
      if (!Number.isInteger(n) || n < 1) return { verb, error: `remove-requirement needs "<section> <n>" with a positive bullet number (got "${rest}")` };
      return { verb, section, n };
    }
    case "remove-criterion": {
      // remove-criterion <n>[: <why>]
      const colon = rest.indexOf(":");
      const n = Number((colon < 0 ? rest : rest.slice(0, colon)).trim());
      if (!Number.isInteger(n) || n < 1) return { verb, error: `remove-criterion needs a positive criterion number (got "${rest}")` };
      return { verb, n };
    }
    default:
      return { verb: null, error: `unknown operation "${verb}"` };
  }
}

// EARS subsection aliases -> the canonical token used to match the spec's
// `### ` heading under `## Requirements (EARS)`. Deterministic: first word of
// the heading, folded ("Unwanted-behavior (must-not)" -> "unwanted").
const SECTIONS = {
  ubiquitous: "ubiquitous",
  event: "event", "event-driven": "event",
  state: "state", "state-driven": "state",
  unwanted: "unwanted", "unwanted-behavior": "unwanted", "must-not": "unwanted",
  optional: "optional",
};
const SECTION_TOKENS = "ubiquitous|event|state|unwanted|optional";

function normalizeSection(raw) {
  return SECTIONS[raw.toLowerCase()] ?? null;
}

// Apply a parsed op list to a spec's Markdown text. Pure: returns
// { text, applied: string[], errors: string[] } and never throws. A failed
// op is recorded in `errors` and leaves the text unchanged for that op, so
// `change apply` can refuse to write a partially-mutated spec.
export function applyOps(specText, ops) {
  let text = specText;
  const applied = [];
  const errors = [];
  /** @type {{ verb: string, label: string, old: string, now: string }[]} what each replace op took out (change 0311) */
  const replaced = [];
  for (const op of ops) {
    if (op.error || !op.verb) {
      errors.push(op.error ?? "malformed operation");
      continue;
    }
    const res = applyOne(text, op);
    if (res.error) errors.push(res.error);
    else {
      text = res.text;
      applied.push(res.summary);
      if (res.replaced) replaced.push(res.replaced);
    }
  }
  return { text, applied, errors, replaced };
}

function applyOne(text, op) {
  switch (op.verb) {
    case "set-header":
      return setHeader(text, op.name, op.value, { create: true });
    case "append-header":
      return appendHeader(text, op.name, op.value);
    case "append-section":
    case "replace-section":
      return sectionOp(text, op.heading, op.value, op.verb === "replace-section");
    case "cite-criterion": {
      const marked = setCriterionMark(text, op.n, "verified");
      if (marked.error) return marked;
      const cited = citeCriterion(marked.text, op.n, op.paths);
      return cited.error ? cited : { text: cited.text, summary: `cite-criterion ${op.n}: ${op.paths.join(", ")}` };
    }
    case "bump-version":
      return bumpVersion(text, op.level);
    case "set-criterion":
      return setCriterionMark(text, op.n, op.value);
    case "replace-criterion":
      return replaceCriterion(text, op.n, op.value);
    case "append-criterion":
      return appendCriterion(text, op.value);
    case "append-requirement":
      return appendRequirement(text, op.section, op.value);
    case "replace-requirement":
      return replaceRequirement(text, op.section, op.n, op.value);
    case "extend-requirement":
      return extendRequirement(text, op.section, op.n, op.value);
    case "remove-requirement":
      return removeRequirement(text, op.section, op.n);
    case "remove-criterion":
      return removeCriterion(text, op.n);
    default:
      return { error: `unknown operation "${op.verb}"` };
  }
}

// Replace the value of a `**Name:** ...` header line (dash-optional),
// preserving the original prefix. Errors when the header is absent — a
// set-header that silently does nothing is exactly the drift this prevents.
// The spec headers a delta may add when absent (change 0311).
const CREATABLE = new Set(["Source", "Realizes", "Depends on", "Implementation", "Status", "Last updated", "Risk"]);

export function setHeader(text, name, value, { create = false } = {}) {
  const re = HEADER_RE(name);
  if (!re.test(text)) {
    // A delta adds a header the spec never had (change 0311, field report
    // P17: `set-header Source:` on a spec written before Source existed).
    // `spec set`, which only edits what is there, keeps refusing.
    // Only a header a spec knows: a typo (`Implemntation`) must still fail.
    if (create && CREATABLE.has(name)) {
      const lines = text.split(/\r?\n/);
      let last = -1;
      for (let i = 0; i < lines.length && i < 40; i++) {
        if (/^\*\*[^*]+:\*\*/.test(lines[i])) last = i;
        else if (last >= 0 && lines[i].trim() === "") break;
      }
      if (last >= 0) {
        const domain = headerValueError(name, value);
        if (domain) return { error: `set-header: ${domain}`, cause: "argument" };
        lines.splice(last + 1, 0, `**${name}:** ${value}`.replace(/\s+$/, ""));
        return { text: lines.join("\n"), summary: `add ${name}: ${value}` };
      }
    }
    return { error: `set-header: no "**${name}:**" header in the spec to set` };
  }
  // The domain is the SPEC's (bare bold header). The list form
  // (`- **Status:** proposed`) is a proposal's or an ADR's, whose Status
  // has a lifecycle of its own (proposed -> applied, accepted, superseded).
  const listForm = /^\s*-/.test(text.match(re)?.[1] ?? "");
  const domain = listForm ? null : headerValueError(name, value);
  // `cause: "argument"` marks an error about the value supplied, not about
  // the document: `spec set` answers it as USAGE, a delta as a defect of
  // the work (ADR 0018).
  if (domain) return { error: `set-header: ${domain}`, cause: "argument" };
  const next = text.replace(re, (_m, prefix) => `${prefix} ${value}`.replace(/\s+$/, ""));
  return { text: next, summary: `set ${name}: ${value}` };
}

// The headers whose value is a comma-separated list the CLI parses
// (`parseSourceGlobs`, `parseDependsOn`, the Realizes anchors). Change 0318,
// field report P40: append-header joined them with "; ", and the Source
// globs read the joined pair as one glob that matched nothing.
const LIST_HEADERS = new Set(["Source", "Depends on", "Realizes"]);

/**
 * append-header <Name>: <text> — add to a header's value, or set it when it
 * is empty, absent or "n/a" (change 0311, field report P14: every change
 * rewrote a paragraph-long Implementation header to add a clause). A list
 * header (Source, Depends on, Realizes) joins with ", " and skips an item it
 * already holds; a prose header joins with "; " (change 0318).
 * @param {string} text
 * @param {string} name
 * @param {string} value
 */
export function appendHeader(text, name, value) {
  const re = HEADER_RE(name);
  const m = text.match(re);
  const current = m ? (m[2] ?? "").trim() : "";
  const list = LIST_HEADERS.has(name);
  if (!m || current === "" || current === "—" || (list && /^n\/a\b/i.test(current))) {
    const set = setHeader(text, name, value, { create: true });
    return set.error ? { error: set.error.replace("set-header", "append-header"), cause: set.cause } : { text: set.text, summary: `append ${name}: ${value}` };
  }
  if (list) {
    const bare = (/** @type {string} */ s) => s.trim().replace(/^`|`$/g, "").trim();
    const held = new Set(current.replace(/\.\s*$/, "").split(",").map(bare));
    const fresh = value.split(",").map((v) => v.trim()).filter((v) => v !== "" && !held.has(bare(v)));
    if (fresh.length === 0) return { text, summary: `append ${name}: ${value} (already listed)` };
    const next = text.replace(re, (_m, prefix) => `${prefix} ${current.replace(/[,;.]\s*$/, "")}, ${fresh.join(", ")}`);
    return { text: next, summary: `append ${name}: ${fresh.join(", ")}` };
  }
  // A state header (Status, Implementation) holds one state and a note
  // (change 0342, dogfood round 7: "partial" + a clause became "partial;
  // …", which validate refuses after the close archived): the clause joins
  // the note — after " — " when there is none yet — and a value that is
  // itself a state is a set-header, not an append.
  const stateHeader = headerValueError(name, "x") !== null && !/^\s*-/.test(m[1] ?? "");
  if (stateHeader) {
    if (headerValueError(name, value) === null) {
      return { error: `append-header adds to the note of ${name}, and "${value}" is a new state — set it instead: --op "set-header ${name}: ${value}"`, cause: "argument" };
    }
    const bare = current.replace(/[;.]\s*$/, "");
    const joined = /\s[—-]\s/.test(bare) ? `${bare}; ${value}` : `${bare} — ${value}`;
    const domain = headerValueError(name, joined);
    if (domain) return { error: `append-header: ${domain}`, cause: "argument" };
    return { text: text.replace(re, (_m, prefix) => `${prefix} ${joined}`), summary: `append ${name}: ${value}` };
  }
  const next = text.replace(re, (_m, prefix) => `${prefix} ${current.replace(/[;.]\s*$/, "")}; ${value}`);
  return { text: next, summary: `append ${name}: ${value}` };
}

// The sections a section op may write: every `## ` section but the two
// whose items have ops of their own and numbers other ops resolve.
const SECTION_OWNED = [
  [/^requirements\b/i, "append-requirement / replace-requirement"],
  [/^acceptance criteria\b/i, "append-criterion / replace-criterion"],
];

/**
 * append-section / replace-section (change 0319): write a prose section's
 * body. The heading is matched exactly or by its start ("Out of scope"
 * finds "Out of scope for this spec"), case-insensitive. HTML comments in
 * the body stay; the template's bare "-" placeholder goes. Append adds a
 * line after the last written one (a bullet right under a bullet, anything
 * else as a new paragraph); replace swaps the written body and reports what
 * it took out.
 * @param {string} text
 * @param {string} heading
 * @param {string} value
 * @param {boolean} replace
 */
export function sectionOp(text, heading, value, replace) {
  const verb = replace ? "replace-section" : "append-section";
  const all = listSections(text);
  const want = heading.toLowerCase();
  const exact = all.filter((h) => h.toLowerCase() === want);
  const starts = all.filter((h) => h.toLowerCase().startsWith(want));
  const found = exact.length === 1 ? exact[0] : starts.length === 1 ? starts[0] : null;
  if (!found) {
    return { error: `${verb}: ${starts.length > 1 ? `"${heading}" matches ${starts.map((h) => `"${h}"`).join(", ")}` : `no "## ${heading}" section`} — the spec's sections: ${all.join(", ")}` };
  }
  const owned = SECTION_OWNED.find(([re]) => /** @type {RegExp} */ (re).test(found));
  if (owned) return { error: `${verb}: "## ${found}" is written by ${owned[1]}, which keep its numbering` };
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+/.test(l) && l.replace(/^##\s+/, "").trim() === found);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) if (/^#{1,2}\s+/.test(lines[i])) { end = i; break; }
  const body = lines.slice(start + 1, end);
  // Which body lines sit inside an HTML comment: those stay where they are.
  /** @type {boolean[]} */
  const inComment = [];
  let open = false;
  for (const l of body) {
    const starts = l.includes("<!--");
    inComment.push(open || starts);
    if (starts) open = !l.slice(l.lastIndexOf("<!--")).includes("-->");
    else if (open && l.includes("-->")) open = false;
  }
  const written = body.map((l, i) => (inComment[i] || l.trim() === "-" ? "" : l));
  const old = written.filter((l) => l.trim() !== "").map((l) => l.trim()).join(" ");
  const comments = body.filter((_l, i) => inComment[i]);
  let out;
  if (replace || old === "") {
    out = [...comments, ...(comments.length > 0 ? [""] : []), value, ""];
  } else {
    const kept = body.filter((l, i) => !(!inComment[i] && l.trim() === "-"));
    let last = kept.length - 1;
    while (last >= 0 && kept[last].trim() === "") last--;
    const bullet = /^\s*[-*]\s/;
    const glue = bullet.test(value) && bullet.test(kept[last] ?? "") ? [] : [""];
    out = [...kept.slice(0, last + 1), ...glue, value, ""];
  }
  const next = [...lines.slice(0, start + 1), "", ...out.filter((l, i) => !(i === 0 && l === "")), ...lines.slice(end)];
  // One blank line between the heading and the body, none doubled.
  const joined = next.join("\n").replace(new RegExp(`(^##\\s+${found.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n)\\n{2,}`, "m"), "$1\n");
  return replace && old !== ""
    ? { text: joined, summary: `replace-section ${found}`, replaced: { verb, label: `"${found}"`, old, now: value } }
    : { text: joined, summary: `append-section ${found}` };
}

export function bumpVersion(text, level) {
  const re = HEADER_RE("Version");
  const m = text.match(re);
  if (!m) return { error: "bump-version: no **Version:** header in the spec" };
  const cur = (m[2] ?? "").trim();
  const parts = cur.split(".").map((x) => Number(x));
  if (parts.length !== 3 || parts.some((x) => !Number.isInteger(x))) {
    return { error: `bump-version: current version "${cur}" is not semver X.Y.Z` };
  }
  let [maj, min, pat] = parts;
  if (level === "major") { maj += 1; min = 0; pat = 0; }
  else if (level === "minor") { min += 1; pat = 0; }
  else { pat += 1; }
  const next = `${maj}.${min}.${pat}`;
  const out = text.replace(re, (_m, prefix) => `${prefix} ${next}`);
  return { text: out, summary: `bump-version ${level}: ${cur} -> ${next}` };
}

// The acceptance-criteria block: lines under "## Acceptance criteria" that
// begin with "<n>. ". Returns { start, end, items: [{ n, lineIndex, line }] }
// where lines is the full split array. Null when the section is absent.
function locateCriteria(text) {
  const lines = text.split(/\r?\n/);
  let inSection = false;
  let sectionStart = -1;
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^##\s+/.test(line)) {
      if (inSection) { inSection = false; }
      if (/^##\s+Acceptance criteria\b/i.test(line)) { inSection = true; sectionStart = i; }
      continue;
    }
    if (!inSection) continue;
    const m = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
    if (m) items.push({ n: Number(m[2]), lineIndex: i, indent: m[1] });
  }
  if (sectionStart < 0) return null;
  return { lines, items };
}

// set-criterion <n>: <mark> — replace the [mark] token on criterion n.
// Accepts "verified"/"[verified]"; if the criterion has no [..] token, one
// is inserted right after the "n. " prefix.
export function setCriterionMark(text, n, markRaw) {
  const loc = locateCriteria(text);
  if (!loc) return { error: "set-criterion: spec has no '## Acceptance criteria' section" };
  const item = loc.items.find((it) => it.n === n);
  if (!item) return { error: `set-criterion: no criterion #${n} found`, cause: "argument" };
  const mark = markRaw.replace(/^\[|\]$/g, "").trim();
  const domain = criterionMarkError(mark);
  if (domain) return { error: `set-criterion: ${domain}`, cause: "argument" };
  const line = loc.lines[item.lineIndex];
  let next;
  if (/\[[^\]]*\]/.test(line)) {
    next = line.replace(/\[[^\]]*\]/, `[${mark}]`);
  } else {
    next = line.replace(/^(\s*\d+\.\s+)/, `$1[${mark}] `);
  }
  loc.lines[item.lineIndex] = next;
  return { text: loc.lines.join("\n"), summary: `set-criterion ${n}: ${mark}` };
}

/**
 * Append " — verified by `a`, `b`" to the last line of criterion n
 * (change 0302: `spec set --criterion "2:verified:test/x.test.js"`).
 * @param {string} text
 * @param {number} n
 * @param {string[]} paths
 */
export function citeCriterion(text, n, paths) {
  const loc = locateCriteria(text);
  if (!loc) return { error: "set-criterion: spec has no '## Acceptance criteria' section" };
  const item = loc.items.find((it) => it.n === n);
  if (!item) return { error: `set-criterion: no criterion #${n} found`, cause: "argument" };
  const end = endOfItem(loc.lines, item.lineIndex);
  // A criterion that already says "verified by" gains the new paths after
  // its own, never a second "— verified by" (round-5 dogfood).
  const whole = loc.lines.slice(item.lineIndex, end + 1).join("\n");
  // A path the criterion already names without backticks is quoted where it
  // stands, not cited a second time (change 0343: "verified by
  // test/a.test.js, `test/a.test.js`").
  const bareRe = (/** @type {string} */ p) => new RegExp(`(^|[\\s(,])${escapeRe(p)}(?=$|[\\s),.;])`);
  const quoted = paths.filter((p) => !whole.includes(`\`${p}\``) && bareRe(p).test(whole));
  for (const p of quoted) {
    for (let i = item.lineIndex; i <= end; i++) {
      if (bareRe(p).test(loc.lines[i])) { loc.lines[i] = loc.lines[i].replace(bareRe(p), (_m, pre) => `${pre}\`${p}\``); break; }
    }
  }
  const fresh = paths.filter((p) => !whole.includes(`\`${p}\``) && !quoted.includes(p));
  if (fresh.length === 0) {
    return { text: loc.lines.join("\n"), summary: quoted.length > 0 ? `criterion ${n} cites ${quoted.join(", ")} (quoted where it stood)` : `criterion ${n} already cites ${paths.join(", ")}` };
  }
  const list = fresh.map((p) => `\`${p}\``).join(", ");
  loc.lines[end] = /\bverified by\b/i.test(whole)
    ? `${loc.lines[end].replace(/[\s.]+$/, "")}, ${list}`
    : `${loc.lines[end].replace(/\s+$/, "")} — verified by ${list}`;
  return { text: loc.lines.join("\n"), summary: `criterion ${n} cites ${paths.join(", ")}` };
}

// replace-criterion <n>: <text> — replace the prose of criterion n (keeping
// its "n. " numbering).
export function replaceCriterion(text, n, value) {
  const loc = locateCriteria(text);
  if (!loc) return { error: "replace-criterion: spec has no '## Acceptance criteria' section" };
  const item = loc.items.find((it) => it.n === n);
  if (!item) return { error: `replace-criterion: no criterion #${n} found` };
  // The whole item, continuation lines included (change 0206) — the lesson
  // `replace-requirement` learned, which this verb never picked up: a
  // criterion wrapped over three lines kept its old second and third lines
  // under the new first one, so the spec stated a proof and then the
  // previous proof's tail.
  const end = endOfItem(loc.lines, item.lineIndex);
  const old = loc.lines.slice(item.lineIndex, end + 1).map((l) => l.trim()).join(" ").replace(/^\d+\.\s+/, "");
  loc.lines.splice(item.lineIndex, end - item.lineIndex + 1, `${item.indent}${n}. ${value}`);
  return { text: loc.lines.join("\n"), summary: `replace-criterion ${n}`,
    replaced: { verb: "replace-criterion", label: `#${n}`, old, now: value } };
}

// remove-criterion <n> — delete criterion n, continuation lines included,
// and renumber the ones after it so the list stays 1..N (change 0206). A
// spec only ever grew: there was no verb to take a criterion out, so a
// superseded one stayed beside its replacement for good.
export function removeCriterion(text, n) {
  const loc = locateCriteria(text);
  if (!loc) return { error: "remove-criterion: spec has no '## Acceptance criteria' section" };
  const item = loc.items.find((it) => it.n === n);
  if (!item) return { error: `remove-criterion: no criterion #${n} found` };
  const end = endOfItem(loc.lines, item.lineIndex);
  const lines = loc.lines;
  for (const it of loc.items) {
    if (it.n > n) lines[it.lineIndex] = lines[it.lineIndex].replace(/^(\s*)\d+\./, `$1${it.n - 1}.`);
  }
  lines.splice(item.lineIndex, end - item.lineIndex + 1);
  return { text: lines.join("\n"), summary: `remove-criterion ${n} (${loc.items.length - n} renumbered)` };
}

// The `### <Section>` blocks under `## Requirements (EARS)`. Returns
// { lines, sections: { <token>: { headingIndex, endIndex, bullets: [lineIndex] } } }
// or null when the Requirements section is absent. A section's token is the
// first word of its heading, folded through SECTIONS ("Unwanted-behavior
// (must-not)" -> "unwanted"). endIndex is exclusive: the line index of the
// next heading (### or ##) after the section, or lines.length.
function locateRequirements(text) {
  const lines = text.split(/\r?\n/);
  let inRequirements = false;
  let current = null;
  const sections = {};
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^##\s+/.test(line) && !/^###/.test(line)) {
      if (current) { current.endIndex = i; current = null; }
      inRequirements = /^##\s+Requirements\b/i.test(line);
      continue;
    }
    if (!inRequirements) continue;
    const h = line.match(/^###\s+(\S+)/);
    if (h) {
      if (current) current.endIndex = i;
      const token = SECTIONS[h[1].toLowerCase().replace(/[^a-z-]/g, "")] ?? null;
      current = { headingIndex: i, endIndex: lines.length, bullets: /** @type {number[]} */ ([]) };
      if (token) sections[token] = current;
      continue;
    }
    if (current && /^\s*-(\s|$)/.test(line)) current.bullets.push(i);
  }
  return Object.keys(sections).length > 0 || /^##\s+Requirements\b/im.test(text)
    ? { lines, sections }
    : null;
}

// A list item may wrap over indented continuation lines ("- When X,\n
// the system shall ..."). Inserting right after the item's FIRST line
// splits it from its continuation — the bug the 0.13.0 dogfood close
// caught on this very repo's cli spec. From the item's first line, the
// item ends after every following line that is indented content.
function endOfItem(lines, startIndex) {
  let i = startIndex;
  while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) i += 1;
  return i;
}

// The EARS subsections in the order the spec template lays them out. A
// created subsection goes where a reader expects it, not at the end.
const EARS_ORDER = ["ubiquitous", "event", "state", "unwanted", "optional"];
const EARS_HEADINGS = {
  ubiquitous: "### Ubiquitous",
  event: "### Event-driven",
  state: "### State-driven",
  unwanted: "### Unwanted-behavior (must-not)",
  optional: "### Optional",
};

// Create an absent `### <EARS>` subsection under `## Requirements (EARS)`,
// carrying its first requirement, in canonical order: after the last
// existing subsection that precedes it, or ahead of them all when none
// does. The requirement goes in with the heading rather than in a second
// pass, so the blank lines around the new block are exact.
function createEarsSubsection(loc, section, value) {
  const heading = EARS_HEADINGS[section];
  if (!heading) return { error: `append-requirement: unknown EARS subsection "${section}"` };
  const lines = [...loc.lines];

  let insertAt = null;
  const rank = EARS_ORDER.indexOf(section);
  for (const token of EARS_ORDER.slice(0, rank).reverse()) {
    const prior = loc.sections[token];
    if (prior) {
      // End of that subsection, trimmed back past the blank lines it trails.
      let end = Math.min(prior.endIndex, lines.length);
      while (end > prior.headingIndex + 1 && lines[end - 1].trim() === "") end -= 1;
      insertAt = end;
      break;
    }
  }
  if (insertAt === null) {
    // Nothing precedes it: place it ahead of whichever subsection currently
    // comes first, or directly under the Requirements heading.
    const first = EARS_ORDER.map((t) => loc.sections[t]).find(Boolean);
    if (first) {
      insertAt = first.headingIndex;
    } else {
      const reqIndex = lines.findIndex((l) => /^##\s+Requirements\b/i.test(l));
      if (reqIndex < 0) return { error: "append-requirement: spec has no '## Requirements (EARS)' section" };
      insertAt = reqIndex + 1;
    }
  }

  // Exactly one blank line on each side, borrowing whichever the
  // insertion point already provides rather than adding a second.
  const block = [heading, "", `- ${value}`];
  if (insertAt > 0 && lines[insertAt - 1].trim() !== "") block.unshift("");
  if (lines[insertAt] !== undefined && lines[insertAt].trim() !== "") block.push("");
  lines.splice(insertAt, 0, ...block);
  return { text: lines.join("\n") };
}

// append-requirement <section>: <text> — add "- <text>" at the end of the
// EARS subsection. A lone "-" placeholder bullet (the untouched scaffold) is
// replaced instead of appended after, so the first real requirement does not
// land under an empty stub.
export function appendRequirement(text, section, value) {
  let loc = locateRequirements(text);
  if (!loc) return { error: "append-requirement: spec has no '## Requirements (EARS)' section" };
  if (!loc.sections[section]) {
    // The subsection does not exist yet. Refusing here is a dead end: the
    // author cannot hand-edit the spec (AGENTS.md forbids editing specs
    // outside a delta) and no op creates a subsection, so a spec that was
    // split — losing the EARS headings it had no requirements for — could
    // never receive one again. Create it, in canonical EARS order.
    const created = createEarsSubsection(loc, section, value);
    if (created.error) return created;
    return {
      text: created.text,
      summary: `append-requirement ${section} (created subsection): ${value.slice(0, 44)}`,
    };
  }
  const sec = loc.sections[section];
  const placeholder = sec.bullets.length === 1 && /^\s*-\s*$/.test(loc.lines[sec.bullets[0]]);
  if (placeholder) {
    loc.lines[sec.bullets[0]] = `- ${value}`;
  } else if (sec.bullets.length > 0) {
    loc.lines.splice(endOfItem(loc.lines, sec.bullets[sec.bullets.length - 1]) + 1, 0, `- ${value}`);
  } else {
    // Empty section: insert after the heading (skipping one blank line if present).
    let at = sec.headingIndex + 1;
    while (at < sec.endIndex && loc.lines[at].trim() === "") at += 1;
    // The blank line the next heading had is now above the bullet: give it
    // one back (dogfood round 7: "- …" ran into "### Optional").
    const next = loc.lines[at] ?? "";
    const insert = [`- ${value}`];
    if (at === sec.headingIndex + 1) insert.unshift("");
    if (next.trim() !== "") insert.push("");
    loc.lines.splice(at, 0, ...insert);
  }
  return { text: loc.lines.join("\n"), summary: `append-requirement ${section}: ${value.slice(0, 60)}` };
}

// replace-requirement <section> <n>: <text> — replace the nth bullet (1-based)
// of the EARS subsection.
export function replaceRequirement(text, section, n, value) {
  const loc = locateRequirements(text);
  if (!loc) return { error: "replace-requirement: spec has no '## Requirements (EARS)' section" };
  const sec = loc.sections[section];
  if (!sec) return { error: `replace-requirement: no '### ${section}...' subsection found under Requirements` };
  const real = sec.bullets.filter((i) => !/^\s*-\s*$/.test(loc.lines[i]));
  if (n > real.length) {
    return { error: `replace-requirement: section "${section}" has ${real.length} requirement${real.length === 1 ? "" : "s"}, no #${n}` };
  }
  // REPLACE THE WHOLE ITEM, continuation lines included.
  //
  // Writing only the first line leaves the old bullet's wrapped prose sitting
  // under the new one, indented, reading as part of it. That is not cosmetic:
  // the orphan is the PREVIOUS version of the requirement, so the spec ends up
  // stating a contract and then contradicting it two lines later, and a spec
  // is the one artifact this framework asks everyone to trust.
  //
  // It had already happened four times in this repository's own tree before
  // anyone noticed — twice in `gates` (a closing sequence missing its review
  // and runtime steps, a doctor set missing its runtime row) and once in
  // `insight`, all three describing older behaviour beside the current one.
  //
  // `append-requirement` learned this in 0.13.0 and got `endOfItem`; this verb
  // was written afterwards and never picked it up.
  const start = real[n - 1];
  const indent = loc.lines[start].match(/^(\s*)/)[1];
  const end = endOfItem(loc.lines, start);
  const old = loc.lines.slice(start, end + 1).map((l) => l.trim()).join(" ").replace(/^-\s+/, "");
  loc.lines.splice(start, end - start + 1, `${indent}- ${value}`);
  return { text: loc.lines.join("\n"), summary: `replace-requirement ${section} ${n}`,
    replaced: { verb: "replace-requirement", label: `${section} ${n}`, old, now: value } };
}

/**
 * extend-requirement (change 0322): the requirement as it stands, with the
 * text added before its closing period — after ", " unless the text starts
 * with its own punctuation — and before a closing parenthetical such as
 * "(ADR 0037)", which belongs to the whole sentence. Written through
 * replaceRequirement, so continuation lines go with it; the echo says what
 * it extended.
 * @param {string} text
 * @param {string} section
 * @param {number} n
 * @param {string} value
 */
export function extendRequirement(text, section, n, value) {
  const loc = locateRequirements(text);
  if (!loc) return { error: "extend-requirement: spec has no '## Requirements (EARS)' section" };
  const sec = loc.sections[section];
  if (!sec) return { error: `extend-requirement: no '### ${section}...' subsection found under Requirements` };
  const real = sec.bullets.filter((i) => !/^\s*-\s*$/.test(loc.lines[i]));
  if (n > real.length) {
    return { error: `extend-requirement: section "${section}" has ${real.length} requirement${real.length === 1 ? "" : "s"}, no #${n}` };
  }
  const start = real[n - 1];
  const old = loc.lines.slice(start, endOfItem(loc.lines, start) + 1).map((l) => l.trim()).join(" ").replace(/^-\s+/, "");
  const m = old.match(/^(.*?)(\s*\([^()]*\))?([.;]?)\s*$/s);
  const body = (m?.[1] ?? old).replace(/[,;]\s*$/, "");
  const tail = `${m?.[2] ?? ""}${m?.[3] || "."}`;
  const glue = /^[,;:]/.test(value) ? "" : ", ";
  const now = `${body}${glue}${value.replace(/[.]\s*$/, "")}${tail}`;
  const r = replaceRequirement(text, section, n, now);
  if (r.error) return { error: r.error.replace("replace-requirement", "extend-requirement") };
  return { text: r.text, summary: `extend-requirement ${section} ${n}`,
    replaced: { verb: "extend-requirement", label: `${section} ${n}`, old, now } };
}

// remove-requirement <section> <n> — delete the nth bullet (1-based) of the
// EARS subsection, continuation lines included (change 0206). The heading
// stays even when it empties: `append-requirement` can fill it again.
export function removeRequirement(text, section, n) {
  const loc = locateRequirements(text);
  if (!loc) return { error: "remove-requirement: spec has no '## Requirements (EARS)' section" };
  const sec = loc.sections[section];
  if (!sec) return { error: `remove-requirement: no '### ${section}...' subsection found under Requirements` };
  const real = sec.bullets.filter((i) => !/^\s*-\s*$/.test(loc.lines[i]));
  if (n > real.length) {
    return { error: `remove-requirement: section "${section}" has ${real.length} requirement${real.length === 1 ? "" : "s"}, no #${n}` };
  }
  const start = real[n - 1];
  loc.lines.splice(start, endOfItem(loc.lines, start) - start + 1);
  return { text: loc.lines.join("\n"), summary: `remove-requirement ${section} ${n}` };
}

// append-criterion <text> — add a new numbered criterion after the last one
// in the section.
export function appendCriterion(text, value) {
  const loc = locateCriteria(text);
  if (!loc) return { error: "append-criterion: spec has no '## Acceptance criteria' section" };
  if (loc.items.length === 0) {
    return { error: "append-criterion: no existing numbered criterion to append after" };
  }
  const leadingMark = String(value).match(/^\s*\[([^\]]*)\]/);
  if (leadingMark) {
    const domain = criterionMarkError(leadingMark[1]);
    if (domain) return { error: `append-criterion: ${domain}` };
  }
  const last = loc.items[loc.items.length - 1];
  const nextN = Math.max(...loc.items.map((it) => it.n)) + 1;
  loc.lines.splice(endOfItem(loc.lines, last.lineIndex) + 1, 0, `${last.indent}${nextN}. ${value}`);
  return { text: loc.lines.join("\n"), summary: `append-criterion ${nextN}` };
}

/**
 * The size of a spec, as `work --consolidate` reports it (change 0206):
 * lines, real requirement bullets per EARS subsection, and criteria.
 * @param {string} text
 */
export function specShape(text) {
  const req = locateRequirements(text);
  const sections = {};
  let requirements = 0;
  for (const token of EARS_ORDER) {
    const sec = req?.sections[token];
    if (!sec) continue;
    const n = sec.bullets.filter((i) => !/^\s*-\s*$/.test(req.lines[i])).length;
    sections[token] = n;
    requirements += n;
  }
  const crit = locateCriteria(text);
  return { lines: text.split(/\r?\n/).length, requirements, sections, criteria: crit ? crit.items.length : 0 };
}

/**
 * What a new capability's body still carries from the spec template (change
 * 0403): a Realizes header that is the template's `<…>` text, a Purpose with
 * nothing but the template's comment. The close would write either into the
 * spec as is — two agents found them only by reading the file.
 * @param {string} body
 * @returns {Array<{ name: string, fix: string }>}
 */
export function templateLeftovers(body) {
  const out = [];
  const realizes = String(body).match(/^\*\*Realizes:\*\*\s*(.*)$/m)?.[1] ?? "";
  if (/^<.*>$/.test(realizes.trim())) out.push({ name: "Realizes", fix: `--op "set-header Realizes: <a product.md anchor, or n/a — why>"` });
  const purpose = String(body).match(/^##\s+Purpose\s*\r?\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m)?.[1];
  if (purpose !== undefined && purpose.replace(/<!--[\s\S]*?-->/g, "").trim() === "") out.push({ name: "Purpose", fix: `--op "replace-section Purpose: <one paragraph>"` });
  return out;
}
