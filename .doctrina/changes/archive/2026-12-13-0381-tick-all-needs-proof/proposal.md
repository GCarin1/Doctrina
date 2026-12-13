# Change 0381-tick-all-needs-proof — tick --all ticks only what a check proves

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** receipts, cli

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

Dogfood 8, item 7. Four comparison runs and two dogfood runs read `check them off as they land, or in bulk: doctrina change tick <id> --all` in `change check` before any proof existed, and `--all` ticked tasks with no Verify line in silence; the warning came first at the check or the close. A stricter `--all` that skipped those tasks was tried and broke twenty-three tests that rely on it, so the tick says it instead, as it happens.

## What

- tick --all says which ticks are on the agent's word; check names ticking each box as its work lands; help-text.js declared by the cli spec.

## Scope boundaries

- change.js tick and check hint; cli spec Source header; docs EN/PT; CHANGELOG.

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

<!-- doctrina:applied-deltas specs/cli/delta.md=a05cfb8f specs/receipts/delta.md=309c75e9,3c762bb9,a6109920,d90b5a5b -->
