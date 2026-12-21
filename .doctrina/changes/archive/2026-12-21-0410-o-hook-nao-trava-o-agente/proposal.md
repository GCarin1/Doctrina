# Change 0410-o-hook-nao-trava-o-agente — A hook that cannot run doctrina does not lock the agent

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

A person's GitHub Copilot session (2026-12-21) was locked: every tool call, `doctrina prime` included, was "Denied by preToolUse hook from repo settings (hook errored)" until they deleted .claude/settings.json. Copilot runs the hooks in .claude/settings.json, denies a preToolUse hook that exits with anything but 0 or 2, and the 0.29 wrapper passed a doctrina missing from the hook's PATH on as exit 127 (1 under cmd). The guard also let Copilot's `view` of .env through.

## What

- A secret-guard hook whose doctrina does not start asks the person and exits 0 instead of letting Copilot deny every tool; the guard reads Copilot's view/create/edit; upgrade --write replaces the 0.29 wrapper.

## Scope boundaries

- The claude and cursor adapter templates, adapters.js and secret-guard.js; no other hook.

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=20df3351,87be1ddb,1ef1d727,7d807996,d90b5a5b -->
