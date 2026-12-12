# Change 0354-guard-gaps — The guard covers PowerShell and search, a new contract passes the scan, doctor names a missing hook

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

Five gaps made the guard look larger than it is, each reproduced in a test
project: the claude hook was never called for PowerShell, so `Get-Content
.env` passed on Windows; a Grep over `.env` handed its lines to the model;
the contract template's example URL carried a user and a password, so a new
project that created a contract failed the secrets check `verify --init`
seeds; `validate` reported the working `guard` key as ignored; and an
adapter installed before the guard shipped had no hook while `doctor` said
nothing. This repository did not run its own guard either. A protection
with a known hole is worse than none: people stop taking care.

## What

- The guard hook decides PowerShell commands and Grep/Glob calls (path and filter glob) as it decides reads and shell lines; the claude matcher names those tools; the contract template's example URL is a placeholder the scan skips; guard is a known config key for validate, doctor and presets; doctor warns on an installed adapter without the guard and upgrade --write merges it in; this repository installs the hook and runs guard scan as its tenth verify check, in CI too.

## Scope boundaries

- packages/doctrina-cli/src/lib/secret-guard.js, src/lib/adapters.js, src/lib/config.js, src/lib/preset.js, src/lib/validation-model.js, src/lib/gates.js, src/commands/doctor.js, src/commands/upgrade.js, the claude adapter and contract templates, .claude/settings.json, .cursor/hooks.json, .doctrina/verify.json, ci.yml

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=9a305f85,de977dad,1730759d,1b98ab75,48729951,d90b5a5b -->
