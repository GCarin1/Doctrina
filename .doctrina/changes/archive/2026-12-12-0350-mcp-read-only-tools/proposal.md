# Change 0350-mcp-read-only-tools — doctrina mcp serves the tree as read-only tools

- **Status:** applied
- **Applied:** 2026-12-12
- **Date:** 2026-12-12
- **Owner:**
- **Lane:** product
- **Affects specs:** cli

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

an agent that speaks MCP read the tree by composing shell lines; the study branch estudo/comparativo-orquestracao added doctrina mcp, without telling clients its tools are read-only

## What

- doctrina mcp: stdio MCP server, 11 read-only tools with readOnlyHint, arguments never flags.

## Scope boundaries

- src/lib/mcp.js, src/commands/mcp.js, index.js, catalog, docs EN/PT, READMEs, AGENTS template surface, test, CHANGELOG.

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

<!-- doctrina:applied-deltas specs/cli/delta.md=28100716,39d9c302,d0e6ca7e,d90b5a5b -->
