# Change 0399-release-0-29-0 — release 0.29.0

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product — opened as chore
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

The 0.28.0 on npm has no guard, and this branch carried the same number: a
hook written here ran a CLI that could not answer it, and no version told the
two apart. The number moves before the hook is handed out.

## What

- Release 0.29.0: version stamps, CHANGELOG section with the upgrade note, agent changelog, AGENTS.md generated blocks.

## Scope boundaries

- Nothing is published or tagged here; the Release workflow does both when the version reaches main.
- This repository's own agent settings keep the hook they had; a person upgrades them.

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
