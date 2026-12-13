# Change 0383-launcher-written-safely — The console launcher is written safely

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product
- **Affects specs:** console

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

Dogfood 8, item 10, and the close of change 0382. A dogfood run found `console-bin/<hash>/doctrina`, with this machine's paths in it, inside its project: its DOCTRINA_HOME pointed there, and the secret scan reported the path. Then this repository's own close failed once: verify starts its test processes in parallel, each rewrote the launcher, and a `doctor` test read it half-written as an install of unknown version.

## What

- The console launcher is written only when it differs, atomically, and outside the project.

## Scope boundaries

- agent-bridge withConsoleCli and writeLauncher; docs EN/PT; CHANGELOG.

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

<!-- doctrina:applied-deltas specs/console/delta.md=724efcb8,b8941712,320ac768,01bee529,d90b5a5b -->
