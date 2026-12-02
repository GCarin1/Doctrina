# ADR 0035 — The close ticks the Verification boxes its own gates prove

- **Status:** accepted
- **Date:** 2026-12-01
- **Deciders:** maintainer, from the round-5 dogfood
- **Supersedes:** —
- **Superseded by:** —
- **Evidence:** `packages/doctrina-cli/src/lib/gates.js`, `packages/doctrina-cli/test/o-close-marca-o-que-prova.test.js`
- **Landed:** —

## Context

A proposal's Verification section starts with two boxes: "Automated checks
pass (`doctrina verify` …)" and "Each criterion this change writes cites the
proof … (`doctrina coverage`)". `doctrina close` runs verify and coverage
itself, and since change 0284 it refuses before applying anything while a
box is unchecked. So an agent ticked both before closing, usually with
`change tick --all`, before either gate had run. Four of the round-5 runs
named it: the tool invited a claim before its proof. No false claim reached
an archive, because the close ran the gates again, but the box was a
ceremony that taught the wrong habit.

## Decision

The close ticks the Verification boxes its own gates prove. "Automated checks
pass" is ticked when the close's verify step passes, and only while a gate is
declared (`.doctrina/verify.json`); with none, the close skips verify and
cannot attest the box, which stays the person's. The criteria box is ticked
when the close's coverage step passes. Until then those boxes are not
blockers for the close's preflight, for `change check` (which says the close
ticks them) or for `next`. `change tick --all` leaves them for the close and
says so; ticked by number they still tick. `change archive` by hand runs no
gate and still asks for every box. Any other Verification box is a claim no
gate checks, and stays the person's to prove and tick.

## Alternatives considered

1. `--all` ticks tasks only — the boxes still need a manual tick after
   verify, the same ceremony one command later.
2. Remove the two boxes from the template — a change archived by hand would
   lose the record that its checks passed.

## Consequences

**Positive**

- No box claims a proof before it exists; the close's own run is the
  attestation, and its output says which box it ticked.

**Negative**

- The boxes are recognised by their text: a box reworded by hand is no
  longer the close's and goes back to being ticked by the person.

**Neutral**

- ADR 0014's scoped gates and change 0284's preflight stand; the preflight
  no longer waits on boxes the close is about to prove.
