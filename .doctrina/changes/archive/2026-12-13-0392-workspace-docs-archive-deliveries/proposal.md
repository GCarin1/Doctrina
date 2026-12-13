# Change 0392-workspace-docs-archive-deliveries — workspace list --docs shows the archive and the deliveries

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product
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

Dogfood 8, item 21. The workspace run asked whether its documents are visible from the workspace: `workspace list --docs` showed specs, open changes and decisions, and the changes it had closed and the delivery it had run were found only under `projects/<name>/.doctrina/changes/archive/` and `deliveries/`, by path.

## What

- workspace list --docs adds each project's latest archived changes and the workspace's deliveries.

## Scope boundaries

- workspace lib projectDocs, workspace command list and help; docs EN/PT; CHANGELOG.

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

<!-- doctrina:applied-deltas specs/workspace/delta.md=1dde197d,42513aaa,d90b5a5b -->
