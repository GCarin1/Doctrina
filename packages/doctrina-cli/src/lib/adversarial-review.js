// @ts-check
import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { runVerify } from "./task-receipts.js";
import { highRiskOf } from "./risk-approval.js";

// ADVERSARIAL REVIEW WITH REPRODUCTION (change 0372, plan item 5.1).
//
// A reviewer asked "is this right?" answers "looks good". A reviewer asked
// to BREAK the change, in fixed categories, and to hand over a command that
// shows the break, gives the close something it can check: each finding in
// the change's `findings.md` carries a `Repro:` command; the close runs it;
// a reproduction that FAILS (exits non-zero) is a confirmed defect and stops
// the close. A finding without a reproduction is an opinion — said, never a
// gate. The review is read-only and wants a different model from the one
// that implemented; it is mandatory only for a change on a `Risk: high`
// capability, where its absence stops the close.

export const FINDINGS = "findings.md";

/** The fixed categories a finding names. */
export const CATEGORIES = Object.freeze({
  "error-path": "an error the code does not handle (bad input, missing file, failed call)",
  "unproven-criterion": "a criterion whose cited proof passes without exercising it",
  "edge-case": "a boundary the code gets wrong (empty, one, many, limits, encoding)",
  "contract-break": "a public surface (flag, output, file format, API) that changed for its callers",
  "security": "a flaw an attacker or a careless agent can use (injection, secret, bypass)",
});

/**
 * @typedef {{ line: number, category: string, claim: string, repro: string | null, errors: string[] }} Finding
 * @typedef {{ exists: boolean, reviewer: string | null, findings: Finding[], errors: string[] }} Findings
 */

/** Parse a findings.md text. */
export function parseFindings(/** @type {string} */ text) {
  /** @type {Findings} */
  const out = { exists: true, reviewer: null, findings: [], errors: [] };
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let section = "";
  lines.forEach((raw, i) => {
    const heading = raw.match(/^##\s+(.+?)\s*$/);
    if (heading) { section = heading[1].toLowerCase(); return; }
    const reviewer = raw.match(/^-\s+\*\*Reviewer:\*\*\s*(.*?)\s*$/);
    if (reviewer) { out.reviewer = reviewer[1] || null; return; }
    if (section !== "findings") return;
    const item = raw.match(/^[-*]\s+(.+?)\s*$/);
    if (!item || /^none\b/i.test(item[1])) return;
    const m = item[1].match(/^([a-z-]+):\s*(.*)$/);
    /** @type {Finding} */
    const f = { line: i + 1, category: m?.[1] ?? "", claim: "", repro: null, errors: [] };
    const body = m ? m[2] : item[1];
    const r = body.match(/\s*(?:—|--|-)?\s*Repro:\s*`([^`]+)`\s*$/);
    f.claim = (r ? body.slice(0, r.index) : body).trim();
    f.repro = r ? r[1].trim() : null;
    if (!m || !(f.category in CATEGORIES)) f.errors.push(`line ${i + 1}: the category must be one of ${Object.keys(CATEGORIES).join(", ")}`);
    if (!f.repro) f.errors.push(`line ${i + 1}: no \`Repro: \\\`<command>\\\`\` — a finding without a reproduction is an opinion, not a gate`);
    out.findings.push(f);
  });
  return out;
}

/** The change's findings, or `exists: false` when no review was recorded. */
export function readFindings(/** @type {string} */ changeDir) {
  const file = path.join(changeDir, FINDINGS);
  if (!existsSync(file)) return /** @type {Findings} */ ({ exists: false, reviewer: null, findings: [], errors: [] });
  return parseFindings(readFileSync(file, "utf8"));
}

/** The high-risk capabilities that make the review mandatory for this change (empty: optional). */
export function reviewRequiredBy(/** @type {string} */ projectRoot, /** @type {string} */ changeDir) {
  return highRiskOf(projectRoot, changeDir);
}

/** The refusal for a change that needs a review and has none, or null. */
export function missingReviewRefusal(/** @type {string} */ projectRoot, /** @type {string} */ changeDir, /** @type {string} */ id) {
  const caps = reviewRequiredBy(projectRoot, changeDir);
  if (caps.length === 0 || readFindings(changeDir).exists) return null;
  return `${id} touches ${caps.length === 1 ? "a high-risk capability" : "high-risk capabilities"} (${caps.join(", ")}) and has no adversarial review — ` +
    `\`doctrina review --change ${id} --adversarial\` prints the brief; the reviewer writes .doctrina/changes/${id}/${FINDINGS} ("- none" under ## Findings when nothing broke)`;
}

/**
 * Run every finding's reproduction. A repro that exits non-zero confirms the finding.
 * @param {string} projectRoot
 * @param {string} changeDir
 * @param {{ sink?: { write(chunk: string): any }, announce?: (f: Finding) => void, timeoutMs?: number }} [opts]
 */
export async function runFindings(projectRoot, changeDir, opts = {}) {
  const parsed = readFindings(changeDir);
  /** @type {Array<Finding & { exit: number | null, timedOut: boolean, confirmed: boolean }>} */
  const ran = [];
  for (const f of parsed.findings) {
    if (!f.repro || f.errors.length > 0) continue;
    opts.announce?.(f);
    const r = await runVerify(f.repro, projectRoot, { sink: opts.sink, ...(opts.timeoutMs ? { timeoutMs: opts.timeoutMs } : {}) });
    ran.push({ ...f, exit: r.exit, timedOut: r.timedOut, confirmed: r.exit !== 0 });
  }
  return {
    parsed,
    ran,
    confirmed: ran.filter((f) => f.confirmed),
    opinions: parsed.findings.filter((f) => f.errors.length > 0),
  };
}

/** The brief a read-only reviewer runs from — a different model from the one that implemented. */
export function reviewerBrief(/** @type {string} */ id, /** @type {string[]} */ highRisk) {
  return [
    `Adversarial review of change ${id}${highRisk.length ? ` — mandatory: it touches ${highRisk.join(", ")} (Risk: high)` : ""}`,
    "",
    "Run it with a DIFFERENT model from the one that implemented the change, read-only: you change no code.",
    "Your job is to break the change, not to approve it. Look in exactly these categories:",
    ...Object.entries(CATEGORIES).map(([k, v]) => `  - ${k}: ${v}`),
    "",
    `Read: \`doctrina context <cap> --for "<the change>" --concat\`, the diff, \`doctrina change check ${id}\`.`,
    `Write .doctrina/changes/${id}/${FINDINGS}, one finding per line, each with a command that FAILS while the defect is there:`,
    "",
    `  # Findings — ${id}`,
    "",
    "  - **Reviewer:** <the model or person that reviewed>",
    "",
    "  ## Findings",
    "",
    "  - edge-case: an empty list crashes the parser — Repro: `node --test test/parser-empty.test.js`",
    "",
    "Write `- none` under ## Findings when nothing broke. A finding without a Repro is an opinion: shown, never a gate.",
    `The close runs every Repro: one that fails stops \`doctrina close ${id}\`; one that passes is not reproduced.`,
  ];
}
