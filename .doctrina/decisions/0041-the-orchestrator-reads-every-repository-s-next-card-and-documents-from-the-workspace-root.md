# ADR 0041 — The orchestrator reads every repository's next card and documents from the workspace root

- **Status:** accepted
- **Date:** 2026-12-11
- **Deciders:** maintainer, from the workspace dogfood rounds 2–4
- **Scope:** workspace, delivery
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/commands/delivery.js`, `packages/doctrina-cli/src/commands/workspace.js`, `packages/doctrina-cli/src/lib/task-card.js`, `packages/doctrina-cli/test/o-orquestrador-ve-os-cartoes.test.js`
- **Landed:** —

## Context

ADR 0029 put several repositories' context in one workspace and ADR 0030
made a delivery the unit of work across them: one change per repository,
each executor handed a task card. The orchestrator works from the
workspace root, where no repository's `.doctrina/` is the current
directory. `delivery status` showed each repository's state and printed
the command that reads its next card — a `cd` into each repository — and
`workspace list` counted each project's specs and changes. In two dogfood
rounds both models reported that the orchestrator saw no card, and asked
for one view of every project's documents.

## Decision

The root reads into the repositories; it never copies from them. `delivery
status <id> --cards` reads each open change's next task card from its
repository and prints it after the table, rendered by the same function
`change card` uses (`cardLines` in `lib/task-card.js`), so the card the
orchestrator reads is the card the executor will run. `workspace list
--docs` names each project's specs (version, implementation), open changes
and decisions (status), read from its `.doctrina/`. Both are flags on the
commands the orchestrator already runs, and both are off by default: the
short views stay short. The workspace AGENTS.md and the delivery playbook
point at `--cards`.

## Alternatives considered

1. A new `workspace prime` command — a second entry point beside the
   generated AGENTS.md and `delivery status`, which the orchestrator
   already reads.
2. Copy each card into the delivery folder — a copy goes stale the moment
   an executor ticks a box; the repositories stay the source.

## Consequences

**Positive**

- One command from the root shows what every executor does next, and one
  shows what every project holds.

**Negative**

- A delivery over many repositories prints long output with `--cards`; it
  is opt-in for that reason.

**Neutral**

- Where artifacts live (ADR 0029) and how a delivery reads its changes
  (ADR 0030) are unchanged.
