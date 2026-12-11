// @ts-check
// Lessons: the smallest unit of memory (change 0201).
//
// A skill is a procedure worth loading on demand. A LESSON is narrower: one
// rule learned from one failure — "the CI runner has no `jq`", "this API
// returns 200 with an error body" — attached to the capability it bites. It
// is a skill file with `kind: lesson` in its frontmatter, so it lives where
// skills live, is indexed like one, and costs nothing until loaded.
//
// Lessons sit at the BOTTOM of the authority chain (ADR 0031). A lesson that
// claims to override an ADR is a decision smuggled in as a note, so
// `validate` refuses it: supersede the ADR instead. A lesson reinforced
// often enough is a rule waiting to be promoted — into a spec requirement,
// an ADR, or a skill — and `skill audit` says which ones.
//
//   ---
//   name: ci-has-no-jq
//   kind: lesson
//   domain: gates
//   description: the CI image has no jq; parse JSON with node
//   reinforced: 2
//   last_reinforced: 2026-12-11
//   ---

import path from "node:path";
import { readdirSync } from "node:fs";
import { getSection, parseFrontmatter } from "./doc-model.js";
import { isDir, isFile, read } from "./fs-ops.js";
import { terms } from "./lexicon.js";

/** Reinforcements at which a lesson is a promotion candidate. */
export const PROMOTE_AT = 3;
/** Days without reinforcement after which a lesson is reported stale. */
export const STALE_DAYS = 90;
const MERGE_OVERLAP = 0.5;

/**
 * Every lesson under `.doctrina/skills/`.
 * @returns {{ name: string, rel: string, domain: string|null, reinforced: number, last: string|null, overrides: string|null, rule: string }[]}
 */
export function listLessons(projectRoot) {
  const dir = path.join(projectRoot, ".doctrina", "skills");
  if (!isDir(dir)) return [];
  const out = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".md")).sort()) {
    const text = read(path.join(dir, f));
    if ((parseFrontmatter(text, "kind") ?? "").toLowerCase() !== "lesson") continue;
    const reinforced = Number.parseInt(parseFrontmatter(text, "reinforced") ?? "0", 10);
    out.push({
      name: path.basename(f, ".md"),
      rel: `.doctrina/skills/${f}`,
      domain: parseFrontmatter(text, "domain"),
      reinforced: Number.isFinite(reinforced) ? reinforced : 0,
      last: parseFrontmatter(text, "last_reinforced"),
      overrides: parseFrontmatter(text, "overrides"),
      rule: ruleOf(text),
    });
  }
  return out;
}

// The rule a lesson states: its `## Rule` section, else its description —
// never a scaffold placeholder, which says nothing yet.
function ruleOf(text) {
  for (const raw of [getSection(text, "Rule"), parseFrontmatter(text, "description")]) {
    const v = String(raw ?? "").replace(/<!--[\s\S]*?-->/g, "").trim();
    if (v && !/^<[^<>]*>$/.test(v)) return v;
  }
  return "";
}

/** Validate's view of the lessons: `{ errors, warnings }`. */
export function lessonFindings(projectRoot, { cap = 7 } = {}) {
  const errors = [];
  const warnings = [];
  const lessons = listLessons(projectRoot);
  const specs = path.join(projectRoot, ".doctrina", "specs");
  const byDomain = new Map();
  for (const l of lessons) {
    if (l.overrides) {
      errors.push(`${l.rel}: a lesson cannot override "${l.overrides}" — lessons sit below ADRs, specs and contracts in the authority chain; supersede the ADR or change the spec instead`);
    }
    if (!l.domain) {
      warnings.push(`${l.rel}: lesson has no domain — set \`domain: <capability>\` so it loads with that capability's tasks`);
      continue;
    }
    if (!isFile(path.join(specs, l.domain, "spec.md"))) {
      warnings.push(`${l.rel}: lesson domain "${l.domain}" names no capability spec`);
    }
    byDomain.set(l.domain, [...(byDomain.get(l.domain) ?? []), l]);
  }
  for (const [domain, list] of byDomain) {
    if (list.length > cap) {
      warnings.push(`domain "${domain}" holds ${list.length} lessons (cap ${cap}) — promote or merge some (\`doctrina skill audit\`)`);
    }
  }
  return { errors, warnings };
}

/**
 * What to do with the lessons: promote the reinforced ones, merge the ones
 * that say the same thing about the same domain, retire the stale ones.
 */
export function lessonReport(projectRoot, today) {
  const lessons = listLessons(projectRoot);
  const promote = lessons.filter((l) => l.reinforced >= PROMOTE_AT).sort((a, b) => b.reinforced - a.reinforced);
  const stale = lessons.filter((l) => l.last && daysBetween(l.last, today) > STALE_DAYS);
  const merge = [];
  for (let i = 0; i < lessons.length; i++) {
    for (let j = i + 1; j < lessons.length; j++) {
      const a = lessons[i];
      const b = lessons[j];
      if (!a.domain || a.domain !== b.domain) continue;
      const overlap = jaccard(terms(a.rule), terms(b.rule));
      if (overlap >= MERGE_OVERLAP) merge.push({ a: a.name, b: b.name, domain: a.domain, overlap });
    }
  }
  return { lessons, promote, merge, stale };
}

/** The lessons that bite these capabilities, for a task pack. */
export function lessonsFor(projectRoot, caps) {
  return listLessons(projectRoot).filter((l) => l.domain && caps.includes(l.domain) && l.rule);
}

/** The frontmatter of a lesson after one more reinforcement. */
export function reinforce(text, date) {
  const fm = text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return null;
  const nl = text.includes("\r\n") ? "\r\n" : "\n";
  let block = fm[1];
  const current = Number.parseInt(parseFrontmatter(text, "reinforced") ?? "0", 10) || 0;
  const set = (key, value) => {
    const re = new RegExp(`^${key}\\s*:.*$`, "m");
    block = re.test(block) ? block.replace(re, `${key}: ${value}`) : `${block}${nl}${key}: ${value}`;
  };
  set("reinforced", String(current + 1));
  set("last_reinforced", date);
  return text.slice(0, fm.index) + text.slice(fm.index ?? 0).replace(fm[1], block);
}

/** The scaffold of a new lesson. */
export function lessonScaffold(name, domain, date) {
  return [
    "---",
    `name: ${name}`,
    "kind: lesson",
    `domain: ${domain}`,
    "description: <the rule in one sentence, as the agent must apply it>",
    `when: <the task or error that makes this lesson relevant>`,
    "reinforced: 0",
    `last_reinforced: ${date}`,
    "---",
    "",
    `# Lesson — ${name}`,
    "",
    "## Rule",
    "",
    "<!-- One sentence, imperative, checkable. -->",
    "",
    "## Evidence",
    "",
    "<!-- The failure that taught it: command, error text, change id. -->",
    "",
  ].join("\n");
}

function jaccard(a, b) {
  if (a.length === 0 || b.length === 0) return 0;
  const A = new Set(a);
  const inter = b.filter((x) => A.has(x)).length;
  return inter / (A.size + new Set(b).size - inter);
}

function daysBetween(from, to) {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 86400000) : 0;
}
