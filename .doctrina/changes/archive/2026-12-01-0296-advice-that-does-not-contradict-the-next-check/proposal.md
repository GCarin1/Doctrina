# Change 0296-advice-that-does-not-contradict-the-next-check — Advice that does not contradict the next check: auto writes its note, trace reads n/a

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** runtime (uncertain — a record, nothing to act on; signals: tag) — opened anyway (--force)
- **Affects specs:** gates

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

Two pieces of advice contradict what follows them: spec set --implementation auto, as the validate warning advises, sets an active spec with no proven criterion to a bare 'planned', which the next validate warns about as an inventory claim; and trace prints 'tag product.md bullets with [SC1]' in every close even when every spec answers Realizes: n/a. auto writes the note itself, and trace says the n/a answer is recorded.

## What

- `commands/spec.js`: auto writes the planned note on an active spec. `lib/trace-model.js` + `commands/trace.js`: the n/a answer. CHANGELOG. Gates spec: one requirement, one criterion.

## Scope boundaries

- **Documented surface:** n/a — names spec set and trace to explain an effect; no command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each affected criterion cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] as declared debt (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/gates/delta.md=e9f9257e,5e0ab1a4,d90b5a5b -->
