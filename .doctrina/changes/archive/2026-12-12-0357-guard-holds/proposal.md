# Change 0357-guard-holds — The guard holds: its own configuration asks the person, strict mode, a denial log and an attack suite

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** runtime (confident; signals: log) — opened anyway (--force)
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

The hook let the agent overwrite `.claude/settings.json`, where the hook
itself is registered, and allowed any payload it failed to read. An agent
stopped by a block can remove the block with no ill intent — it is solving
the problem in front of it — so the lock cannot sit within reach of what it
locks. And without a suite of attacks, each bypass found would be fixed
once and then quietly come back.

## What

- A write by the agent to the files that configure the guard and the gates is put to the person (ask); shell words are read as the shell would; guard.mode strict denies an unreadable payload; every deny and ask is logged without a value in the git directory and read by the new guard log; eval scores a guard suite kind, and the repository's 48-case attack suite runs in verify at 100%.

## Scope boundaries

- packages/doctrina-cli/src/lib/secret-guard.js, src/lib/eval-model.js, src/commands/eval.js, src/commands/guard.js, src/lib/commands.js, .doctrina/evals/guard-attacks.json, SECURITY.md, docs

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=2952c8db,fde5ddc3,60d48a0f,c1b3d119,bf2df819,d90b5a5b -->
