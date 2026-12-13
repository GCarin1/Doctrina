# Change 0364-cost-per-criterion — metrics --cost: tokens per proven criterion, from local sources, off by default

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** insight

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

There was no measure of cost. The console already received the agent's
structured events and kept none of the consumption. Tokens per session
reward whoever does little; tokens per proven criterion measure what each
behaviour that now has a proof cost — the baseline items 2.4 and 3.2 need.

## What

- metrics --cost reports tokens per change, per first-try task and per proven criterion, by lane, from the console's agent results (with cost: record) and a named session log; only numbers, model and change id are kept, in the git directory (ADR 0044); receipts count runs.

## Scope boundaries

- packages/doctrina-cli/src/lib/cost-ledger.js, src/commands/metrics.js, src/lib/agent-bridge.js, src/commands/ui.js, src/lib/task-receipts.js, src/lib/config.js, ADR 0044, SECURITY.md, docs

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

<!-- doctrina:applied-deltas specs/insight/delta.md=1d506022,5821260e,d89b1dcc,d90b5a5b -->
