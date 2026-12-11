# Change 0200-execucao-governada-modo-escopo — execução governada: modo e escopo aprovados por humano, tarefas com gate, dependências e escalonamento, pack por tarefa

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:** doctrina maintainers
- **Lane:** product
- **Affects specs:** execution, gates


## Why

A change described what would happen and trusted the agent with how much.
Nothing bounded the files it touched, nothing recorded that a human agreed
to those bounds, and a gate that failed three times was simply run a
fourth. Tasks were a flat checklist the CLI did not order and did not prove.

## What

- New `execution` capability and spec; `lib/governance.js` and
  `lib/task-pack.js`.
- Proposal `- **Mode:** plan|apply|bounded` and a `## Scope` section.
- `change approve <id>` and `change unblock <id> --reason`: human acts,
  consent by typing the id back (`--confirm <id>` off a terminal).
- Task attributes `{depends; covers; gate; kind; tier}`; `change next`;
  `change tick` runs a task's gate first and counts failures in
  `state.json` (escalate at 2, stop for a human at 3).
- `context --task <id>#<task>`: labelled capsules with a fingerprint.
- A `governance` gate on the archive transition; `validate` checks the
  task graph and the Mode/Scope lines.
- A close resumed after its apply (the stop message says to rerun it) no
  longer stops at structure or apply on the change's own ADDED target.
- `parseRequirements` moves from the `show` command into `lib/criteria.js`
  so the task pack can read requirements.

## Scope boundaries

- `commands:` is declared here and enforced by the guard hook of a later
  change, not by the close.
- A change that declares neither Mode nor Scope behaves exactly as before.

## Verification

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

None.
