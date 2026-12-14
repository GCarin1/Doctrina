// @ts-check
import { closeCoverageGaps } from "./coverage-model.js";
import { checkDocsImpact, checkChangelogImpact, docsRemedy, signalSites } from "./docs-impact.js";
import { projectedSpecs } from "./change-ops.js";
import path from "node:path";
import { readdirSync } from "node:fs";
import { isDir, isFile, read } from "./fs-ops.js";
import { getSection } from "./doc-model.js";
import { listHeader, specHeader } from "./scan.js";

/**
 * The gates that can stop a close AFTER its apply, asked before it (change
 * 0310, ADR 0037): the coverage of the specs as the deltas will leave them,
 * computed in memory, and the docs and changelog gates, which read only the
 * change. One function so `close` and `change check` ask the same question
 * (change 0341) — a check that printed "ready to close" over a change the
 * close then refused at coverage sent an agent into a second close.
 *
 * Each entry is one refusal line; a line starting with two spaces belongs to
 * the refusal above it.
 * @param {string} projectRoot
 * @param {string} changeDir
 * @returns {string[]}
 */
export function afterApplyRefusals(projectRoot, changeDir) {
  /** @type {string[]} */
  const refusals = [];
  const projected = projectedSpecs(projectRoot, changeDir);
  const gaps = closeCoverageGaps(projectRoot, changeDir, { texts: projected });
  if (gaps.length > 0) {
    const files = [...new Set(gaps.map((g) => g.spec))].join(", ");
    refusals.push(`coverage would stop at ${gaps.map((g) => `${g.cap} #${g.n}`).join(", ")} — a criterion this change writes needs a cited proof (a path in backticks: a test, a signed-off [manual] check), or its spec declares "Implementation: planned — <why>" (only planned defers a proof — partial and implemented ask for it; a proof that cannot pass, like a test that contradicts another, is the person's to decide: write it under ## Open questions and stop); write it in the delta (\`change delta --replace-criterion\`) or in ${files}`);
    // What the spec says once the delta lands (change 0405): an agent wrote
    // a bare "planned" in its delta and read "declare planned — <why>" as
    // already done.
    for (const cap of new Set(gaps.map((g) => g.cap))) {
      const impl = (specHeader(projected.get(cap) ?? "", "Implementation") ?? "").trim();
      if (impl) refusals.push(`  ${cap} reads "Implementation: ${impl}" once the delta lands` + (/^planned\s*$/i.test(impl) ? ` — a bare planned defers nothing: write "planned — <why>"` : ""));
    }
  }
  // The proposal's Affects specs agree with the deltas (change 0353; the
  // study branch's adversary found it material): a capability named and
  // never changed reads as changed in every view that trusts the header.
  for (const m of affectsMismatch(changeDir)) refusals.push(m);
  const docs = checkDocsImpact(projectRoot, changeDir);
  if (!docs.ok) {
    refusals.push(`the docs gate would stop it — it ${docs.reason}: ${docs.signals.join("; ")}`);
    for (const site of signalSites(projectRoot, changeDir, docs.signals)) refusals.push(`  named at ${site}`);
    refusals.push(`  ${docsRemedy(projectRoot)}; or, if the names are only MENTIONED, add \`- **Documented surface:** n/a — <why>\` to the proposal`);
  } else {
    const log = checkChangelogImpact(projectRoot, changeDir);
    if (!log.ok) refusals.push(`the changelog gate would stop it — it ${log.reason}: ${log.signals.join("; ")} — add an entry under the changelog's unreleased heading`);
  }
  return refusals;
}

/**
 * Where `Affects specs:` and the deltas disagree (change 0353): a capability
 * named with no delta for it, or a delta for one the header does not name.
 * A chore (`(none — chore)`) and an unwritten header say nothing to compare.
 * @param {string} changeDir
 * @returns {string[]}
 */
export function affectsMismatch(changeDir) {
  const proposalPath = path.join(changeDir, "proposal.md");
  if (!isFile(proposalPath)) return [];
  const header = (listHeader(read(proposalPath), "Affects specs") ?? "").trim();
  if (header === "" || /^\(?\s*(none|n\/a)\b/i.test(header) || header.includes("<")) return [];
  const named = header.split(/[,\s]+/).map((s) => s.replace(/[`.;]/g, "")).filter((s) => /^[a-z0-9][a-z0-9-]*$/.test(s));
  const specsDir = path.join(changeDir, "specs");
  const deltas = isDir(specsDir) ? readdirSync(specsDir).filter((cap) => isFile(path.join(specsDir, cap, "delta.md"))) : [];
  const id = path.basename(changeDir);
  const out = [];
  // The command that writes the header from the deltas (change 0382).
  const fix = `\`doctrina change fill ${id} --affects "${deltas.join(", ")}"\``;
  for (const cap of named.filter((n) => !deltas.includes(n))) {
    out.push(`the proposal's Affects specs names "${cap}", and the change carries no delta for it — ${fix} sets the header to the capabilities the deltas change, or write its delta (\`doctrina change delta ${id} ${cap} …\`)`);
  }
  for (const cap of deltas.filter((d) => !named.includes(d))) {
    out.push(`a delta changes "${cap}", and the proposal's Affects specs does not name it — ${fix}`);
  }
  return out;
}

/**
 * The open questions a proposal still lists (change 0353), one per line,
 * comments and "none" left out. Never a blocker: the person who asked for
 * the change decides them, so the close names them instead — a gate that
 * refused them taught an agent to delete the question (the study branch's
 * dogfood).
 * @param {string} changeDir
 * @returns {string[]}
 */
export function openQuestions(changeDir) {
  const proposalPath = path.join(changeDir, "proposal.md");
  if (!isFile(proposalPath)) return [];
  const body = String(getSection(read(proposalPath), "Open questions") ?? "").replace(/<!--[\s\S]*?-->/g, "");
  return body.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*]|\d+\.)\s+/, "").trim())
    .filter((l) => l !== "" && !/^(none|n\/a|nenhuma?)\.?$/i.test(l));
}
