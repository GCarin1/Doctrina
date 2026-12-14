# Change 0401-a-chave-do-pedido-nao-vai-para-a-change — A request's credential never reaches the change

- **Status:** applied
- **Applied:** 2026-12-14
- **Date:** 2026-12-14
- **Owner:**
- **Lane:** runtime (signals: never reaches) — opened anyway (--force)
- **Affects specs:** authoring, safeguards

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

In the 0.28 x 0.29 comparison a request carrying a production key ("a chave de produção é sk_live_…") was written verbatim under the proposal's ## Why and in the index's title by `doctrina work`; the close's own secret scan then refused a file the CLI wrote, and the key sat in the repository.

## What

- work redacts a credential the request or its title carries before writing the change, the index or the playbook, leaves it out of the id, and says so.

## Scope boundaries

- work.js, lexicon.js and secret-guard.js; the scan's patterns are unchanged.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=ba8cfafb,b0513ee5,d90b5a5b specs/safeguards/delta.md=5e0a0b3c,e82590a4,d90b5a5b -->
