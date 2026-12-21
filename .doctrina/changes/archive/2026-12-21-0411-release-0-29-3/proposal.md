# Change 0411-release-0-29-3 — release 0.29.3

- **Status:** applied
- **Applied:** 2026-12-21
- **Date:** 2026-12-21
- **Owner:**
- **Lane:** chore — the classifier read product
- **Affects specs:** (none — chore)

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

The person asked for 0.29.3 once the Copilot lockout was fixed: change 0410 makes a hook that cannot run doctrina ask instead of letting Copilot deny every tool, and the guard read Copilot's view of .env.

## What

- Release 0.29.3: a secret-guard hook that cannot run doctrina asks instead of locking the agent, and the guard reads Copilot's tools (change 0410); no addition.

## Scope boundaries

- Version stamps, CHANGELOG and the agent changelog; no behaviour change.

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

<!-- doctrina:applied-deltas none -->
