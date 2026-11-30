# Change 0268-release-0-22-2 — Release 0.22.2

- **Status:** applied
- **Applied:** 2026-11-30
- **Date:** 2026-11-30
- **Owner:**
- **Lane:** product (uncertain) — opened as chore
- **Documented surface:** n/a — a patch release stamps versions; the surfaces it ships were documented by changes 0264–0267
- **Affects specs:** (none — chore)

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

Changes 0264–0267 make the console usable and start it on Windows: the agent runs the console's own `doctrina`, refused calls are approved with `/allow`, the wheel scrolls, a command's flags are offered, Claude Code and Cursor start from `.cmd` launchers, and a long conversation stays fast. Change 0269 fixes three defects reported from a real project: hooks that called a `doctrina` not on the PATH, a verify gate that showed the check count, and coverage that took any file as proof. The maintainer asked for them as release 0.22.2.

## What

Stamp 0.22.2 with `scripts/release.mjs`: package.json and lockfile, AGENTS.md's changed block, the three READMEs, SECURITY.md and every index's framework_version; the Unreleased CHANGELOG content moves under [0.22.2]. AGENT_CHANGELOG gains three lines on what an agent now does differently: stop and name the command when the console refuses one, never `doctrina init` at a workspace root, and prove a `[verified]` criterion with a test or `verify:<check>` — `[inspected]` when reading a file is the proof.

## Scope boundaries

Version stamps, the changelog and the agent changelog only; the behaviour it ships was closed in 0264–0267.

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas none -->
