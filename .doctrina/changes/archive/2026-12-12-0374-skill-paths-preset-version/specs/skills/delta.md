# Spec Delta — capability: skills

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/skills/spec.md`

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
append-requirement event: When a task card's Files line names a file that a skill's paths frontmatter matches, the card shall carry that skill, whole while the card budget has room and as one pointer line with its file when it does not.
append-requirement event: When a preset is laid over a project, the project's config shall record the preset's name, version and origin.
append-requirement event: When the preset at the recorded origin carries a newer version than the one recorded, doctrina doctor shall warn and name doctrina upgrade --preset <origin> --write.
append-criterion a matching skill is carried whole or as a pointer by budget, verified by `packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js`
append-criterion the preset's version and origin are recorded and doctor names a newer version, verified by `packages/doctrina-cli/test/a-skill-vai-no-cartao-pelo-caminho.test.js`
append-header Source: `packages/doctrina-cli/src/lib/skill-paths.js`
bump-version minor
```
