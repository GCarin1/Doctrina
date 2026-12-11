# ADR 0030 — Scope is approved by fingerprint and execution state belongs to the CLI

- **Status:** accepted
- **Date:** 2026-12-11
- **Deciders:** doctrina maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** —
- **Landed:** 2026-12-11 — `packages/doctrina-cli/src/lib/governance.js`, `packages/doctrina-cli/test/a-execucao-e-governada.test.js`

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

An agent working a change could widen what it touched, retry a failing
gate indefinitely, and mark its own work as approved, because every record
of those things lived in files the agent itself writes.

## Decision

A change's mode and scope are fingerprinted, and a human approves the
fingerprint, not the text; any later edit un-approves it. Approval and
lifting a human gate need the change id typed back at a terminal or
`--confirm <id>`, never a bare flag. Gate failures and the human gate live
in `.doctrina/changes/<id>/state.json`, which only the CLI writes, and the
archive transition refuses while governance reports a blocker. A change
that declares no mode and no scope is not governed.

## Alternatives considered

1. A boolean approval flag — an agent passes a flag as easily as a person.
2. Failure counts in tasks.md — the agent edits tasks.md, so the count could be erased.

## Consequences

**Positive**

- Widening a scope after approval is visible and blocking.
- A gate that keeps failing stops the work instead of being retried.

**Negative**

- `--confirm <id>` alone does not prove a human typed it; the guard hook is the second half.

**Neutral**

- Projects that never declare a scope see no difference.

<!--
Once this ADR is accepted, do not edit it. To change the decision,
create a new ADR that supersedes this one and update the "Superseded by"
header above to point at the new ADR. Status transitions:
proposed -> accepted | rejected
accepted -> deprecated | superseded by NNNN
-->
