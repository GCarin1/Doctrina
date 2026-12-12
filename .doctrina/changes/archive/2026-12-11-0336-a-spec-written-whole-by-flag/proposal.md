# Change 0336-a-spec-written-whole-by-flag — A spec written whole by flag

- **Status:** applied
- **Applied:** 2026-12-11
- **Date:** 2026-12-11
- **Owner:**
- **Lane:** product (confident; signals: requirement, spec)
- **Affects specs:** authoring, gates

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

spec new and spec set write the Source header, spec new takes status and implementation and warns about a requirement the EARS check flags, and the bootstrap and absorb playbooks name the flags

## What

- spec new takes --source, --status and --implementation, warns about an EARS shape as it writes, keeps no empty bullet; spec set --source; EARS language read without comments; the bootstrap and absorb playbooks name the flags.

## Scope boundaries

- src/commands/spec.js; src/lib/ears.js (requirementsOf); playbooks bootstrap and absorb (golden re-captured); specs authoring and gates; cli-reference EN+PT; CHANGELOG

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=d2df2e75,8d3f2062,9adc923e,d90b5a5b specs/gates/delta.md=7e9202e5,e7c38c12 -->
