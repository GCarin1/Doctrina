# ADR 0031 — The authority chain decides which source wins

- **Status:** accepted
- **Date:** 2026-12-11
- **Deciders:** doctrina maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** —
- **Landed:** 2026-12-11 — `packages/doctrina-cli/src/lib/constitution-model.js`, `packages/doctrina-cli/src/lib/lessons.js`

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

Rules reach an agent from seven places: ADRs, specs, contracts, the
product intent, the hub and config, skills and lessons, and the session
itself. When two disagree the agent picked one, usually the last it read,
which is the session — the least durable source.

## Decision

The authority chain, highest first, is: accepted ADRs, capability specs,
contracts, product intent, AGENTS.md and config rules, skills and lessons,
the session. When two sources disagree the higher one holds and the lower
one is the artifact to fix. `prime --rules` prints the chain. A lesson
sits at the bottom with skills: it may never declare that it overrides
anything, and `validate` refuses one that does.

## Alternatives considered

1. Most recent wins — rewards whatever was read last, which is the session.
2. Per-rule precedence declared in each file — every file then has to be read to know which one wins.

## Consequences

**Positive**

- One answer to "which file do I fix" for agents and people alike.
- A lesson cannot quietly reverse a decision.

**Negative**

- A spec that contradicts an accepted ADR needs a superseding ADR before the spec can win.

**Neutral**

- The chain orders sources; it does not merge their content.

<!--
Once this ADR is accepted, do not edit it. To change the decision,
create a new ADR that supersedes this one and update the "Superseded by"
header above to point at the new ADR. Status transitions:
proposed -> accepted | rejected
accepted -> deprecated | superseded by NNNN
-->
