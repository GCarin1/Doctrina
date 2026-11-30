# Spec Delta — capability: console

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/console/spec.md`

<!--
For ADDED: include the full new spec body below. On apply, the body is
written verbatim to the target path.

For MODIFIED: prefer a fenced `ops` block — on apply the CLI executes it
against the target spec, all ops or none (ADR 0007). The verbs cover
headers, acceptance criteria, AND the EARS requirement bullets, so a
typical delta applies mechanically end to end; only free-prose rewrites
(Purpose, Maturity, ...) stay a by-hand merge. A MODIFIED delta with no
`ops` block prints a manual-merge pointer.

  ```ops
  set-header Implementation: verified — durable adapter (`src/db.ts`)
  bump-version minor
  set-criterion 1: verified
  append-criterion [unverified] new signal — verified by `test/x.test.ts`
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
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
append-requirement event: When Cursor refuses to run in a folder it has not trusted, the system shall list the refusal as the numbered rule trust, and /allow shall keep it for the directory, pass it as Cursor's --trust and send the refused request again, never passing --yolo or -f.
append-criterion [verified] Cursor's Workspace Trust refusal, on stdout or stderr, is listed as trust and its --yolo advice is not shown; /allow 1 keeps it, passes --trust and asks the request again, and a second console in that folder starts trusted; a command rule is refused for Cursor, and no command line carries --yolo or -f — verified by `packages/doctrina-cli/test/o-console-confia-a-pasta-para-o-cursor.test.js`.
bump-version minor
```
