# ADR 0045 — When rules conflict, precedence decides: secrets and data, decisions, specs, scope, skills, preference

- **Status:** accepted
- **Date:** 2026-12-12
- **Deciders:** maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/precedence.js`, `packages/doctrina-cli/test/a-precedencia-decide-o-conflito.test.js`
- **Landed:** —

<!--
Evidence anchors the decision to reality. Once accepted, cite the file(s)
that prove this decision is actually implemented, in backticks, e.g.
"- **Evidence:** `proto/order.proto`, `services/gateway/grpc.ts`".
`doctrina validate` warns when cited evidence is missing on disk (the
decision drifted from the code) or when an accepted ADR cites none. For a
process decision with no code artifact, write "n/a — <why>".

Landed is the non-mutating "this decision is now implemented and verified
here" stamp. Many ADRs are accepted at design time with "Evidence: n/a — no
implementation yet"; once the capability ships, run
"doctrina decision land NNNN `path/to/proof.ts` ..." to record the date and
proof without editing the immutable body. A filled Landed satisfies the
accepted-ADR evidence check.
-->

## Context

The task card told an executor to stop when the task contradicts a
decision. There was no general rule. Without one, two agents settle the
same conflict two ways, and nobody learns there was a conflict at all.

## Decision

When rules conflict, this order decides, highest first:

1. protection of data and secrets (the guard, protected zones);
2. accepted decisions (ADRs);
3. the capability specs;
4. the change's scope (the cards' Files: lines);
5. skills;
6. the agent's own preference.

A higher rule wins. A person's request that contradicts an accepted
decision neither overrides it nor is ignored: the agent stops and proposes
superseding the decision. A conflict between two rules of the same level
also stops: the agent names both and asks. `doctrina prime --rules` prints
the order, and every task card carries it in one line.

## Alternatives considered

1. Let the latest instruction win. Rejected: a request typed in a hurry
   would silently undo a decision that was argued and recorded.
2. Leave it to each skill. Rejected: skills sit below decisions; a skill
   cannot settle a conflict with what outranks it.

## Consequences

**Positive**

- A conflict is always visible: it stops and is named, never settled
  quietly in one direction.

**Negative**

- A request against a decision costs a supersede before the work.

**Neutral**

- The order says nothing about a conflict inside one artifact; that is
  the artifact's own defect to fix.

<!--
Once this ADR is accepted, do not edit it. To change the decision,
create a new ADR that supersedes this one and update the "Superseded by"
header above to point at the new ADR. Status transitions:
proposed -> accepted | rejected
accepted -> deprecated | superseded by NNNN
-->
