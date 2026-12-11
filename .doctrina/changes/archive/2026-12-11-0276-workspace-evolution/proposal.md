# Change 0276-workspace-evolution — The orchestrator reads every repository from the workspace root

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain)
- **Affects specs:** workspace, delivery

<!--
Optional, and usually absent. The closing docs gate reads COMMAND and FLAG
names out of the prose below and asks for documentation when it finds any.
It cannot tell a change from a mention: explaining an effect, or writing a
Scope boundaries line about what this deliberately does NOT touch, names
things just as loudly as changing them would.

When that happens, say so on the record instead of forcing the close:

- **Documented surface:** n/a — names two commands to explain an effect; alters neither

`none` reads the same as `n/a`, and a BARE one silences nothing — the
reason is the declaration.
-->

## Why

Planned as the next minor once the correction rounds closed. The person
reported that a workspace gave the orchestrator no entry point, laid no
`.doctrina/` in its repositories and registered none of their documents.
The workspace dogfood rounds (2–4) answered each claim:

- `.doctrina/` per repository: present — linked into the repository from
  `projects/<name>/.doctrina` (shadow mode), versioned by the workspace.
- Documents registered: yes, under `projects/*/.doctrina/` and
  `deliveries/` — but `workspace list` gave counts, and no command named
  each project's specs, changes and decisions in one view.
- Entry point: the workspace AGENTS.md, `prime`, `next` and
  `delivery status` read the workspace — but `delivery status` printed the
  command that reads each executor's card, not the card. Both models in
  round 4: "the orchestrator sees no card".

## What

- `doctrina delivery status <id> --cards`: after the table, each open
  change's next task card, read from its repository and printed at the
  workspace root (ADR 0041). The workspace AGENTS.md and the delivery
  playbook point at it.
- `doctrina workspace list --docs`: under each project, its specs (version,
  implementation), open changes and decisions (status), by name.
- The card's rendering moves from `commands/change.js` to
  `lib/task-card.js` (`cardLines`), so both commands print the same card.

## Scope boundaries

- The other edges the rounds found — the second playbook after `delivery
  new`, the paths in the `delivery close` note, who marks the criterion the
  card implements, `spec new` filled by flags — are their own changes in
  the same minor.
- Nothing moves where a project's artifacts live; ADR 0029 stands.

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

<!-- doctrina:applied-deltas specs/delivery/delta.md=387b796b,9b393888,d90b5a5b specs/workspace/delta.md=da62452d,9b43a9fa,d90b5a5b -->
