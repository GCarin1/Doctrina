# Change 0408-o-work-volta-sem-flags-novas — work drops its new flags for a patch release

- **Status:** applied
- **Applied:** 2026-12-21
- **Date:** 2026-12-21
- **Owner:**
- **Lane:** product
- **Affects specs:** authoring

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

The person chose a 0.29.2 with no addition. Change 0406 gave `doctrina work` three new flags (--what, --scope, --task); they leave until a minor release, and what fixes the report stays: --quiet says the plan is still the scaffold's and names `change fill`.

## What

- work no longer takes --what, --scope and --task: 0.29.2 is fixes only, and the flags return in a minor release. --quiet still says when the plan is the scaffold's, naming change fill.

## Scope boundaries

<!-- Anything adjacent that this change deliberately does NOT touch. -->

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=b2926f5d,17ce02e3,e7c38c12 -->
