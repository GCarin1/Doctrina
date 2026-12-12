# Change 0373-data-packs — Personal-data packs, data zones, profile and fixture

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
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

Plan item 0.3. The guard knew one kind of personal data, the e-mail. A Brazilian project's exposure is a CPF in a fixture, a CNPJ in a dump, a phone in a log — and an agent that reads a file of real records sends them to the model provider. A pattern by shape alone would flag every eleven-digit order number, so the check digits decide; and the way out of reading the real file is a synthetic copy that keeps formats and joins.

## What

- guard.packs br adds CPF and CNPJ (by check digit) and Brazilian phones to the personal data the scan reports; guard.data names files of real records that the agent hook asks before reading; guard profile reports which fields hold personal data with counts and no value; guard fixture writes a synthetic copy whose fakes keep the format and pass the same checks, deterministically.

## Scope boundaries

- lib/data-packs.js (validators, packs, profile, fixture); secret-guard config, scan and hook; guard profile and fixture subcommands; docs EN/PT, READMEs operation count, npm README, AGENTS template surface, CHANGELOG.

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=41ac2d95,70e5f05c,727366ec,ae84e556,4ed962e4,c673ff54,4845fb1a,801c7a1f,d90b5a5b -->
