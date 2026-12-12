# Change 0305-workspace-table-follows-conversion — workspace table follows conversion

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** chore (uncertain — a record, nothing to act on; signals: comment)
- **Affects specs:** workspace, authoring, gates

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

the workspace orchestrator files follow a repository's intake conversion — the root AGENTS.md table read pending until workspace list ran; and the RANKED GUESS comment says change delta removes it, so agents stop deleting it by hand

## What

- `lib/workspace-agents.js`: `refreshOrchestratorFiles` rewrites the orchestrator files from the registry; `commands/workspace.js` uses it, and `commands/intake.js` calls it after converting a project that belongs to a workspace.
- `commands/work.js`: the RANKED GUESS comment says `change delta` removes it.
- `lib/change-ops.js`: the delta advice ends with an "advice only" line.
- `lib/docs-impact.js`, `commands/close.js`: `signalSites` names the line of each command signal.
- `lib/spec-ops.js`: `citeCriterion` no longer cites a criterion twice — a restoration of what change 0302 states.

## Scope boundaries

- Whether Doctrina's own command names signal a documented surface in an adopting project: a design question for the maintainer, unchanged here.
- Whether `change tick --all` ticks the Verification boxes: unchanged here, raised with the maintainer.

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each criterion this change writes cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] in a spec that declares `Implementation: planned — <why>` (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/authoring/delta.md=6a95ef1f,da0c65a4,d90b5a5b specs/gates/delta.md=b296e72e,ee8b0e6a,d90b5a5b specs/workspace/delta.md=76a44177,5acdc702,d90b5a5b -->
