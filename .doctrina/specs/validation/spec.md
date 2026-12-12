# Spec — Empirical Validation Protocol

**Capability:** validation
**Status:** active
**Implementation:** implemented
**Realizes:** SC1, SC2, SC3
**Source:** `packages/doctrina-cli/src/lib/{doc-model,validation-model}.js`
**Last updated:** 2026-09-11
**Version:** 0.18.0

## Purpose

Define a measurable protocol a project can run to decide whether
Doctrina is paying for itself. The protocol compares work performed
without Doctrina (baseline) against work performed with Doctrina
(treatment) using pre-declared metrics and pre-declared decision
triggers, so the team avoids the "AI productivity paradox" of
mistaking velocity for value.

## Required metrics

The system shall measure every item below in both baseline and
treatment cohorts using the same definition in each cohort.

| Metric | Definition | Pair |
|--------|------------|------|
| Lead time for changes | Wall-clock from first commit on a feature branch to the deploy that lands it. | Quality: change failure rate. |
| Change failure rate | Proportion of deploys that cause incidents, rollbacks, or hotfixes. | Velocity: lead time, deployment frequency. |
| Mean time to restore service | Wall-clock from incident open to incident close for production incidents tied to a deploy. | Velocity: deployment frequency. |
| Deployment frequency | Number of production deploys per unit time. | Quality: change failure rate, MTTR. |
| Rework rate | Proportion of deploys that are unplanned because of a problem found in production (DORA 5th metric, 2025). | — (already a quality metric). |
| Cost per feature | Token spend (preferred) or wall-clock developer hours per completed feature. | Quality: change failure rate. |
| PR review time | Wall-clock from PR opened to PR merged. | — (the Faros 2025 watchdog metric). |

## Requirements (EARS)

### Ubiquitous

- The system shall define the seven metrics above as the required
  measurement set for any Doctrina validation run.
- The protocol shall pair every velocity metric with at least one
  quality metric.
- The protocol shall declare decision triggers in advance, before
  any data is collected.
- The protocol shall be re-runnable as Doctrina, the team, or the
  codebase evolves.
- The system shall verify itself the way a user installs it, packing the CLI, installing the tarball outside the repository, and driving a project through the whole lifecycle with the installed binary.
- The system shall define the on-disk artifact grammar in one module, and every header read, section extraction, and header write shall go through it.
- The system shall read headers leniently, accepting every recognised written form, and write them strictly in one canonical form whose list-or-bare style is decided by the artifact kind.
- The system shall treat an artifact marked `(external)` in a Pipeline step as supplied from outside the pipeline, and shall not require a producing step for it.
- The system shall keep the grammar for reading an artifact off disk in one document model, and every module that parses an artifact shall read that grammar from there rather than define its own.
- The system shall read a change proposal's title through the document model, treating the separator between the change id and the title as a dash surrounded by whitespace — never a bare hyphen, which an id contains — and returning the whole heading when it carries no `Change <id>` prefix.
- The system shall treat an HTML comment in an artifact as annotation rather than content, and every module that scans an artifact shall obtain the comment ranges from the document model instead of deciding for itself.
- The system shall recognise, in one place, a section body that is still the shipped template — empty, only its instructional comment, or only a placeholder — and every module that must tell the mould from authored content shall use it.
- The system shall parse task checkboxes in one module, treating a box with nothing written after it as an unwritten task rather than as no task at all, and every surface that counts or lists boxes shall read that parse.
- The system's own test suite shall read and compare artifacts independently of line terminators, so a checkout that stores them as CRLF runs the same gate as one that stores them as LF.
- The system shall parse acceptance criteria through exactly one implementation, so that every surface reporting them agrees about what a criterion is.
- The system shall remove a leading byte-order mark when reading any file, so that no surface treats an encoding artifact as content or as a missing heading.
- The system shall accept each EARS form in Portuguese beside its English one (o sistema deve, quando, enquanto, não deve, onde … pode) and shall word its EARS warnings in the project's language, or in the spec's own when the project declares none.
- The system shall name the moved field in an index metadata drift error, give the spec set command in the active-but-planned warning, stop recommending intent anchors once every spec answers Realizes with n/a, and set the Realizes header through spec set.

