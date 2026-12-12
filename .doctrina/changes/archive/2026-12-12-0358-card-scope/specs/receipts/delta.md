# Spec Delta — capability: receipts

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/receipts/spec.md`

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
append-requirement ubiquitous: The system shall read a change's scope as the union of its cards' Files: lines — a file, a directory and everything under it, or a glob — and the paths a person added with `doctrina change scope <id> --add <path> --reason`, kept with the reason in receipts.json; Doctrina's own files shall never be outside it, and a change whose cards carry no Files: line shall be reported as having no declared scope.
append-requirement event: When the tree holds changed files outside a change's scope and outside every other open change's scope, the system shall name them in `doctrina change scope`, `change check`, `review --change` and the close — warning by default, and with config "scope": "block" refusing the close before it applies anything; when an agent's edit tool writes such a file, the guard hook shall say so to the person and the agent without deciding the call.
append-criterion [verified] Files: entries match a file, a directory and a glob and Doctrina's files are always inside; a write outside is noted by the hook without a permission decision and listed by change scope, check and review; with scope block the close refuses before the apply until change scope --add records the file with its reason, which is required; a change with no Files: line is reported as having no declared scope — verified by `packages/doctrina-cli/test/o-escopo-vem-dos-cartoes.test.js`
append-header Source: `packages/doctrina-cli/src/lib/task-scope.js`
bump-version minor
```
