// @ts-check
// The adversarial review (change 0202).
//
// `review` asks whether the code moved without its spec. The adversary asks
// the opposite question of the change's own artifacts: would this hold up if
// someone tried to break it? It attacks a change by fixed categories, each
// a deterministic check with a location and a reason, and records what it
// found in `.doctrina/changes/<id>/findings.json`. A MATERIAL finding left
// open blocks the close; only a human waives one, with a reason, and the
// waiver survives a re-run because findings are keyed by fingerprint.
//
// Categories (severity):
//   unproven-criterion  (material) a delta's criterion cites no evidence, or a path that does not exist
//   ears-shape          (material) a requirement the EARS checker rejects for its section
//   affects-mismatch    (material) `Affects specs:` and the deltas name different capabilities
//   open-question       (material) the proposal still lists an open question
//   no-verification     (material) the proposal's Verification section has no box
//   vague-requirement   (minor)    a requirement carries a vague or weasel word
//   uncovered-task      (minor)    a code or tests task covers no criterion, in a change that maps coverage
//   unbounded-scope     (minor)    a bounded change whose write scope is everything

import path from "node:path";
import { createHash } from "node:crypto";
import { readdirSync, writeFileSync } from "node:fs";
import { getHeader, getSection, parseChecklist, parseOperation } from "./doc-model.js";
import { exists, isDir, isFile, read } from "./fs-ops.js";
import { checkEars } from "./ears.js";
import { vagueTerms } from "./clarity.js";
import { evidenceClause } from "./coverage-model.js";
import { parseMode, parseScope, parseTasks } from "./governance.js";

const FINDINGS_FILE = "findings.json";
const MATERIAL = new Set(["unproven-criterion", "ears-shape", "affects-mismatch", "open-question", "no-verification"]);
const SECTION_OF = { ubiquitous: "Ubiquitous", event: "Event-driven", state: "State-driven", unwanted: "Unwanted-behavior (must-not)", optional: "Optional" };

/**
 * Attack one change. Returns the findings, each `{ id, category, severity, where, message }`.
 */