### Event-driven

- When a team adopts Doctrina, it shall first record baseline
  metrics on three to five work items completed without the
  framework.
- When the same team has completed three to five work items of
  comparable complexity with Doctrina active, it shall record
  treatment metrics using the same definitions and the same
  recording shape.
- When treatment data is collected, the team shall produce a
  comparison record listing every metric, baseline value, treatment
  value, and the outcome of every trigger.
- When the end-to-end harness runs, the system shall assert that the structural, template, and diagnostic gates are green at each lifecycle step, and that every bundled adapter installs into a project that passes its own checks.
- When `doctrina validate --fix` runs, the system shall repair headers that are recognised but not canonical, preserving each line's existing ending and never altering content.
- When a spec declares a `### Pipeline` block, the system shall report as an error any step that requires an artifact which no earlier step produces, and any step numbering that does not read in execution order.
- When a skill's `when:` frontmatter names no concrete keyword, path, command or error string, the system shall warn that nothing can match the trigger.
- When a capability spec carries an acceptance criterion still in the scaffold's placeholder form, the system shall report it, saying that its cited proof resolves nowhere.
- When an ADR's Evidence or Landed cites a path with braces, `doctrina validate` shall check each expanded path, and when the newest ADR is dated before an earlier-numbered one it shall warn; `DOCTRINA_TODAY=<YYYY-MM-DD>` shall set the date the CLI writes.

### State-driven

- While the project is in baseline-collection mode, the work items
  being measured shall contain no Doctrina artifacts.
- While the project is in treatment-collection mode, the work items
  being measured shall be performed against an initialised
  `.doctrina/` tree with the relevant adapters installed.

### Unwanted-behavior (must-not)

- The protocol shall not declare Doctrina a success based solely on
  velocity metrics.
- The protocol shall not compare a treatment cohort to a baseline
  collected in a materially different period (team composition
  change, stack change, market change, scope change of similar
  magnitude).
- The protocol shall not require statistical significance testing.
  Sample sizes are too small and the goal is honest before/after
  measurement against pre-declared thresholds, not research-grade
  inference.
- The system shall not treat bold prose as a metadata header; a header carries a colon and lives before the first section.
- The system shall not count a bullet, a command reference, or a fenced block that lies inside an HTML comment as authored content of the artifact.
- The system shall not treat an artifact it owns that holds no content, or content with no title heading, as a well-formed artifact; it shall report an error, because a header comparison finds nothing to disagree with in a file that has no headers.
- If a capability spec is active and declares no acceptance criterion, the system shall not report the tree as structurally sound, because a capability that states what the system must do and nothing about how anyone would know it does cannot be proven.
- The system's tests shall not assert against a fixture transformation without first establishing that the transformation occurred, so a pattern that matches nothing fails rather than passing quietly.
- The system shall not read a numbered item inside a fenced code block as an acceptance criterion, nor its citations as that criterion's proof.
- The system shall not read a metadata header out of an HTML comment, in any reader or writer of the document model, because annotation is not something the author wrote.
- The system shall not warn that a spec passed its size cap without naming the command that consolidates it.

### Optional

- Where token-level instrumentation is available, the team may
  collect cost-per-feature in tokens; otherwise the team shall use
  wall-clock developer hours.
- Where a documentation site or dashboard exists, the team may
  publish the comparison record there. In its absence, a Markdown
  table committed under `docs/` is sufficient.
- Where `--runtime` is given, the system may additionally run the declared runtime checks and report their findings as validation errors and warnings.

## Decision triggers

The protocol shall evaluate, after every run, the four triggers
below independently. More than one may fire.

1. **Keep or expand** Doctrina if rework rate drops in treatment AND
   change failure rate does not rise.
2. **Simplify** Doctrina if PR review time grows by more than 50% in
   treatment (Faros 2025 paradox threshold).
