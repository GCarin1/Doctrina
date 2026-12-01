# Change 0301-stale-call-signature-advice — stale call signature advice

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: requirement, spec)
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

the delta advice names a spec line that still cites a call the delta now writes with other arguments — total(itens) left in a requirement after the delta added total(itens, percentual) — the close passed and the spec said something false

## What

- `lib/delta-advice.js`: `staleProse` also names a line, prose or an untouched requirement or criterion, that cites a call by the same name as one the delta writes, with other arguments.
- `lib/change-ops.js` prints it with the call the delta writes and the `--replace-requirement` way out.
- The change delta reference documents it (EN/PT), and its example criterion follows the `[verified] … — verified by` rule.

## Scope boundaries

- Advisory, as change 0280's advice is: the gate does not refuse.
- Only code spans shaped as a call (`name(…)`) are compared; a bare identifier is not.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=93686747,c9189046,d90b5a5b -->
