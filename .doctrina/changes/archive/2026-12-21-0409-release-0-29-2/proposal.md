# Change 0409-release-0-29-2 — release 0.29.2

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

The person asked for 0.29.2 only with no addition: the 2026-12-18 field report's fixes (empty tasks.md, CRLF in change fill, the chore's lane, the quiet plan line), with work's new flags taken out by 0408.

## What

- Release 0.29.2: fixes from the 2026-12-18 field report (changes 0406-0408); no addition.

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
