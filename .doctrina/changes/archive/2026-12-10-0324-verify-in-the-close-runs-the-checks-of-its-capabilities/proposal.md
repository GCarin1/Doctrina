# Change 0324-verify-in-the-close-runs-the-checks-of-its-capabilities — verify in the close runs the checks of its capabilities

- **Status:** applied
- **Applied:** 2026-12-10
- **Date:** 2026-12-10
- **Owner:**
- **Lane:** product (signals: change)
- **Affects specs:** gates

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

the close runs only the verify checks that prove the capabilities its change touches, or depend on them; a check declares its capabilities in verify.json and one with none always runs

## What

- A verify check may declare "capabilities"; the close runs only the checks of the capabilities its change touches and their dependents, names the rest, and verify --only runs that cut by hand (ADR 0040, field report P36).

## Scope boundaries

- src/lib/verify-scope.js (new); src/commands/verify.js: --only, config check, summary, help; src/commands/close.js: scope, label, rerun
- spec gates requirement + criterion + Source; ADR 0040; cli-reference EN+PT; CHANGELOG; README ADR range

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

<!-- doctrina:applied-deltas specs/gates/delta.md=844f0729,4c1d0645,2c379f72,d90b5a5b -->
