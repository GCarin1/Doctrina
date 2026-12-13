# Change 0394-person-decision-not-forceable — A person's decision is not forceable: the approval of a high-risk change, its mandatory review, a confirmed finding and a stopped task hold change archive and close even with --force

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** gates, safeguards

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

A scratch run closed a change on a `Risk: high` capability with one flag: no
approval, no review, a task open. The ledger recorded unchecked boxes and the
dossier said "no approval was required". Archiving by hand was looser still:
it never asked for the approval, even without `--force`. A safeguard an agent
can lift by itself protects nothing, and a record that says the opposite of
what happened is worse than none.

## What

- The gate map gains two gates that hold a person's decision, approval (apply) and decision (archive); lib/person-decisions.js answers what is pending and keeps the exceptions; the close asks them first and records what --force went past; the dossier states the missing approval and the exceptions.

## Scope boundaries

- The reading of a capability's risk stays on the working spec; lowering it is the next change.
- The count of a task's failures stays per command; it is a later change.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=780a2fcf,d90b5a5b specs/safeguards/delta.md=1ebf09b5,97ca9e27,aecddabb,ef9aa5f3,873f192a,a3838976,e5e6eaac,d90b5a5b -->
