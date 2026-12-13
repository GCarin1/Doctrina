# Change 0380-help-and-next-point-right — Subcommand help and the apply's next step point at the right thing

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** cli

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

Dogfood 8, items 11 and 14. A QA run read `Next: doctrina change archive` after `change apply` while AGENTS.md says the close is the definition of done; the archive is the one path past verify, coverage and the docs gate. Four runs typed `doctrina change tick --help` and read the help of all thirteen subcommands to find the one they asked for.

## What

- Subcommand --help prints its own entry; change apply names close as the next step, and says nothing inside a close.

## Scope boundaries

- index.js help dispatch, lib/help-text.js, change.js apply ending, close.js apply runner; docs EN/PT; CHANGELOG.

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

<!-- doctrina:applied-deltas specs/cli/delta.md=23383658,e17769da,48712204,d90b5a5b -->
