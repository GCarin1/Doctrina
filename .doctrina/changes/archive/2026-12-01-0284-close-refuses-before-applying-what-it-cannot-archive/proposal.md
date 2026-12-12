# Change 0284-close-refuses-before-applying-what-it-cannot-archive — close refuses before applying what it cannot archive

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: acceptance, change)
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

A QA repository with no tests had no honest way to close a change: the proposal's box 'acceptance criteria are met and cite their evidence' is false while criteria stay [unverified] debt, and close applied the delta to the spec before the archive refused the box. The box asks what can be true (criteria cite the proof that exists or stay declared debt), and close refuses before applying anything while a Verification box the archive needs is unchecked.

## What

- `commands/close.js`: the verification gate asked before the first step; nothing applied while it refuses (`--force` unchanged).
- `.doctrina/templates/change/proposal.md.template`: the second Verification box.
- Fixtures of two close tests tick their boxes. Gates spec: one requirement, one criterion. CHANGELOG.

## Scope boundaries

- The archive gate is unchanged; it is only asked earlier.
- **Documented surface:** n/a — names close and change tick to explain an effect; no command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/gates/delta.md=9e717e29,b3e1aeeb,d90b5a5b -->
