# ADR 0029 — Behaviour is proven by eval suites with a floor

- **Status:** accepted
- **Date:** 2026-12-11
- **Deciders:** doctrina maintainers
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/eval-model.js`, `packages/doctrina-cli/test/o-comportamento-e-medido.test.js`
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

Doctrina is a framework for agents: its product is the behaviour an agent
shows after reading AGENTS.md, the playbooks and the classifier's verdict.
The unit tests prove the CLI and cannot see that behaviour, so a rule
edited in AGENTS.md or a classifier tweak ships with no signal at all.

## Decision

Behaviour is proven by eval suites in `.doctrina/evals/`, each with a
floor that `doctrina eval` enforces with an exit code. Deterministic
suites (the lane classifier) run in `verify` and CI. Agent suites send a
command only the request and its context; the rubric stays with the
evaluator and never reaches the prompt. A suite's floor is raised as
behaviour improves and is never lowered to let a regression pass.

## Alternatives considered

1. A model-graded rubric — needs a model and a network inside a
   zero-dependency CLI, and its verdict drifts with the grader.
2. Review by reading transcripts — catches a regression after it shipped,
   and leaves no number a later change can be held to.

## Consequences

**Positive**

- A change to a rule or the classifier has a measured effect and a floor.
- Attack and limit cases are scored apart, so an overall pass cannot hide them.

**Negative**

- Pattern rubrics grade the presence of a decision, not its quality.

**Neutral**

- Agent suites need a command the project supplies; the CLI calls no model.

<!--
Once this ADR is accepted, do not edit it. To change the decision,
create a new ADR that supersedes this one and update the "Superseded by"
header above to point at the new ADR. Status transitions:
proposed -> accepted | rejected
accepted -> deprecated | superseded by NNNN
-->
