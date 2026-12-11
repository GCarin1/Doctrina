# Change 0339-round-6-messages-name-their-result-and-fix — Round 6 messages name their result and fix

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:**
- **Lane:** chore (confident; signals: bump)
- **Affects specs:** gates, spec-deltas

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

four messages from dogfood round 6: coverage says nothing is proven when every criterion is deferred, trace names the fix for a dropped anchor, change delta notes a missing version bump and calls the property note advice

## What

- Four messages name their result and their fix: coverage deferred, trace dropped, the version note, the property note's advice.

## Scope boundaries

- src/commands/coverage.js, trace.js, change.js; specs gates and spec-deltas; cli-reference EN+PT; CHANGELOG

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

<!-- doctrina:applied-deltas specs/gates/delta.md=88a99669,f70cb212,d90b5a5b specs/spec-deltas/delta.md=f1802f5d,7735f81a,d90b5a5b -->
