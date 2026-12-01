# Change 0286-a-local-delivery-records-why-a-release-box-does-not-apply — A local delivery records why a Release box does not apply

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain; signals: record)
- **Affects specs:** delivery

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

A delivery done locally — no pipeline, no target environment — cannot close: its Release boxes (merged with a green pipeline, validated in the target environment) cannot be ticked honestly. delivery tick takes --na '<reason>' to record a box as not applicable with its reason. Also: with no --ref the playbook tells the planner to ask the human, who stays passive; delivery new with --projects says 'route again' as if not routed; delivery status of a closed delivery says 'ready to close'.

## What

- `lib/delivery.js`: `tickRelease(text, ordinals, na)`; the unticked-box blocker names `--na`. `commands/delivery.js`: `--na` on tick, the no-ref story, the routed line, the closed status.
- Delivery template comment, workspace docs EN/PT, CHANGELOG. Delivery spec: one requirement, one criterion.

## Scope boundaries

- The Release boxes stay claims: --na writes its reason on the box, for the delivery's reader to judge.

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

<!-- doctrina:applied-deltas specs/delivery/delta.md=43b7add7,afe6519c,d90b5a5b -->
