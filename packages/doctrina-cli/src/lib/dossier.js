// @ts-check
import path from "node:path";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { readCost } from "./cost-ledger.js";
import { readExceptions } from "./person-decisions.js";
import { approvalState } from "./risk-approval.js";

// THE DOSSIER OF A CHANGE (change 0369, plan item 5.2).
//
// Almost everything a reviewer asks — what changed, who authorised it, how
// it is known to work — is already recorded by the time a change closes:
// the deltas, the receipts, the scope and its exceptions, the approval, the
// stops and the decisions that lifted them, the cost. The close gathers it
// in one place, beside the archived change: `dossier.md` for the pull
// request, `dossier.json` for an audit. Nothing new is asked of anyone.

const json = (/** @type {string} */ f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };

/**
 * Build the dossier of a change folder (open or archived).
 * @param {string} projectRoot
 * @param {string} changeDir
 * @param {string} id
 * @param {Array<{ gate: string, message: string }>} [waived] what the close went past
 */
export function buildDossier(projectRoot, changeDir, id, waived = []) {
  const proposal = existsSync(path.join(changeDir, "proposal.md")) ? readFileSync(path.join(changeDir, "proposal.md"), "utf8") : "";
  const title = proposal.match(/^# Change \S+ — (.+)$/m)?.[1]?.trim() ?? id;
  const lane = proposal.match(/^- \*\*Lane:\*\*\s*(\S+)/m)?.[1] ?? null;
  const why = (proposal.match(/## Why\n\n([\s\S]*?)\n\n## /)?.[1] ?? "").replace(/\s+/g, " ").trim();

  /** @type {Array<{ capability: string, criterion: string, proof: string | null }>} */
  const criteria = [];
  /** @type {Array<{ capability: string, requirement: string }>} */
  const requirements = [];
  const specs = path.join(changeDir, "specs");
  if (existsSync(specs)) {
    for (const cap of readdirSync(specs).sort()) {
      const delta = path.join(specs, cap, "delta.md");
      if (!existsSync(delta)) continue;
      const text = readFileSync(delta, "utf8");
      const added = /\*\*Operation:\*\*\s*ADDED/.test(text);
      const crit = added ? [...text.matchAll(/^\d+\.\s+(\[verified\][^\n]*)$/gm)].map((m) => m[1]) : [...text.matchAll(/^(?:append-criterion|replace-criterion \d+:)\s*(\[verified\][^\n]*)$/gm)].map((m) => m[1]);
      for (const c of crit) criteria.push({ capability: cap, criterion: c.replace(/\s+—\s+verified by .*$/, "").replace(/^\[verified\]\s*/, ""), proof: c.match(/verified by\s+`([^`]+)`/)?.[1] ?? null });
      const reqs = added ? [...text.matchAll(/^- (The system shall[^\n]*|When [^\n]*|If [^\n]*|While [^\n]*|Where [^\n]*)$/gm)].map((m) => m[1]) : [...text.matchAll(/^append-requirement \w+:\s*([^\n]*)$/gm)].map((m) => m[1]);
      for (const r of reqs) requirements.push({ capability: cap, requirement: r });
    }
  }
  const receipts = json(path.join(changeDir, "receipts.json")) ?? {};
  const tasks = Object.values(receipts.tasks ?? {}).map((/** @type {any} */ r) => ({
    task: r.task, text: r.text, kind: r.kind, command: r.command ?? null, seen: r.seen ?? null, ok: r.ok, runs: r.runs ?? (r.kind === "run" ? 1 : null),
    ...(r.verifyChanged?.length ? { verifyChanged: r.verifyChanged } : {}),
  }));
  const scopeEntries = [];
  if (existsSync(path.join(changeDir, "tasks.md"))) {
    for (const m of readFileSync(path.join(changeDir, "tasks.md"), "utf8").matchAll(/^\s*(?:[-*+]\s+)?Files:\s*(.+)$/gim)) scopeEntries.push(...m[1].split(",").map((x) => x.trim()).filter(Boolean));
  }
  const cost = readCost(projectRoot).filter((e) => e.change === id);
  const tokens = cost.reduce((s, e) => s + e.input + e.output + e.cacheRead + e.cacheWrite, 0);
  return {
    change: id, title, lane, why,
    requirements, criteria,
    tasks,
    scope: { declared: scopeEntries.length > 0 || (receipts.scope ?? []).length > 0, entries: [...new Set(scopeEntries)], added: receipts.scope ?? [] },
    approval: receipts.approval ? { at: receipts.approval.at } : null,
    // What the change needed, not only what it had (change 0394): a missing
    // approval read as "none was required".
    risk: (() => { const s = approvalState(projectRoot, changeDir); return { high: s.capabilities, approved: s.approved, stale: s.stale }; })(),
    exceptions: readExceptions(changeDir).map((e) => ({ points: e.points, reason: e.reason, at: e.at })),
    waived,
    unblocks: receipts.unblocks ?? [],
    cost: cost.length ? { tokens, perCriterion: criteria.length ? Math.round(tokens / criteria.length) : null } : null,
  };
}

/** The dossier as Markdown, for a pull request. */
export function dossierMarkdown(/** @type {ReturnType<typeof buildDossier>} */ d) {
  const L = [`# Dossier — ${d.change}`, "", `**${d.title}**${d.lane ? ` · lane ${d.lane}` : ""}`, ""];
  if (d.why) L.push(`**Why.** ${d.why}`, "");
  L.push("## What changed", "");
  if (d.requirements.length === 0) L.push("- no spec requirement changed");
  for (const r of d.requirements) L.push(`- ${r.capability}: ${r.requirement}`);
  L.push("", "## How it is known to work", "");
  if (d.criteria.length === 0) L.push("- no criterion was proven by this change");
  for (const c of d.criteria) L.push(`- ${c.capability}: ${c.criterion} — ${c.proof ? `\`${c.proof}\`` : "no proof cited"}`);
  if (d.tasks.length) {
    L.push("", "| Task | Proven by | Runs |", "|---|---|---|");
    for (const t of d.tasks) {
      const how = t.kind === "run" ? `\`${t.command}\`${t.ok ? "" : " (failing)"}` : t.kind === "manual" ? `declared by hand: ${t.seen}` : "no Verify line — someone's word";
      L.push(`| ${t.task}. ${String(t.text).replace(/\|/g, "\\|")} | ${how.replace(/\|/g, "\\|")} | ${t.runs ?? "—"} |`);
    }
  }
  // A Verify rewritten after it failed is what a reviewer looks at first.
  for (const t of d.tasks) for (const v of t.verifyChanged ?? []) L.push("", `Task ${t.task}'s Verify changed after ${v.failures} failure${v.failures === 1 ? "" : "s"}: \`${v.from}\` → \`${v.to}\``);
  L.push("", "## Scope", "");
  if (!d.scope.declared) L.push("- no declared scope (no card had a Files: line)");
  for (const e of d.scope.entries) L.push(`- ${e}`);
  for (const a of d.scope.added) L.push(`- ${a.path} — added: ${a.reason}`);
  L.push("", "## Who authorised it", "");
  const caps = d.risk.high.join(", ");
  if (caps && !d.risk.approved) L.push(`- **no valid approval**: it touches ${caps} (Risk: high)${d.risk.stale ? " and the plan changed after it was approved" : ""}`);
  else L.push(d.approval ? `- the plan was approved by a person at a terminal on ${d.approval.at.slice(0, 10)} (Risk: high)${caps ? ` — ${caps}` : ""}` : "- no approval was required (no Risk: high capability)");
  for (const e of d.exceptions) L.push(`- a person's exception on ${String(e.at).slice(0, 10)} (${e.points.join(", ")}): "${e.reason}"`);
  for (const u of d.unblocks) L.push(`- task ${u.task} was stopped after ${u.failures} failures and unblocked: "${u.reason}"`);
  if (d.waived.length) {
    L.push("", "## What the close went past", "");
    for (const w of d.waived) L.push(`- ${w.gate}: ${w.message}`);
  }
  L.push("", "## Cost", "");
  L.push(d.cost ? `- ${d.cost.tokens} tokens${d.cost.perCriterion !== null ? ` · ${d.cost.perCriterion} per proven criterion` : ""}` : "- not measured");
  return L.join("\n") + "\n";
}

/** Write dossier.md and dossier.json into a change folder. */
export function writeDossier(/** @type {string} */ projectRoot, /** @type {string} */ changeDir, /** @type {string} */ id, /** @type {Array<{ gate: string, message: string }>} */ waived = []) {
  const d = buildDossier(projectRoot, changeDir, id, waived);
  writeFileSync(path.join(changeDir, "dossier.md"), dossierMarkdown(d));
  writeFileSync(path.join(changeDir, "dossier.json"), JSON.stringify(d, null, 2) + "\n");
  return d;
}
