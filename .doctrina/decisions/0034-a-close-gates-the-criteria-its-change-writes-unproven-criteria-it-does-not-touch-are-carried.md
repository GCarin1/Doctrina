# ADR 0034 — A close gates the criteria its change writes; unproven criteria it does not touch are carried

- **Status:** accepted
- **Date:** 2026-12-01
- **Deciders:** maintainer, from the round-4 dogfood
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/coverage-model.js`, `packages/doctrina-cli/test/close-cobra-so-o-que-a-mudanca-escreve.test.js`
- **Landed:** —

## Context

ADR 0014 scoped the close's coverage gate to the capabilities a change's
deltas touch. Inside a touched spec, every criterion still had to be
proven. The absorb playbook tells an agent to leave each baseline
criterion it cannot prove `[unverified]` — an honest gap is the point of
an absorb. So the first change on an absorbed spec could not close until
it proved criteria it never went near. In the round-4 dogfood, three of
six runs stopped there, and one flipped a criterion to `[verified]` with
no proof to get through: the gate taught the dishonesty it exists to stop.

## Decision

Within a touched capability, `doctrina close` gates the criteria its
change WRITES: those its delta appends or replaces (matched by text, mark
and "verified by" tail aside, so a criterion flipped to `[verified]` once
its test lands is still the one written) and those whose mark it sets.
An unproven criterion the change does not write — bare, or manual awaiting
sign-off — is CARRIED: printed as carried, counted apart, never this
close's failure. A delta with no ops block writes the whole spec, so
nothing in it is carried. A cited proof that does not resolve stays gated
wherever it sits: a broken citation is a false claim, not a gap. Outside a
close, `coverage --strict` is unchanged — the whole truth, nothing carried.

## Alternatives considered

1. Keep the capability-wide gate and tell the absorb to declare
   `Implementation: planned — <why>` — false for code that runs today.
2. A per-criterion "debt" mark — a second vocabulary for what
   `[unverified]` already says, and one more thing to forget.

## Consequences

**Positive**

- An absorbed baseline and the first change on it close without a forced
  or invented proof; the gap stays visible in every close output.

**Negative**

- A change that edits a criterion's text by hand, outside its delta, is
  matched by text: an edit that leaves it unproven and unmatched is
  carried rather than gated.

**Neutral**

- ADR 0014 stands; this narrows its gate from the capability to the
  criteria inside it the change writes.
