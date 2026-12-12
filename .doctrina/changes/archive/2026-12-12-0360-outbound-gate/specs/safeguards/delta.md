# Spec Delta — capability: safeguards

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/safeguards/spec.md`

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
append-requirement event: When an agent's hook call runs a shell line that leaves the machine — git push, gh pr create or merge, gh release create, npm, pnpm or yarn publish, or a command prefix listed in guard.outbound — the system shall allow it only when no change is open and the last `doctrina verify` passed on the code as it is now, and otherwise answer ask naming what is missing: the open changes, an undeclared gate, a verify that never ran or failed, or code changed since it was green.
append-criterion [verified] With no gate, with verify never run, with code changed since a green verify and with an open change a push, a pull request and a publish ask and name the cause; a clean state allows them, reading the repository is never asked, and a guard.outbound prefix asks too — verified by `packages/doctrina-cli/test/nada-sai-sem-estar-verde.test.js`
bump-version minor
```
