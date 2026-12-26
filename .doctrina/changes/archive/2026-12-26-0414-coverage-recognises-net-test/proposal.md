# Change 0414-coverage-recognises-net-test — coverage recognises .NET test files named *Tests.cs as tests

- **Status:** applied
- **Applied:** 2026-12-26
- **Date:** 2026-12-26
- **Owner:**
- **Lane:** product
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

In a .NET project on 0.29.4, `coverage` answered "is not a test" for `dotnet/Core.Tests/BodyTests.cs` and its siblings: the name rule knew a `tests/` folder and a `.test.` marker, neither of which .NET uses. Each criterion had to cite a verify check as well.

## What

- `looksLikeTestFile` in coverage-model.js reads a .NET file named *Test or *Tests as a test; the CLI reference says how a test file is known.

## Scope boundaries

- Only file names. A `Core.Tests/` folder does not make every file in it a test (`TestData.cs`), and a skipped .NET test (`Skip =`, `[Ignore]`) is not detected, as before.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=2c29777f,1a77f4b1,d90b5a5b -->
