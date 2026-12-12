# Spec Delta — capability: gates

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/gates/spec.md`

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
remove-requirement ubiquitous 33
remove-requirement ubiquitous 19
remove-requirement ubiquitous 6
remove-requirement ubiquitous 5
remove-requirement event 56
remove-requirement event 48
remove-requirement event 42
remove-requirement event 31
remove-requirement event 30
remove-requirement event 29
remove-requirement event 28
remove-requirement event 23
remove-requirement event 22
remove-requirement event 21
remove-requirement event 20
remove-requirement unwanted 29
remove-requirement unwanted 17
remove-requirement unwanted 9
remove-requirement unwanted 8
remove-requirement optional 1
remove-criterion 63
remove-criterion 46
remove-criterion 39
remove-criterion 24
remove-criterion 23
remove-criterion 22
remove-criterion 20
remove-criterion 19
remove-criterion 18
remove-criterion 14
remove-criterion 13
remove-criterion 12
set-header Source: `packages/doctrina-cli/src/commands/{coverage,trace,review,verify,analyze,clarify,close,doctor,ci}.js`, `packages/doctrina-cli/src/lib/{gates,coverage-model,trace-model,analysis,clarity,clarify-scan,reproducibility,signoff,docs-impact,verify-cache,install,properties}.js`, `scripts/bench.js`, `scripts/e2e-packed.mjs`, `scripts/release.mjs`, `scripts/github-releases.mjs`, `scripts/dogfood/**`, `action.yml`, `packages/doctrina-cli/src/lib/apply-undo.js`, `packages/doctrina-cli/src/lib/verify-scope.js`
append-section Purpose: The checks that hold a contract to the code and workflows it names — `contract check`, the close's runtime step, `validate --runtime` and the doctor's runtime row — moved to the `runtime-surface` spec when this one crossed its 400-line cap again (change 0326).
append-section Out of scope: - The runtime surface a contract declares and the checks that hold it (`contract check`, the runtime step) — covered by the `runtime-surface` capability spec.
bump-version minor
```
