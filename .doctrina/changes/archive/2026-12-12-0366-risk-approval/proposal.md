# Change 0366-risk-approval — A change on a high-risk capability needs a person's approval of its plan

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** receipts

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

The same rite applied to fixing a typo and to changing authentication.
Approving everything teaches approving without reading; approvals asked
only where the risk is declared get real attention. The risk is declared on the
spec, never guessed from a file name, and the approval is the person's.

## What

- spec set --risk high declares a capability's risk; a change touching it needs a person's change approve (terminal only), which fixes the plan's fingerprint; tick, check and close refuse without it, the approval falls when the plan changes; the guard hook asks before a write in its scope and denies the agent's own approve or unblock; the bootstrap playbook asks once which capabilities are critical.

## Scope boundaries

- packages/doctrina-cli/src/lib/risk-approval.js, src/commands/change.js, src/commands/close.js, src/commands/spec.js, src/lib/spec-ops.js, src/lib/validation-model.js, src/lib/secret-guard.js, src/lib/commands.js, the bootstrap playbook and golden, guard-attacks suite, docs, READMEs (91 operations)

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

<!-- doctrina:applied-deltas specs/receipts/delta.md=6ffd36cd,3c241a88,305e533b,d90b5a5b -->