export function attack(projectRoot, changeDir) {
  const found = [];
  const add = (category, where, message) => {
    const id = "A-" + createHash("sha256").update(`${category}\u0000${where}\u0000${message}`).digest("hex").slice(0, 8);
    found.push({ id, category, severity: MATERIAL.has(category) ? "material" : "minor", where, message });
  };
  const rel = (p) => path.relative(projectRoot, p).split(path.sep).join("/");
  const proposalPath = path.join(changeDir, "proposal.md");
  const proposal = isFile(proposalPath) ? read(proposalPath) : "";

  // Deltas: criteria, requirements, capabilities.
  const deltaCaps = [];
  const specsDir = path.join(changeDir, "specs");
  for (const cap of isDir(specsDir) ? readdirSync(specsDir).sort() : []) {
    const deltaPath = path.join(specsDir, cap, "delta.md");
    if (!isFile(deltaPath)) continue;
    deltaCaps.push(cap);
    const text = read(deltaPath).replace(/\r\n/g, "\n");
    const where = rel(deltaPath);
    const { criteria, requirements } = deltaContent(text, parseOperation(text));
    for (const crit of criteria) {
      // Only the paths after "verified by" are evidence; the ones before
      // describe the scenario — the rule coverage applies (change 0106).
      const clause = evidenceClause(crit) ?? crit;
      const cites = [...clause.matchAll(/`([^`\s]+\.[A-Za-z0-9]+)`/g)].map((m) => m[1]);
      if (cites.length === 0) {
        add("unproven-criterion", where, `criterion cites no evidence: "${clip(crit)}"`);
      } else {
        for (const p of cites) {
          if (!exists(path.join(projectRoot, p))) add("unproven-criterion", where, `criterion cites ${p}, which does not exist`);
        }
      }
    }
    for (const r of requirements) {
      const probe = `## Requirements (EARS)\n\n### ${r.section}\n\n- ${r.text}\n\n## End\n`;
      for (const f of checkEars(probe)) add("ears-shape", where, `${f.message}: "${clip(r.text)}"`);
      const vague = vagueTerms(r.text);
      if (vague.length) add("vague-requirement", where, `requirement uses ${vague.map((v) => `"${v}"`).join(", ")}: "${clip(r.text)}"`);
    }
  }

  // Affects specs vs deltas.
  const affects = (getHeader(proposal, "Affects specs") ?? "")
    .split(/[,\s]+/).filter((s) => /^[a-z0-9][a-z0-9-]*$/.test(s));
  if (!/^\(?\s*(none|n\/a)\b/i.test(getHeader(proposal, "Affects specs") ?? "")) {
    for (const cap of affects.filter((a) => !deltaCaps.includes(a))) {
      add("affects-mismatch", rel(proposalPath), `Affects specs names "${cap}" but the change carries no delta for it`);
    }
    for (const cap of deltaCaps.filter((d) => !affects.includes(d))) {
      add("affects-mismatch", rel(proposalPath), `a delta changes "${cap}" but Affects specs does not name it`);
    }
  }

  // Open questions and verification.
  const questions = String(getSection(proposal, "Open questions") ?? "").replace(/<!--[\s\S]*?-->/g, "").trim();
  if (questions && !/^(none|n\/a|nenhuma?)\.?$/i.test(questions)) {
    add("open-question", rel(proposalPath), `open questions remain: "${clip(questions.split(/\r?\n/)[0])}"`);
  }
  if (proposal && parseChecklist(proposal, { section: "Verification" }).length === 0) {
    add("no-verification", rel(proposalPath), "the Verification section has no checkbox — nothing states how the change is proven");
  }

  // Tasks and scope.
  const tasksPath = path.join(changeDir, "tasks.md");
  if (isFile(tasksPath)) {
    const tasks = parseTasks(read(tasksPath));
    if (tasks.some((t) => t.attrs.covers.length > 0)) {
      for (const t of tasks) {
        if ((t.attrs.kind === "code" || t.attrs.kind === "tests") && t.attrs.covers.length === 0) {
          add("uncovered-task", rel(tasksPath), `task ${t.id ?? `#${t.ordinal}`} (${t.attrs.kind}) covers no criterion`);
        }
      }
    }
  }
  const { mode } = parseMode(proposal);
  const scope = parseScope(proposal);
  if (mode === "bounded" && scope.write.some((g) => g === "**" || g === "*" || g === "./**")) {
    add("unbounded-scope", rel(proposalPath), "the bounded scope writes everything (`**`) — name the folders");
  }
  return found;
}

/** The criteria and requirements a delta adds, whatever its operation. */
function deltaContent(text, op) {
  const criteria = [];
  const requirements = [];
  if (op === "MODIFIED") {
    const ops = text.match(/```ops\n([\s\S]*?)```/)?.[1] ?? "";
    for (const line of ops.split("\n")) {
      const c = line.match(/^append-criterion\s+(?:\[[^\]]+\]\s*)?(.*)$/);
      if (c) criteria.push(c[1]);
      const r = line.match(/^(?:append|replace)-requirement\s+([a-z]+)(?:\s+\d+)?:\s*(.*)$/);
      if (r && SECTION_OF[r[1]]) requirements.push({ section: SECTION_OF[r[1]], text: r[2] });
    }
  } else if (op === "ADDED") {
    const body = text.slice(text.indexOf("\n---\n") + 5);
    let section = null;
    let inReq = false;
    let inCrit = false;
    for (const line of body.split("\n")) {
      if (/^##\s+/.test(line)) {
        inReq = /^##\s+Requirements/i.test(line);
        inCrit = /^##\s+Acceptance criteria/i.test(line);
        continue;
      }
      if (inReq && /^###\s+/.test(line)) section = line.replace(/^###\s+/, "").trim();
      else if (inReq && section && /^-\s+/.test(line)) requirements.push({ section, text: line.replace(/^-\s+/, "") });
      else if (inCrit && /^\d+\.\s+/.test(line)) criteria.push(line.replace(/^\d+\.\s+(?:\[[^\]]+\]\s*)?/, ""));
    }
  }
  return { criteria, requirements };
}

const clip = (s) => (s.length > 90 ? `${s.slice(0, 87)}...` : s);

/** The recorded findings and waivers, or an empty record. */
export function readFindings(changeDir) {
  const file = path.join(changeDir, FINDINGS_FILE);
  const empty = { findings: [], waived: {}, generated: null };
  if (!isFile(file)) return { ...empty, recorded: false };
  try {
    const raw = JSON.parse(read(file));
    return { findings: raw.findings ?? [], waived: raw.waived ?? {}, generated: raw.generated ?? null, recorded: true };
  } catch {
    return { ...empty, recorded: false };
  }
}

/** Record a fresh attack, keeping the waivers of findings that still exist. */
export function recordFindings(changeDir, findings, date) {
  const { waived } = readFindings(changeDir);
  const keep = Object.fromEntries(Object.entries(waived).filter(([id]) => findings.some((f) => f.id === id)));
  const record = { change: path.basename(changeDir), generated: date, findings, waived: keep };
  writeFileSync(path.join(changeDir, FINDINGS_FILE), JSON.stringify(record, null, 2) + "\n");
  return record;
}

/** Waive one finding with a reason. Returns the finding, or null when unknown. */
export function waiveFinding(changeDir, id, reason, date) {
  const rec = readFindings(changeDir);
  const f = rec.findings.find((x) => x.id === id);
  if (!f) return null;
  rec.waived[id] = { reason, date };
  const record = { change: path.basename(changeDir), generated: rec.generated, findings: rec.findings, waived: rec.waived };
  writeFileSync(path.join(changeDir, FINDINGS_FILE), JSON.stringify(record, null, 2) + "\n");
  return f;
}

/** Material findings neither fixed nor waived — the governance gate's input. */
export function openMaterialFindings(changeDir) {
  const { findings, waived } = readFindings(changeDir);
  return findings.filter((f) => f.severity === "material" && !waived[f.id]);
}
