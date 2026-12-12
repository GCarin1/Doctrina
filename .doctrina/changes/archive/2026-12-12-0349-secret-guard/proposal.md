# Change 0349-secret-guard — the guard scans for secrets and refuses protected zones by default

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** runtime (confident; signals: secrets) — opened anyway (--force)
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

secrets and credentials leak through an agent session: a key pasted into code, a cat .env in the transcript; the branch estudo/comparativo-orquestracao added a guard (scan, hook) but opt-in, with gaps a stress run found

## What

- guard scan/check/hook (lib/secret-guard.js): secrets and personal data in committable files or a text, masked; the hook denies protected zones (defaults + guard.zones) and edits carrying a secret; claude and cursor adapters install it; verify --init seeds the scan; ADR 0042.

## Scope boundaries

- src/lib/secret-guard.js, src/commands/guard.js, src/index.js (hook door), src/lib/commands.js, src/commands/verify.js (seed), adapter templates, AGENTS.md template surface, docs EN/PT, READMEs, tests, CHANGELOG, ADR 0042.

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

<!-- doctrina:applied-deltas specs/safeguards/delta.md=761d9f1a,c4b717ac,af418a53,1e3b5ab4,d90b5a5b -->
