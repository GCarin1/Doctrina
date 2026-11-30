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
append-requirement event: When the mouse wheel turns over the console, the system shall scroll the conversation three lines a notch, stop at its first line, and give the mouse back to the terminal on leaving.
append-requirement event: When an agent's turn reports calls it was refused and the agent takes approvals from the console, the system shall list them numbered as permission rules, and `/allow <n>`, `/allow all` or `/allow <rule>` shall add them to that agent's allowed rules for the directory, passed on its command line from then on, telling the agent of a conversation what was approved so it goes on.
append-requirement event: When the word being typed after a command starts with `-`, the system shall list that command's flags as its own `--help` names them, and complete the chosen one on tab.
append-requirement event: When a line starts with `doctrina` or with `--`, the system shall run it as the command it names, and show it as it was typed.
append-requirement unwanted: The system shall not allow an agent a call no person approved in the console, nor keep an approval in the project.
append-criterion [verified] The wheel is read from a mouse report, a click is not a key, and a report cut by a chunk boundary waits; the wheel scrolls three lines and, spun past the top, one notch down leaves it; a refused call is numbered once as an exact rule, `/allow 1` keeps it, tells the agent and resumes, and it reaches Claude Code's `--allowedTools` and Copilot's `--allow-tool` while an agent that takes none gets nothing; a rule typed by hand, the list and `/allow clear` work; a command's flags come from its `--help` once and tab completes one; `doctrina status --json` and `--version` run as commands shown as typed, and a request starting with a dash stays a request — verified by `packages/doctrina-cli/test/o-console-rola-aprova-e-completa-flags.test.js`.
set-header Source: `packages/doctrina-cli/src/commands/ui.js`, `packages/doctrina-cli/src/lib/{console-model,console-view,console-state,console-prefs,console-room,agent-bridge}.js`, `scripts/console-audit.py`
bump-version minor
```
