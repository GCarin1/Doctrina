// @ts-check
import { closeCoverageGaps } from "./coverage-model.js";
import { checkDocsImpact, checkChangelogImpact, docsRemedy, signalSites } from "./docs-impact.js";
import { projectedSpecs } from "./change-ops.js";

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
  const gaps = closeCoverageGaps(projectRoot, changeDir, { texts: projectedSpecs(projectRoot, changeDir) });
  if (gaps.length > 0) {
    const files = [...new Set(gaps.map((g) => g.spec))].join(", ");
    refusals.push(`coverage would stop at ${gaps.map((g) => `${g.cap} #${g.n}`).join(", ")} — a criterion this change writes needs a cited proof (a path in backticks: a test, a signed-off [manual] check), or its spec declares "Implementation: planned — <why>"; write it in the delta (\`change delta --replace-criterion\`) or in ${files}`);
  }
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
