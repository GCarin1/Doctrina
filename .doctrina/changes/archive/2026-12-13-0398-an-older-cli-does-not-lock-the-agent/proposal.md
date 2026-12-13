# Change 0398-an-older-cli-does-not-lock-the-agent — An older CLI does not lock the agent

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product
- **Affects specs:** safeguards, gates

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

The guard hook runs the `doctrina` the PATH finds. One older than the guard
answers "unknown command" and exits 2, and exit 2 from a hook means "refuse":
a teammate who pulled a project with the hook and had not updated lost every
tool of the agent, with a message that named neither the cause nor the remedy.
Comparing versions does not find it either, since the published 0.28.0 has no
guard and this checkout carries the same number. On Windows doctor also named
a link to the same folder as another install, because the drive letter was
typed in lower case.

## What

- The guard hook the claude and cursor adapters install runs the same command through a small node program, which turns the exit 2 of a CLI without `guard` into a question to the person.
- `doctrina doctor` sends the hook's own doctrina a harmless call and reports whether it answered.
- `doctrina upgrade --write` and `adapter add` replace the earlier hook in place.
- A path on Windows is compared in the system's own spelling, so `c:` and `C:` are one install.
- The rule that `doctor` starts no process gains its one exception, in the spec and in the test that guards it: the hook's own doctrina.

## Scope boundaries

- This repository's own agent settings are not rewritten here: they are the person's to upgrade.
- With no doctrina on the PATH at all the hook fails as before; the `cli` row of doctor names it.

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

<!-- doctrina:applied-deltas specs/gates/delta.md=067cac7b,e7c38c12 specs/safeguards/delta.md=d987d532,496be2ee,16866489,8caf5bd9,d90b5a5b -->
