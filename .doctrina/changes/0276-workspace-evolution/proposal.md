# Change 0276-workspace-evolution — Workspace evolution for the orchestrator (parked, next minor)

- **Status:** proposed
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain)
- **Affects specs:** workspace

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

PARKED — the next minor version, after the correction rounds. Workspace evolution for multi-agent work: the person reports that a workspace does not generate the agent entry point the orchestrator reads (an AGENTS.md / handoff surface at the root), does not generate .doctrina/ for its deliveries, and does not register their documents. Verify each claim in the dogfood round on workspaces first, then design the evolution as its own minor release (ADR), not a patch.

## What

Parked. Not implemented in the 0.22.x correction rounds. To be designed (ADR) once the dogfood rounds find no relevant open point, and shipped as the next minor version.

Starting points, to confirm or refute in the workspace dogfood round:
- The orchestrator has no generated entry point at the workspace root telling it which agent/console owns which delivery.
- `delivery new` / the workspace does not lay `.doctrina/` in a delivery.
- The workspace does not register the documents its deliveries produce.

### What the dogfood rounds answered (rounds 2–4)

- (a) Entry point: partly. The workspace AGENTS.md lists the projects with state, role and dependencies; `prime`, `next` and `delivery status` read the workspace; `change card` gives each executor a self-contained order. Missing: one place that says, per repository, its state AND what its executor does next — `delivery status` prints the command that reads the card, not the card (round 4, both models: "orchestrator sees no card"; a `delivery status --cards` or `delivery card <id>` was asked for).
- (b) `.doctrina/` per repository: yes, as a link into `projects/<name>/.doctrina` (shadow mode), hidden from the repository's git; versioned by the workspace.
- (c) Documents registered and visible: yes, under `projects/*/.doctrina/` and `deliveries/`; no command lists the specs, changes and decisions of every project in one view (counts only).
- Also seen: a `work --delivery` prints the full ~70-line playbook a second time after `delivery new` (a short one would do); the `delivery close` uncommitted note does not name the paths; the executor card says "do not edit .doctrina/" while the criterion it implements is flipped to [verified] by someone — who, when, is not said.
- Outside the workspace, kept for the same minor: fill spec and product sections by flag (`spec new --purpose/--requirement`), asked by two runs that rewrote scaffolds with scripts.

## Scope boundaries

- Nothing is changed by this proposal until it is unparked.

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [ ] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [ ] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

- Which of the three starting points the dogfood round confirms.
- Whether the orchestrator entry point is a file (root AGENTS.md block) or a command (`doctrina workspace prime`).
