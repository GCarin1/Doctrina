# Spec Delta — capability: cli

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/cli/spec.md`

<!--
For ADDED: include the full new spec body below. On apply, the body is
written verbatim to the target path.

For MODIFIED: prefer a fenced `ops` block — on apply the CLI executes it
against the target spec, all ops or none (ADR 0007). The verbs cover
headers, acceptance criteria, AND the EARS requirement bullets, so a
typical delta applies mechanically end to end, and the prose sections
(Purpose, Out of scope, Maturity) take append-section / replace-section.
A MODIFIED delta with no `ops` block prints a manual-merge pointer.

  ```ops
  set-header Implementation: verified — durable adapter (`src/db.ts`)
  bump-version minor
  set-criterion 1: verified
  append-criterion [verified] new signal — verified by `test/x.test.ts`
  append-criterion [unverified] a signal no test proves yet
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
  extend-requirement ubiquitous 3: `/v1/export`
  replace-criterion 3: [unverified] the signal, reworded in place
  append-section Out of scope: - refunds to a card
  replace-section Purpose: Takes payments and refunds them.
  ```

Requirement sections: ubiquitous | event | state | unwanted | optional.
To take one out: `remove-requirement <section> <n>` / `remove-criterion <n>`
(the criteria after it renumber; write removals highest number first).
append-* ops resolve numbering/position at APPLY time, so several open
changes appending to the same spec never collide on numbers — order of
application decides.

For REMOVED: the body may be empty; on apply, the target spec file is
deleted and the capability is recorded in the change archive only.
-->

---

<!-- delta body below -->

```ops
append-requirement event: When `doctrina mcp` runs in a project, the system shall serve the Model Context Protocol on stdio with read-only tools that each run the matching CLI command in the project and return its text and exit code — prime, context, show, search, status, next, why, validate, change check, guard check and guard scan of a text — marking every tool readOnlyHint, exposing nothing that writes, refusing an argument that starts with "-" and an unknown tool or argument as an error result, and answering a notification with nothing.
append-criterion [verified] every tool is marked read-only and no tool name writes; an argument starting with "-", an unknown tool and a missing argument are refused; over stdio initialize, tools/list and tools/call answer as the CLI does and a notification gets no reply — verified by `packages/doctrina-cli/test/o-mcp-le-a-arvore-sem-escrever.test.js`
append-header Source: `packages/doctrina-cli/src/commands/mcp.js`, `packages/doctrina-cli/src/lib/mcp.js`
bump-version minor
```
