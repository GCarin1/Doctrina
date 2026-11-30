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
append-requirement event: When an agent is looked for on Windows, the system shall take only a file PATHEXT names, start the program and script a `.cmd` launcher names directly, and pass through cmd.exe, every argument escaped, only a launcher it cannot read.
append-requirement event: When esc interrupts an agent on Windows, the system shall end the agent's whole process tree.
append-requirement event: When the terminal delivers the wheel as a burst of arrows — on Windows, where the console asks for alternate scroll — the system shall scroll a line for each arrow of the burst, and keep a single arrow for the input history.
append-requirement event: When an agent is started on Windows, the system shall give it the console's `doctrina` both as a `.cmd` and, for Git Bash, as an extensionless script.
append-criterion [verified] On Windows npm's extensionless script beside `claude.cmd` is not taken; npm's shim, a launcher with its own `node.exe` and one naming an `.exe` are each started directly, Cursor's prompt passed whole and a rule with a space kept one argument; a launcher that cannot be read goes through cmd.exe with each metacharacter escaped twice; the agent's `doctrina` is a `.cmd` and a Git Bash script; the console asks a Windows terminal for alternate scroll, a burst of arrows scrolls and a single arrow is history; and on Windows a real agent behind each kind of launcher receives the request as typed — verified by `packages/doctrina-cli/test/o-console-no-windows.test.js`.
replace-requirement unwanted 1: The system shall not pass an agent any flag that skips its approvals, and shall not let a shell read a typed request as commands.
replace-criterion 6: [verified] Each agent's command line is the documented one with the session resumed, `DOCTRINA_AGENT_ARGS` appended, Claude's and Gemini's prompt on stdin, and no flag that skips approvals for any agent; a `.cmd` launcher that cannot be read runs through cmd.exe with every argument escaped and the prompt never unescaped; Cursor's and Codex's stream events are read as text, tool calls, sessions and results — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
bump-version minor
```
