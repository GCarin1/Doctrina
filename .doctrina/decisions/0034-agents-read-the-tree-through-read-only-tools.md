# ADR 0034 — Agents read the tree through read-only tools

- **Status:** accepted
- **Date:** 2026-12-11
- **Deciders:** doctrina maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** —
- **Landed:** 2026-12-11 — `packages/doctrina-cli/src/lib/mcp.js`, `packages/doctrina-cli/src/lib/pins.js`, `packages/doctrina-cli/src/lib/workspaces.js`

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

Agents that support the Model Context Protocol call typed tools more
reliably than they compose shell lines, and a tool call is a place where
the reading can be held to read-only. Projects also depend on files they
do not own: a shared norms repository cited from specs, another team's
API description a contract was written against. Those dependencies were
relative paths and prose, and nothing noticed when they moved or changed.

## Decision

`doctrina mcp` serves the tree over stdio as read-only tools; each tool
runs the matching CLI command in the project, and nothing that writes or
that is a human act is exposed. Sibling repositories get aliases in
config `workspaces`; artifacts cite `alias:/path` and `validate` fails a
citation that does not resolve. A contract pins the external files it
depends on by sha256 in its `## Pins` section, and the structural contract
check — shared by `contract check`, the close and `doctor` — fails while a
pin no longer matches. A task's tier maps to a model in the optional
`.doctrina/models.json`, printed as advice by `change next`.

## Alternatives considered

1. A server that reimplements the reads: rejected, two implementations
   of one answer drift; the child process runs the one that exists.
2. Copying the external files into the project: rejected, the copy is the
   thing that goes stale; a pin keeps one source and detects the change.

## Consequences

**Positive**

- An agent reads through tools that cannot write; a moved sibling file or
  a changed API description fails a gate instead of a later build.

**Negative**

- A pin fails on every upstream change, including ones that do not touch
  the contract; re-pinning after a review is the cost.

**Neutral**

- A workspace absent from a machine leaves its references unchecked
  there, reported as a warning.
