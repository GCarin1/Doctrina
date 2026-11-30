# Spec Delta — capability: scaffolding

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/scaffolding/spec.md`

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
append-requirement event: When an adapter writes an agent's hooks, the system shall run Doctrina in them the way it is installed where the adapter runs — `doctrina` for a global install, `npx --no-install doctrina` for the project's own, `npx --yes doctrina-cli@<version>` from npx's cache — replace a Doctrina hook an earlier version wrote instead of adding a second, and make Claude Code's session hook say when the primer did not run.
append-requirement event: When `doctrina doctor` runs in a project whose agent hooks would not find Doctrina, the system shall say which hook and how to reinstall it.
append-criterion [verified] A hook runs `doctrina`, `npx --no-install doctrina` or `npx --yes doctrina-cli@<version>` by where the CLI is installed; `adapter add claude` over an earlier hook leaves one primer and the person's own hook; the session hook, run with no doctrina to be found, exits 0 and says the primer did not run; doctor names a hook whose doctrina is neither on the PATH nor in the project — verified by `packages/doctrina-cli/test/hooks-verify-e-criterios-inspecionados.test.js`.
bump-version minor
```
