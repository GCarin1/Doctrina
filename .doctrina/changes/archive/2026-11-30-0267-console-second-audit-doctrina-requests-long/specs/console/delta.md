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
append-requirement ubiquitous: The system shall wrap again, from one frame to the next, only the entries of the conversation that can still change, so a frame of a long conversation is drawn in milliseconds.
append-criterion [verified] `doctrina me ajude a criar o login` goes to the agent while `doctrina next`, `doctrina status --json`, `doctrina --version` and `doctrina` alone are commands; the lines kept between frames equal the lines drawn from nothing after each of 120 appended entries of every kind at two widths; a frame of 20,000 entries draws in under 40 ms; two consoles in one directory keep each other's approval and model, and a removal is kept — verified by `packages/doctrina-cli/test/a-segunda-auditoria-do-console.test.js`.
replace-requirement event 31: When a line starts with `doctrina` followed by nothing, a command or a flag, or starts with `--`, the system shall run it as the command it names and show it as it was typed; a line in which `doctrina` is followed by other words is a request.
replace-requirement event 15: When an agent, a model or an approval is chosen, the system shall keep it in `$DOCTRINA_HOME/console.json` under the directory the console was opened in, writing only what this console changed since it last read the file, so two consoles in one directory keep each other's choices.
bump-version minor
```
