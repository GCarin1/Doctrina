# ADR 0044 — Cost is read from local sources only, off by default, and never leaves the machine

- **Status:** accepted
- **Date:** 2026-12-12
- **Deciders:** maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/cost-ledger.js`, `packages/doctrina-cli/test/o-custo-e-por-criterio-provado.test.js`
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

Plan item 2.3 asks what each proven criterion cost, so later decisions on
models and modes rest on a number. The project's policy is zero telemetry:
SECURITY.md commits to no analytics, no usage signal, nothing leaving the
machine. The data exists only on the machine already: the agent's result
events the console receives, and the session logs the agent writes.

## Decision

Cost is read from local sources only — the console's agent result events,
and a session log file the person names with `metrics --cost --session
<file>` — and is kept only when the project opts in (`"cost": "record"` in
`.doctrina/config.json`) or the person passes `--record`. The ledger lives
in the clone's git directory, never in the tree, and holds numbers (input,
output and cache tokens, cost when the agent reports it), the model and
the change id — never a request, an answer, a path or a command line.
Turns are charged to the change the latest `doctrina` command named. A
change with no data is reported as not measured, never as zero. Nothing is
sent anywhere: the CLI still makes no network call.

## Alternatives considered

1. Count tokens per session. Rejected: it rewards whoever does little; the
   unit is the proven criterion.
2. Ask the agent for its usage over the network. Rejected: the CLI makes
   no network call, by policy.

## Consequences

**Positive**

- A baseline per lane of tokens per proven criterion, for item 2.4's
  comparison and item 3.2's model advice.

**Negative**

- Attribution follows the doctrina commands in the log; turns before any
  are charged to no change.

**Neutral**

- Recording is off unless the project or the person turns it on.

<!--
Once this ADR is accepted, do not edit it. To change the decision,
create a new ADR that supersedes this one and update the "Superseded by"
header above to point at the new ADR. Status transitions:
proposed -> accepted | rejected
accepted -> deprecated | superseded by NNNN
-->
