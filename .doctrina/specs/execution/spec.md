# Spec — Governed Execution

**Capability:** execution
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Source:** `packages/doctrina-cli/src/lib/{governance,task-pack,adversary}.js`
**Last updated:** 2026-12-11
**Version:** 0.3.0

## Purpose

Bound what an agent may do inside a change, and make the human decisions
explicit. A proposal declares a mode and a scope; a human approves that
scope by fingerprint; each task declares its dependencies, the criteria it
covers and the gate that proves it; repeated gate failures escalate and
then stop the change for a human. The per-task context pack gives the
agent the task's rules labelled by how to read them.

## Requirements (EARS)

### Ubiquitous

- The system shall read a proposal's `- **Mode:**` header as `plan`, `apply` or `bounded`, treating an absent header as `apply`.
- The system shall read a proposal's `## Scope` section as `write:`, `commands:`, `exclude:` and `expires:` lines, and fingerprint the mode and scope as 12 hexadecimal characters of a SHA-256 digest.
- The system shall read a task's trailing `{depends; covers; gate; kind; tier}` block as its attributes, and a leading `T<n>` as its id.
- The system shall treat every path under `.doctrina/` as writable in every mode.
- The system shall record gate failures, the human gate and their history in `.doctrina/changes/<id>/state.json`, written only by the CLI.

### Event-driven

- When `doctrina change approve <id>` runs and the proposal declares a scope, the system shall print the scope and its fingerprint and, on consent, record `- **Scope approved:** <fingerprint> on <date>` in the proposal.
- When `doctrina change tick` ticks a task that declares a gate, the system shall run the gate first and leave every box unticked when it fails.
- When a task's gate has failed twice in a row, the system shall tell the agent to change approach before another attempt.
- When a task's gate has failed three times in a row, the system shall stop the change for a human until `doctrina change unblock <id> --reason` lifts it.
- When `doctrina change next <id>` runs, the system shall print the first unticked task whose dependencies are all ticked, with its kind, tier, gate and covered criteria.
- When `doctrina context --task <id>#<task>` runs, the system shall print the task's pack as capsules labelled `normative`, `anti-pattern` or `illustrative`, with a fingerprint, and write nothing.
- When a change is archived, the system shall refuse it while the governance gate reports a blocker: a bounded scope never approved, a scope changed after approval, an expired scope, a changed file outside the scope or outside `.doctrina/` in plan mode, a human gate, or a task graph that cannot be ordered.
- When `doctrina review --adversary <id>` runs, the system shall check the change's proposal, deltas and tasks for a criterion with no evidence or a cited path that does not exist, a requirement the EARS checker rejects, an `Affects specs:` line that disagrees with the deltas, an open question, and a Verification section with no box as material findings, and for a requirement with a vague word, a code or tests task that covers no criterion, and a bounded scope that writes everything as minor findings, record them in the change's `findings.json` keyed by fingerprint, and exit with the gate class while a material finding is open.
- When `doctrina change waive <id> <finding> --reason "<why>"` runs, the system shall ask for the change id at a terminal or take it from `--confirm <id>`, record the waiver with its reason and date, keep it across later runs of the review while the same finding returns, and refuse a call without `--reason` or with an unknown finding with the usage class.

### Unwanted-behavior (must-not)

- If approval or unblocking is requested off a terminal without `--confirm <id>`, the system shall not record it, and shall exit with the precondition class.
- If a change is stopped for a human, the system shall not tick any of its tasks, even one whose gate now passes.
- If a task graph has a cycle, a dependency no task declares, an unknown kind, or a `covers` reference to a criterion its spec does not have, the system shall not order it, and `validate` shall report it as an error.
- The system shall not archive or close a change whose recorded adversary findings include a material finding that is neither fixed nor waived.

### Optional

- Where `.doctrina/models.json` maps a task's tier to a model, the system may print that model in `doctrina change next`.

## Acceptance criteria

The execution capability is spec-compliant when:

1. [verified] Task attributes parse, ready tasks follow dependencies, and a cycle, an unknown dependency, an unknown kind, an unknown key and a malformed `covers` are each named — verified by `packages/doctrina-cli/test/a-execucao-e-governada.test.js`.
2. [verified] `validate` exits 1 on a task cycle — verified by `packages/doctrina-cli/test/a-execucao-e-governada.test.js`.
3. [verified] Scope globs match across folders only through `**`, `.doctrina/` is always writable, plan mode writes nothing else, and widening a scope changes its fingerprint — verified by `packages/doctrina-cli/test/a-execucao-e-governada.test.js`.
4. [verified] A bounded scope is refused unapproved, approval off a terminal needs the id typed back, the approved fingerprint clears the gate, and widening the scope afterwards blocks again — verified by `packages/doctrina-cli/test/a-execucao-e-governada.test.js`.
5. [verified] An expired scope blocks the close and `change check` reports the governance gate — verified by `packages/doctrina-cli/test/a-execucao-e-governada.test.js`.
6. [verified] A changed file outside the scope, and any file outside `.doctrina/` in plan mode, block the close — verified by `packages/doctrina-cli/test/a-execucao-e-governada.test.js`.
7. [verified] A change with no mode and no scope reports no governance blocker — verified by `packages/doctrina-cli/test/a-execucao-e-governada.test.js`.
8. [verified] A failing gate leaves the task unticked, the second failure escalates, the third stops the change, a human unblocks it with a reason, and the next passing gate ticks it — verified by `packages/doctrina-cli/test/a-execucao-e-governada.test.js`.
9. [verified] The task pack labels the task, its covered criterion, the must-not requirements and the files it names, keeps one fingerprint for the same task by id or ordinal, refuses a bad reference with exit 2, and writes nothing — verified by `packages/doctrina-cli/test/a-execucao-e-governada.test.js`.
10. [verified] the adversary reports unproven criteria, EARS breaks, vague words, an Affects mismatch, open questions and an empty Verification section, with stable fingerprints — verified by `packages/doctrina-cli/test/o-adversario-barra-o-fechamento.test.js`.
11. [verified] `review --adversary` records findings, exits 1 on a material one, and `change check` reports it under the governance gate — verified by `packages/doctrina-cli/test/o-adversario-barra-o-fechamento.test.js`.
12. [verified] a waiver needs a reason and the id typed back, survives a re-run, and is dropped once its finding is gone — verified by `packages/doctrina-cli/test/o-adversario-barra-o-fechamento.test.js`.
13. [verified] `change next` prints the model the task's tier maps to — verified by `packages/doctrina-cli/test/a-arvore-se-le-por-ferramentas.test.js`.

## Out of scope for this spec

- Running an agent or choosing its model: `tier` is advice the CLI prints.
- Enforcing `commands:` while the agent works (covered by the guard hook).
