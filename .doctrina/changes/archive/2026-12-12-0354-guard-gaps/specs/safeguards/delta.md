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
append-requirement event: When an agent's pre-tool-use hook calls `doctrina guard hook` for a search (Grep) or a listing (Glob), or for a PowerShell command, the system shall decide it as it decides a read or a shell command — denying a search path or a filter glob that names a protected zone, and reading a PowerShell path written with backslashes or as -Parameter:value — while a glob with no literal character in its last segment (`*`, `**/*`) is not taken to name a zone.
append-requirement ubiquitous: The claude adapter shall install the guard hook on every tool the hook guards (Read, Write, Edit, MultiEdit, NotebookEdit, Bash, PowerShell, Grep, Glob), and `guard` shall be a configuration key `validate`, `doctor` and a preset accept, so that a working guard configuration is never reported as ignored.
append-requirement event: When `doctrina doctor` runs on a project whose installed claude or cursor adapter carries the Doctrina hooks but not the secret guard, or guards fewer tools than this CLI does, the system shall warn naming the settings file and `doctrina upgrade --write`, which merges only the guard's entries in and keeps every other hook.
append-criterion [verified] PowerShell reads of .env (backslash path, -Path:.env), a Grep in or filtered to .env and a Glob of *.pem are denied while ls *, a Glob of **/* and a Grep of *.js pass; the adapter's matcher equals the guarded tools; init, contract new, verify --init and guard scan run green and the guard key is not reported unknown; doctor names a settings file without the guard and upgrade --write merges it in keeping the person's hooks and widens a narrow matcher — verified by `packages/doctrina-cli/test/o-guarda-nao-tem-porta-dos-fundos.test.js`
append-header Source: `packages/doctrina-cli/src/lib/adapters.js`
bump-version minor
```
