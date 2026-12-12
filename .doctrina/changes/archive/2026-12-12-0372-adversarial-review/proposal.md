# Change 0372-adversarial-review — Adversarial review with reproduction

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product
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

Plan item 5.1. A reviewer asked whether a change is right answers that it looks good; nothing it says can be checked. Asked to break the change in fixed categories and to hand over a command that shows the break, it gives the close something to run: a reproduction that fails is a confirmed defect, and a claim without one stays an opinion. Run by a different model, the review does not share the blind spots of the one that implemented.

## What

- A reviewer's finding counts only with a reproduction. review --change <id> --adversarial briefs a read-only reviewer (a different model) in five fixed categories; findings.md records each finding with a Repro command; review --findings and the close run them, and a failing one stops the close before the apply. Mandatory on Risk: high capabilities.

## Scope boundaries

- lib/adversarial-review.js (parse, run, brief, mandatory refusal); review flags --adversarial and --findings; close and change check gates; workspace reviewer brief; docs EN/PT, CHANGELOG, SECURITY.md.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=31ecc51c,409805b1,ef12c4ac,f96b21b9,42c71126,2ba071eb,ee4dc70c,d90b5a5b -->
