# Change 0362-context-limits — The context budget fails: context --check measures four scenarios against declared limits

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product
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

The context pack was cut to a ceiling, but nothing failed when it grew:
this repository had raised its ceiling to 50 000 tokens and the full pack
sat around it. Context grows a paragraph at a time and each one looks
reasonable; only a limit that fails shows the sum.

## What

- context --check measures four scenarios against context_limits in config.json and fails over one; --write sets and lowers limits, --raise with a reason is the only way up; this repository runs it in verify and CI.

## Scope boundaries

- packages/doctrina-cli/src/lib/context-budget.js, src/commands/context.js, src/lib/config.js, .doctrina/config.json, .doctrina/verify.json, ci.yml, docs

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

<!-- doctrina:applied-deltas specs/insight/delta.md=16236c70,ea64521e,f7705899,d90b5a5b -->
