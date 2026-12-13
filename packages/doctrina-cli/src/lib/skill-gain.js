// @ts-check
import path from "node:path";
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";

// A SKILL STAYS WHEN IT PROVES A GAIN (change 0371, plan item 4.2).
//
// Any skill was accepted, and none had a measured gain. One more skill looks
// free and is not: it takes context and competes for attention. A skill may
// bring three to five outcome cases in `.doctrina/evals/skills/<name>.json`;
// `doctrina eval --skill <name> --agent "<command>"` runs them with the skill
// installed in the throwaway project and without it, and keeps the verdict
// beside the cases. `skill list` marks each skill — gain, no gain, not
// measured — and `doctor` names the ones that do not help, for a person to
// remove.

export const SKILL_EVALS = ".doctrina/evals/skills";

/** The verdict of two measured runs: gain when the pass rate rises, or holds with 10% fewer tokens. */
export function verdict(/** @type {{ passRate: number, tokens: number | null }} */ withSkill, /** @type {{ passRate: number, tokens: number | null }} */ without) {
  if (withSkill.passRate > without.passRate) return "gain";
  if (withSkill.passRate === without.passRate && withSkill.tokens !== null && without.tokens !== null && withSkill.tokens < without.tokens * 0.9) return "gain";
  return "no gain";
}

/** The kept result of a skill's measurement, or null. */
export function skillResult(/** @type {string} */ projectRoot, /** @type {string} */ name) {
  try {
    return JSON.parse(readFileSync(path.join(projectRoot, SKILL_EVALS, `${name}.result.json`), "utf8"));
  } catch {
    return null;
  }
}

/** Keep the result beside the skill's cases. */
export function writeSkillResult(/** @type {string} */ projectRoot, /** @type {string} */ name, /** @type {object} */ result) {
  mkdirSync(path.join(projectRoot, SKILL_EVALS), { recursive: true });
  writeFileSync(path.join(projectRoot, SKILL_EVALS, `${name}.result.json`), JSON.stringify(result, null, 2) + "\n");
}

/** The status of every project skill: gain, no gain, or not measured (and whether it has cases). */
export function skillStatuses(/** @type {string} */ projectRoot) {
  const dir = path.join(projectRoot, ".doctrina", "skills");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => {
    const name = f.replace(/\.md$/, "");
    const r = skillResult(projectRoot, name);
    return { name, hasCases: existsSync(path.join(projectRoot, SKILL_EVALS, `${name}.json`)), status: r ? r.verdict : "not measured", at: r?.at ?? null };
  });
}

/** Tokens an agent's stdout reports in JSON lines (a `usage` object), or null when it reports none. */
export function tokensInOutput(/** @type {string} */ stdout) {
  let total = 0;
  let seen = false;
  for (const line of String(stdout).split("\n")) {
    if (!line.trim().startsWith("{")) continue;
    try {
      const e = JSON.parse(line);
      const u = e?.usage ?? e?.message?.usage;
      if (!u) continue;
      seen = true;
      total += (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_read_input_tokens ?? u.cached_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
    } catch { /* not an event */ }
  }
  return seen ? total : null;
}
