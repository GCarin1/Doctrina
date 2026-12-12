# Change 0326-split-runtime-surface-out-of-gates — Split runtime-surface out of gates

- **Status:** applied
- **Applied:** 2026-12-10
- **Date:** 2026-12-10
- **Owner:**
- **Lane:** runtime (signals: selector) — opened anyway (--force)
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

split the gates spec, over its 400-line cap, moving the runtime surface checks — contract check, the close's runtime step, the variable and selector lint — into a new runtime-surface capability

## What

- Split the gates spec, over its 400-line cap, along the runtime seam: the contract and runtime-surface checks move verbatim to a new runtime-surface capability with their 12 criteria.

## Scope boundaries

- runtime-surface (ADDED): 20 requirements and 12 criteria moved verbatim from gates; Source lib/runtime.js
- ADR 0005: `runtime-surface` added to its Scope header (metadata), since the new spec cites it.
- gates (MODIFIED): the moved items removed, runtime.js out of its Source, Purpose and Out of scope point at runtime-surface; README spec counts; CHANGELOG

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

<!-- doctrina:applied-deltas specs/gates/delta.md=19e61a0c,bd762cba,03797180,abb59b8e,59590f74,9a211c78,76fa2981,3c3d6571,1c192314,eceb8acc,38833d63,1ec0af5d,7f1a907f,471097b1,c69f538c,b34f6ef2,f6abf01c,f6ca081d,309c4246,18bc298a,c69104ec,666c708b,37c0d7d9,c8d10743,8fba9424,f2b95b6e,2be18988,6f74a3bd,70fd47d1,a5b0c677,94d026fe,24d5ac84,2c8d3b5c,fd072543,79efc68d,d90b5a5b specs/runtime-surface/delta.md=text:e10da328 -->