3. **Cut any individual context artifact** (a specific doc, a
   specific spec) whose A/B comparison shows no improvement in task
   success OR a cost increase of more than 20% without a quality
   gain (ETH Zurich AGENTbench threshold).
4. **Eliminate any artifact category** whose files were not read by
   humans or agents during the treatment period.

## Compliance rubric for a validation run

This rubric grades a RUN of the protocol by an adopting team; it is
process guidance, not a repo-resident claim (so it carries no evidence
citations — see the acceptance criteria below for what this repository
itself delivers). A run is protocol-compliant when:

1. Baseline metrics are recorded for three to five work items.
2. Treatment metrics are recorded for three to five work items of
   comparable complexity, using identical metric definitions.
3. A comparison record exists that evaluates all four triggers
   against the data.
4. The comparison record is committed somewhere durable in the
   repository (an ADR or a doc).
5. Any decision flowing from the triggers (cut an artifact,
   simplify, keep, expand) is itself recorded as an ADR if it is
   architecturally significant.

## Acceptance criteria

The validation capability is delivered when:

1. [inspected] The protocol is published in both languages —
   `docs/en/validation.md` and `docs/pt/validation.md`.
2. [inspected] The protocol defines the seven required metrics with
   cohort-identical definitions and pairs every velocity metric with a
   quality metric — the table in `docs/en/validation.md`.
3. [inspected] The four decision triggers are pre-declared with their
   thresholds (Faros 50%, AGENTbench 20%) — `docs/en/validation.md`.
4. [inspected] The recording shape for baseline and treatment cohorts
   is documented with a concrete example record —
   `docs/en/validation.md`.
5. [verified] The tooling half of the protocol ships in the CLI:
   `doctrina metrics` snapshots and diffs local git-derived metrics —
   `packages/doctrina-cli/src/commands/metrics.js`, proven by
   `packages/doctrina-cli/test/integration.test.js`.
