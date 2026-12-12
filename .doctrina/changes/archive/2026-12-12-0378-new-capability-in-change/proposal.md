# Change 0378-new-capability-in-change — A new capability is written inside its change

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product (confident; signals: new capability, change)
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

Dogfood 8, item 2. Eight comparison runs created a capability and met a contradiction: the playbook said `spec new`, then an ADDED delta with the full body; `spec new` with content wrote the spec at once, outside the change, and the ADDED delta no longer applied. `change delta` refused a capability with no spec. Each run improvised — a MODIFIED delta over a spec already written, a hand-written ADDED body, `spec new --force` to reset. The change is where a new capability belongs; the command that writes the other deltas now writes this one.

## What

- change delta on a capability with no spec builds the ADDED delta from the template and the ops; spec new warns while a change is open; the work playbook names the path.

## Scope boundaries

- change-ops addToNewCapability, change.js output, spec.js note, work playbook template and goldens; docs EN/PT; CHANGELOG.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=2fc0a330,48e92ab7,edfc52dd,d90b5a5b -->
