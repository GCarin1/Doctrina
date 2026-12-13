# Change 0348-verify-check-timeout — a verify check that hangs is killed and reported

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-11
- **Owner:**
- **Lane:** runtime (confident; signals: runner, timeout) — opened anyway (--force)
- **Affects specs:** safeguards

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

a verify check that never exits (a test leaving a server open, a runner waiting on a port) held the gate and the close open forever; the branch estudo/comparativo-orquestracao added a per-check timeout, opt-in, that nobody declared

## What

- verify: per-check timeout kills the process tree and reports HANG with the fix; verify --init writes timeout 300 on each seeded check; an invalid timeout is refused.

## Scope boundaries

- src/commands/verify.js, a test, docs EN/PT, CHANGELOG. Ported from estudo/comparativo-orquestracao (its change 0202), without --line.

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=text:af49bbd7 -->