6. [verified] The packed-install harness drives init, spec, work, delta, check, close, and archive with the installed binary and asserts the gates at each step — `scripts/e2e-packed.mjs`.
7. [verified] Pointed at the commit preceding the fixes, the harness reproduces the adapter data loss, the failing adapter check, the born-stale index, the ungated apply, and the git first-run error — `scripts/e2e-packed.mjs`.
8. [verified] Every recognised header form parses, bold prose does not, and writing produces one canonical form — verified by `packages/doctrina-cli/test/doc-model.test.js`.
9. [verified] Every artifact in this repository and in the shipped examples round-trips through the model unchanged — verified by `packages/doctrina-cli/test/doc-model.test.js`.
10. [verified] `validate --fix` repairs a non-canonical header end to end and the finding clears — verified by `packages/doctrina-cli/test/doc-model.test.js`.
11. [verified] A pipeline step requiring what a later step produces is an error, and the same steps in order are not — verified by `packages/doctrina-cli/test/pipeline.test.js`.
12. [verified] A vague skill trigger warns and a concrete one does not — verified by `packages/doctrina-cli/test/orchestration.test.js`.
13. [verified] The frontmatter and spec-delta parsers live in the document model, no other module defines them, and no library depends on a command module — verified by `packages/doctrina-cli/test/one-collector.test.js`.
14. [verified] A multi-word change id no longer leaks into the title, an id with no hyphen and a heading with no prefix are unchanged, a heading with no separator is returned whole, and no module outside the document model carries the parse — verified by `packages/doctrina-cli/test/change-title.test.js`.
15. [verified] A comment is blanked without moving any surviving character or line, and a bullet, a command name and an ops fence inside one all stop being read as content while an op value containing a comment marker still applies verbatim — verified by `packages/doctrina-cli/test/comment-is-not-content.test.js`.
16. [verified] A section that is only the template's annotation is unwritten and one with a line of prose is not, every accepted decision in this repository is written, and a scaffolded criterion is reported while a written one citing real proof is silent — verified by `packages/doctrina-cli/test/the-mould-is-not-content.test.js`.
17. [verified] `prime`, `report`, `handoff` and `next` report the same number of boxes for one change, `change tick` lists exactly the unchecked boxes of the tasks file plus the proposal's Verification section and names which file each came from, and no module outside the document model carries a box regex of its own — verified by `packages/doctrina-cli/test/one-box-count.test.js`.
18. [verified] Every artifact kind — product, spec, ADR, proposal, contract and skill — is caught when emptied, and whitespace alone is not content — verified by `packages/doctrina-cli/test/an-empty-artifact-does-not-pass.test.js`.
19. [verified] Content with no title, and a title that exists only inside a comment, are both reported, while a well-formed tree stays clean — verified by `packages/doctrina-cli/test/an-empty-artifact-does-not-pass.test.js`.
20. [verified] An active spec with no criteria fails the structural gate, whether the section is empty or absent, while a draft spec with none still passes — verified by `packages/doctrina-cli/test/an-active-spec-says-how-to-prove-it.test.js`.
21. [verified] An active spec that declares criteria passes, and `clarify`, `doctor` and `validate` reach the same verdict on the same tree — verified by `packages/doctrina-cli/test/an-active-spec-says-how-to-prove-it.test.js`.
22. [verified] The nine repaired files pass on a CRLF checkout, and no file under `src/` is changed to make them — verified by `packages/doctrina-cli/test/a-recommendation-states-its-cost.test.js`.
23. [verified] A fixture that renames the recommended headings is held to having renamed them, so the case cannot measure its own no-op — verified by `packages/doctrina-cli/test/a-recommendation-states-its-cost.test.js`.
24. [verified] The repository root a test builds from resolves on Windows as well as on POSIX — verified by `packages/doctrina-cli/test/check-docs.test.js`.
25. [verified] A fenced example is not counted, and its citation does not become the real criterion's proof — verified by `packages/doctrina-cli/test/an-example-is-not-a-criterion.test.js`.
26. [verified] `coverage` and `show` report the same count for the same spec, because both read through the shared parser — verified by `packages/doctrina-cli/test/an-example-is-not-a-criterion.test.js`.
27. [verified] A heading inside a fence does not open the criteria section, and fence tracking follows the CommonMark closing rule — verified by `packages/doctrina-cli/test/an-example-is-not-a-criterion.test.js`.
28. [verified] A spec, and an index.json, saved with a byte-order mark are read exactly as the same files without one — verified by `packages/doctrina-cli/test/a-byte-order-mark-is-not-content.test.js`.
29. [verified] Marking every always-read artifact in a tree changes no gate's verdict, and a mark in the middle of a file is left alone — verified by `packages/doctrina-cli/test/a-byte-order-mark-is-not-content.test.js`.
30. [verified] A header inside a comment is collected by neither reader and written over by neither writer, and a real header beside a commented example is the one both return — verified by `packages/doctrina-cli/test/doc-model.test.js`.
31. [verified] The consolidation command that the size-cap warning names opens a change for that capability — verified by `packages/doctrina-cli/test/uma-spec-tambem-encolhe.test.js`.
32. [verified] Every Portuguese EARS form passes and a Portuguese requirement that breaks its section's form is flagged in Portuguese, an accented modal (deverá) included; English keywords around Portuguese content pass; the project's language words the warning; validate on a Portuguese project reports no EARS warning for well-formed requirements — verified by `packages/doctrina-cli/test/ears-em-portugues.test.js`.
33. [verified] The drift error names status index and file values; the planned warning gives spec set --implementation with the capability; next recommends anchors with the n/a way out and stops once spec set --realizes writes n/a — verified by `packages/doctrina-cli/test/tres-mensagens-nomeiam-o-conserto.test.js`.
34. [verified] Braces in ADR evidence expand, DOCTRINA_TODAY dates a new ADR, and an ADR dated behind its predecessor warns — verified by `packages/doctrina-cli/test/bordas-do-relatorio-aegis.test.js`

## Out of scope for this spec

- Automated collection of the seven protocol metrics (deploy counts,
  incidents, PR review times). `doctrina metrics` supplies only local
  git-derived proxies; the protocol metrics are recorded by the team.
- Statistical methodology beyond pre-declared thresholds.
- Cross-team or cross-project aggregation.
