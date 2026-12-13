// @ts-check
import path from "node:path";
import { readdirSync } from "node:fs";
import { isDir, read } from "./fs-ops.js";
import { parseFrontmatter } from "./doc-model.js";
import { globToRegExp } from "./runtime.js";

// SKILLS BY PATH ON THE CARD (change 0374, plan item 5.3).
//
// A skill an agent has to remember to load is a skill it forgets. A skill
// declares the files it serves — `paths: src/commands/**, docs/**` in its
// frontmatter — and the task card whose `Files:` line touches one of them
// carries it: the whole procedure while the card's budget has room, the
// skill's name, description and file when it does not. The budget is the
// project's `context_limits.card` when declared, a fixed default otherwise,
// so a card never grows past what `context --check` allows because of the
// skills it carries.

/** The skills' share of a card when the project declares no card limit (tokens, ~4 characters each). */
export const SKILL_BUDGET = 1500;

const estimate = (/** @type {string} */ text) => Math.round(String(text).length / 4);

/** The globs a skill's `paths:` frontmatter declares (comma-separated, backticks optional). */
export function skillPaths(/** @type {string} */ text) {
  const raw = parseFrontmatter(text, "paths");
  if (!raw) return [];
  return String(raw).split(",").map((g) => g.trim().replace(/^`|`$/g, "").replace(/^["']|["']$/g, "")).filter(Boolean);
}

/** The project's skills that declare paths: `{ name, description, paths, body, rel }`. */
export function pathSkills(/** @type {string} */ projectRoot) {
  const dir = path.join(projectRoot, ".doctrina", "skills");
  if (!isDir(dir)) return [];
  const out = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".md")).sort()) {
    const text = read(path.join(dir, f)).replace(/\r\n/g, "\n");
    const paths = skillPaths(text);
    if (paths.length === 0) continue;
    out.push({
      name: String(parseFrontmatter(text, "name") ?? f.replace(/\.md$/, "")),
      description: String(parseFrontmatter(text, "description") ?? ""),
      paths,
      body: text.replace(/^---\n[\s\S]*?\n---\n/, "").trim(),
      rel: `.doctrina/skills/${f}`,
    });
  }
  return out;
}

/** The files a card's `Files:` line names. */
export function cardFiles(/** @type {string | undefined} */ files) {
  return String(files ?? "").split(",").map((f) => f.trim().replace(/^`|`$/g, "")).filter(Boolean);
}

/** The skills whose paths match one of the files, each with the files it matched. */
export function skillsForFiles(/** @type {string} */ projectRoot, /** @type {string[]} */ files) {
  const norm = files.map((f) => f.replace(/\\/g, "/").replace(/^\.\//, ""));
  return pathSkills(projectRoot)
    .map((s) => {
      const res = s.paths.map((g) => globToRegExp(g));
      return { ...s, matched: norm.filter((f) => res.some((re) => re.test(f))) };
    })
    .filter((s) => s.matched.length > 0);
}

/** The card's token limit: the project's declared `context_limits.card`, or null. */
function cardLimit(/** @type {string} */ projectRoot) {
  try {
    const cfg = JSON.parse(read(path.join(projectRoot, ".doctrina", "config.json")));
    const n = Number(cfg?.context_limits?.card?.limit);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch { return null; }
}

/**
 * The card's skills section: whole bodies while the budget has room, a
 * pointer line for the rest. `usedText` is the card rendered so far.
 * @returns {string[]}
 */
export function skillSection(/** @type {string} */ projectRoot, /** @type {string[]} */ files, /** @type {string} */ usedText) {
  const skills = skillsForFiles(projectRoot, files);
  if (skills.length === 0) return [];
  const limit = cardLimit(projectRoot);
  // Room left: under a declared limit, what the card has not used (less a
  // margin for the closing lines); otherwise the fixed share.
  let room = limit !== null ? Math.max(0, limit - estimate(usedText) - 400) : SKILL_BUDGET;
  const L = ["", "## Skills for these files", ""];
  for (const s of skills) {
    const cost = estimate(s.body) + 20;
    if (cost <= room) {
      room -= cost;
      L.push(`### ${s.name} (\`${s.rel}\`, for ${s.matched.join(", ")})`, "", s.body, "");
    } else {
      L.push(`- ${s.name} — ${s.description} Read \`${s.rel}\` before editing ${s.matched.join(", ")} (left out of the card: over its budget).`);
    }
  }
  if (L[L.length - 1] === "") L.pop();
  return L;
}
