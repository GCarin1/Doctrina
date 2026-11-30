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
append-requirement ubiquitous: The system shall show each line a command prints with its own indent, wrap once the prose the command had already wrapped, and continue a wrapped line under the text it continues — past a list marker, at the column of a description.
append-requirement ubiquitous: The system shall show a notice on the bottom line apart from the key hints, alone when both do not fit.
append-requirement event: When an agent is started, the system shall put first on its PATH a `doctrina` that runs the same CLI the console runs.
append-requirement event: When the console opens at a workspace root, the system shall offer the commands of deliveries and not a project's `/work`, `/close` or mentions; where there is no project, `/init` and `/onboard`.
append-requirement event: When a command typed after `/` is not one the CLI knows, the system shall start no process and name the closest command and `/help`.
append-criterion [verified] An agent started with no `doctrina` on PATH runs the console's own version through its launcher, which goes first on PATH under the key the platform spells and quotes what it runs; a workspace root opens on deliveries and a directory with no project on `/init`; prose already wrapped is wrapped once while a break that fits, a list, a table and a lead-in are kept; a wrapped line continues under its text; a notice stands apart from the hints; an unknown command starts nothing and names the closest one; a tiny window says so whole — verified by `packages/doctrina-cli/test/a-auditoria-do-console-pelo-terminal.test.js`.
replace-requirement event 9: When a request is sent and no agent is selected or found, the system shall say why — none selected, the agents switched off by `DOCTRINA_AGENT` while one is installed, or none of the catalog's binaries on PATH, each named — and name `/work` as the way to open the change by hand.
bump-version minor
```
