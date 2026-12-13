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
append-requirement ubiquitous: The guard hook shall read a shell line as its commands, quotes, redirects, heredocs, substitutions and pipes, and shall decide the program a wrapper, a nested shell or an interpreter's string starts as it decides that program on its own.
append-requirement event: When a shell line removes, moves or overwrites a folder that holds a file configuring the guard or the gates, the guard hook shall ask the person.
append-requirement event: When a recursive search, or a Grep in a named folder, reaches a protected or a data file, the guard hook shall ask, naming the file and how to leave it out.
append-requirement unwanted: If a name stands in a pattern, a message, the text of a heredoc or a question about whether it exists, then the guard hook shall not take it for a file the command opens.
append-criterion [verified] Over 30 wrapped pushes, pull requests and publishes ask; removing or overwriting .claude, .doctrina or .git asks; grep -r over a folder with a .env or a data file asks and an --exclude passes; .env is denied by 20 other ways to open it; over 70 ordinary commands pass — verified by `packages/doctrina-cli/test/o-guarda-le-a-linha-como-o-shell.test.js`
append-header Source: `packages/doctrina-cli/src/lib/shell-line.js`
bump-version minor
```
