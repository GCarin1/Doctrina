# ADR 0032 — Material adversary findings block the close

- **Status:** accepted
- **Date:** 2026-12-11
- **Deciders:** doctrina maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** —
- **Landed:** 2026-12-11 — `packages/doctrina-cli/src/lib/adversary.js`, `packages/doctrina-cli/src/lib/gates.js`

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

The close checked that a change was complete: boxes ticked, deltas
applied, criteria citing evidence that exists. It did not attack the
change. A criterion citing a test path with a typo, an open question left
under "Open questions", or a delta for a capability the proposal never
named all reached the close, and the reader found them after the merge.

## Decision

`doctrina review --adversary <id>` checks a change against a fixed list
of categories and records every finding in the change's `findings.json`,
keyed by a fingerprint of category, location and message. Findings are
material or minor. A material finding that is neither fixed nor waived
fails the governance gate, so `change check`, `change archive` and
`close` refuse the change. Only a human waives a finding, with a reason
and the change id typed back, through `doctrina change waive`; the waiver
holds for as long as the same finding returns. A change never reviewed
carries no findings, and the gate ignores it.

## Alternatives considered

1. A model as the reviewer inside the gate: rejected, a gate whose answer
   changes between two runs on the same tree cannot be relied on.
2. Blocking on every finding: rejected, a vague word in a requirement is
   worth a fix and not worth holding a release.
3. Making the review mandatory for every change: deferred; opt-in per
   change keeps chores cheap, and a project that wants it everywhere can
   run it from its own hooks.

## Consequences

**Positive**

- Structural holes in a change are named before the close, with a fix or
  a recorded human waiver for each.

**Negative**

- The categories are structural; a criterion that cites a real test
  which proves nothing still passes.

**Neutral**

- `findings.json` lives in the change folder and is archived with it.
