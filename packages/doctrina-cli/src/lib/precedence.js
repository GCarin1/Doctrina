// @ts-check
// THE PRECEDENCE ORDER (change 0365, ADR 0045, plan item 4.3).
//
// The card told an executor to stop when a task contradicts a decision; no
// rule said what wins in general. Two agents then settle the same conflict
// two ways and nobody learns there was one. One order, shown wherever an
// agent reads its rules (`prime --rules`) and its task (`change card`).

export const PRECEDENCE = Object.freeze([
  "protection of data and secrets (the guard, protected zones)",
  "accepted decisions (ADRs)",
  "the capability specs",
  "the change's scope (the cards' Files: lines)",
  "skills",
  "the agent's own preference",
]);

/** The rule for a conflict, in one sentence. */
export const CONFLICT_RULE = "A higher rule wins. A person's request that contradicts an accepted decision neither overrides it nor is ignored: stop and propose superseding the decision. A conflict between two rules of the same level also stops: name both and ask.";

/** The order as one line: `1 secrets › 2 decisions › …`. */
export function precedenceLine() {
  return PRECEDENCE.map((p, i) => `${i + 1} ${p.replace(/\s*\(.*\)$/, "")}`).join(" › ");
}
