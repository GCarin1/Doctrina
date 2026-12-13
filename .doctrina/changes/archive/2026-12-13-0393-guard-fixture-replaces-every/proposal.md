# Change 0393-guard-fixture-replaces-every — guard fixture replaces every field it was not told to keep, guard profile marks the fields it does not recognise, and only an unaltered generated copy is exempt from guard.data

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product
- **Affects specs:** safeguards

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

A copy called synthetic still held real people: the command replaced what a
detector recognised, and a column of names, addresses or balances went
through as it was. A scratch run on a file of two clients showed both names
in the copy, and the hook let the agent read it, because the exemption was
the `.fixture.` in the file name — a real dump saved under that name passed
too. Unsalted fakes added a third door: a CPF has a billion possible bases,
so a fake derived from the value alone is reversible by trying them all.

## What

- guard fixture replaces every value by a fake of its type, but the fields named with --keep; guard profile reports each field's type and marks unrecognised free text; the hook recognises a synthetic copy by the content the command recorded in the git directory.

## Scope boundaries

- The detectors stay as they are: no name or address recognition is added, the rule is inverted instead.
- The hook keeps asking for the fixture command itself, which names the data file.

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=0191b933,0b17b3c3,1ae86efd,7709cf7e,dd9d2441,f423d8f4,5329b5ba,82ad3ddf,d90b5a5b -->
