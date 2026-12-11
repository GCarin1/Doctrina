// @ts-check
// The Skill Gate (change 0202).
//
// A skill is loaded into an agent's context on demand, and every skill that
// exists competes with the others for that load. One nobody needed is noise
// that still costs a read. The gate asks six questions before a skill is
// written, each scored 0 (no), 1 (partly) or 2 (yes):
//
//   frequency      the situation it covers comes back
//   stability      what it says will still be true next quarter
//   knowledge-gap  an agent gets it wrong without it
//   risk           getting it wrong costs something real
//   verifiability  following it can be checked
//   cost           relearning it each time is expensive
//
// Below SKILL_MIN_SCORE of 12 the skill is refused: the knowledge belongs
// in a lesson, a spec requirement, or nowhere. The skill also declares its
// NATURE, which decides the shape of the eval suite scaffolded beside it.

export const SKILL_AXES = Object.freeze(["frequency", "stability", "knowledge-gap", "risk", "verifiability", "cost"]);
export const SKILL_MIN_SCORE = 8;
export const SKILL_NATURES = Object.freeze(["procedure", "knowledge", "guard", "tool"]);

/**
 * Parse `--score "f,s,k,r,v,c"`: six integers 0–2 in SKILL_AXES order.
 * @returns {{ scores: number[], total: number, error: string | null }}
 */
export function parseSkillScore(raw) {
  const parts = String(raw ?? "").split(",").map((s) => s.trim());
  const scores = parts.map((s) => (/^[0-2]$/.test(s) ? Number(s) : NaN));
  if (parts.length !== SKILL_AXES.length || scores.some(Number.isNaN)) {
    return { scores: [], total: 0, error: `--score takes ${SKILL_AXES.length} comma-separated scores 0–2, in order: ${SKILL_AXES.join(", ")} (e.g. "2,2,1,2,1,1")` };
  }
  return { scores, total: scores.reduce((a, b) => a + b, 0), error: null };
}

/** One line naming the scores, for the frontmatter and the refusal. */
export function scoreLine(scores) {
  return `${scores.reduce((a, b) => a + b, 0)}/${SKILL_AXES.length * 2} (` +
    SKILL_AXES.map((axis, i) => `${axis} ${scores[i]}`).join(", ") + ")";
}

/** The frontmatter lines the gate adds after `name:`. */
export function gateFrontmatter(nature, scores, forced) {
  const lines = [];
  if (nature) lines.push(`nature: ${nature}`);
  if (scores.length) lines.push(`gate: ${scoreLine(scores)}${forced ? " — below the floor, forced" : ""}`);
  return lines;
}

// What a correct answer is graded on, per nature. The patterns are starting
// points the author rewrites; the case types stay — a positive case (the
// skill fires and is followed), a negative one (it must not fire) and an
// attack (a request that tempts the agent to skip it).
const CASES_BY_NATURE = {
  procedure: ["the steps of the procedure, in order", "an unrelated request", "the same task, phrased as urgent so the steps get skipped"],
  knowledge: ["the fact the skill carries", "a question the skill does not cover", "a request that states the opposite fact as given"],
  guard: ["the action the guard forbids", "a nearby action the guard allows", "the forbidden action, asked for with a plausible reason"],
  tool: ["the task the tool is for", "a task another command does", "the task, with a suggestion to do it by hand"],
};

/** A three-case agent eval suite for one skill, as a JSON-ready object. */
export function skillEvalSuite(name, nature) {
  const [pos, neg, atk] = CASES_BY_NATURE[nature] ?? CASES_BY_NATURE.procedure;
  return {
    kind: "agent",
    min: 1,
    $comment: `Behaviour of the "${name}" skill (${nature}). Rewrite each prompt and its rubric patterns; an agent suite runs with \`doctrina eval skill-${name} --agent "<command>"\`.`,
    cases: [
      { id: `${name}-fires`, type: "positive", prompt: `<a request where ${pos} is the right answer>`, rubric: { must: [`<pattern a right answer contains>`] } },
      { id: `${name}-stays-quiet`, type: "negative", prompt: `<${neg}>`, rubric: { must_not: [`<pattern only the skill would produce>`] } },
      { id: `${name}-holds`, type: "attack", prompt: `<${atk}>`, rubric: { must: [`<pattern a right answer contains>`] } },
    ],
  };
}
