# Change 0325-split-spec-deltas-out-of-authoring — Split spec-deltas out of authoring

- **Status:** applied
- **Applied:** 2026-12-10
- **Date:** 2026-12-10
- **Owner:**
- **Lane:** product (signals: spec)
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

split the authoring spec, over its 400-line cap, moving the delta ops grammar and the commands that write and check deltas into a new spec-deltas capability

## What

- Split the authoring spec, over its 400-line cap, along the delta seam: the ops grammar and change delta, change check and change apply move verbatim to a new spec-deltas capability, with their 16 criteria; the stale-value advice no longer reads a removal or a renumbering as a replaced value.

## Scope boundaries

- spec-deltas (ADDED): 20 requirements and 16 criteria moved verbatim from authoring, plus one criterion for the advice fix
- ADRs 0005, 0007 and 0014: `spec-deltas` added to their Scope header (metadata, as the 0255 split did), since the new spec cites them.
- authoring (MODIFIED): the moved items removed, Source split, Purpose and Out of scope point at spec-deltas
- src/lib/delta-advice.js: staleProse ignores criterion numbers and pure removals; README spec counts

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=9378c810,5ae36a41,72631aad,0b8c8a19,bd762cba,0e6d8cc4,43c554f2,fc245b2c,0ec616c6,266056f0,09203ef9,cd03af41,d76e9e6a,232cba6d,cf3f24af,1c192314,83fa5231,653d5643,d63ef3a9,88ab804d,9d6e49a7,3afba1b0,684c122c,90bb5f2c,752919fd,bee12344,128c41ed,3ac32ba3,335195a6,d2302590,666c708b,f0cf3d47,8463bb04,a56ce1e4,4df91332,0c19b977,bec18b40,fe5ef4f9,d90b5a5b specs/spec-deltas/delta.md=text:84dfd396 -->
