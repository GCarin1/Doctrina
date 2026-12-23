# Change 0412-o-guard-que-falha-diz-por-que — A guard that fails says why

- **Status:** applied
- **Applied:** 2026-12-21
- **Date:** 2026-12-21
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

A person on Windows with 0.29.3 (2026-12-21): `doctrina doctor` said the guard hook "exited 1 with no decision" and told them to install the CLI they had; the agent was still refused. A guard that throws exits 1, which Copilot reads as an errored hook, and the error never reached anyone.

## What

- A guard hook that throws asks with the error and exits 0; doctor prints what a failing hook said and names the update only for a CLI with no guard.

## Scope boundaries

- secret-guard.js and guard-probe.js; the guard's decisions are unchanged.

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=765e37cb,aa5964cc,ae382883,e7c38c12 -->
