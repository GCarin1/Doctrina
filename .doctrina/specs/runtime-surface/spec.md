# Spec — Runtime Surface

**Capability:** runtime-surface
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Depends on:** cli, gates
**Source:** `packages/doctrina-cli/src/lib/runtime.js`, `packages/doctrina-cli/src/lib/pins.js`
**Last updated:** 2026-12-10
**Version:** 0.2.0

## Purpose

Define how Doctrina checks the runtime surface a project declares in its
contracts — the wiring of environment variables from a workflow to their
consumers, the selectors that must match targets, the structural findings
of a contract set — through `contract check`, the runtime step of `close`,
`validate --runtime`, the runtime row of `doctor` and the shipped CI
action, all of which run the same checks.

Split out of the `gates` spec when that spec crossed its 400-line cap
(change 0326). The seam is the declaration being checked: `gates` keeps the
gates that judge the specs' evidence and the drivers that sequence every
gate, and this spec keeps the checks that hold a contract to the code and
workflows it names.

## Requirements (EARS)

### Ubiquitous

- The system shall check the runtime surface only as the project declares it in a contract, and shall never parse a specific CI system, test runner, or language.
- The system shall report a project whose contracts declare no wiring or selector rows as having an UNCHECKED runtime surface, and shall not report it as passing.
- The system shall collect a contract's structural findings — a port claimed by two services (CT01), a declared environment variable absent from `.env.example` (CT02), a reference to a capability spec that does not exist (CT03) — in the same collection as the runtime findings RT01-RT05, so that `contract check`, the close's runtime step, `validate --runtime` and `doctor` render one verdict.
- The contract check shall accept a variable declared in any committed `.env.example` of the repository, and a contract header `Runtime surface: n/a — <why>` shall replace the unchecked-surface warning.

### Event-driven

- When `doctrina contract check` runs, the system shall verify each declared wiring row against the named workflow, report a variable no env: block exports as an error, and report an origin or name mismatch between the contract and the workflow.
- When a declared variable's origin is one a CI provider can inject as an empty string, the system shall lint the declared consumer for a default that applies only when the variable is absent, and shall state in the finding that the check is textual.
- When a contract declares a Values enum, the system shall report an `.env.example` value outside that set as an error and a consumer that mentions no member of it as a warning.
- When a contract declares a selector, the system shall extract candidates from the declared source glob using the declared pattern and report a selector matching zero targets as an error, naming a near-miss when only the separator differs.
- When `doctrina validate --runtime` runs, the system shall run the same runtime checks as `contract check` in addition to the structural checks, and shall report their errors as validation errors.
- When `doctrina doctor` runs, the system shall report the runtime surface as one further diagnostic row, and with `--env` shall additionally check the local `.env` against the declared names and enums.
- When `doctrina close <id>` reaches the runtime gate, the system shall evaluate the same runtime checks `contract check` renders and refuse the close when any finding is an error, while reporting a finding that is only a warning and continuing.
- When the shipped CI action runs, the system shall run the declared runtime checks as one of its gate steps, so a declaration that no longer holds fails the pipeline instead of passing it.
- When `contract check` finishes with no error, the system shall report in its summary line how many contracts declared no Wiring or Selectors rows, and shall exit 0.
- When `contract check` runs with JSON output requested, the system shall emit a payload distinguishing a runtime surface that was verified from one that was never declared, and shall emit nothing else on standard output.
- When a contract's Wiring, Selectors or References rows are still the scaffold's placeholders (`<NAME>`, `specs/<capability>`), or a skill's `description:` or `when:` frontmatter is still in the scaffold's `<...>` form, the system shall report a warning naming the artifact and the placeholder.
- When `doctrina contract pin <name> <file>...` runs, the system shall record each file's sha256 and the date under the contract's `## Pins`, replacing a pin of the same path, refusing a path that is not a file with nothing written; the contract's structural checks shall report a pinned file that changed as CT04 and one that is gone as CT05, both errors.

### Unwanted-behavior (must-not)

- The system shall not print the value of an environment variable when reporting a local `.env` finding; it shall name the variable and the allowed set only.
- The system shall not report a workflow it cannot read as one that omits a declared variable; it shall report the file as unreadable instead.
- The system shall not describe a contract set as consistent in the summary of `contract check` when no Wiring or Selectors row was declared to check.
- The system shall not close a change while a contract carries a structural error that `contract check` reports, and shall not report a contract with a structural error as "unchecked" because it declares no Wiring or Selectors rows.

### Optional

- Where a wiring row declares its source as `<origin>:<source>`, the system may treat an export reading that source as intended and report no name mismatch, while still reporting an origin mismatch as an error.

## Acceptance criteria

1. [verified] A declared wiring row whose workflow exports nothing fails `contract check` with RT01, and passes once the env: line exists — verified by `packages/doctrina-cli/test/runtime.test.js`.
2. [verified] A consumer default that an empty CI value never triggers is reported (RT03), while an empty-safe form is not — verified by `packages/doctrina-cli/test/runtime.test.js`.
3. [verified] A selector matching zero targets fails with RT05 and names the separator near-miss — verified by `packages/doctrina-cli/test/runtime.test.js`.
4. [verified] `doctor --env` reports enum membership without the offending value appearing in its output — verified by `packages/doctrina-cli/test/runtime.test.js`.
5. [verified] A wiring row declaring `<origin>:<source>` silences the name-mismatch warning while the workflow agrees, and warns again when either side moves — verified by `packages/doctrina-cli/test/runtime.test.js`.
6. [verified] Declaring a source does not switch off the empty-vs-unset check for that row — verified by `packages/doctrina-cli/test/runtime.test.js`.
7. [verified] A change whose contract declares wiring the named workflow does not export is refused by `doctrina close` at the runtime gate, and the same change closes once the export exists — verified by `packages/doctrina-cli/test/integration.test.js`.
8. [verified] A project with no contracts, and one whose contracts declare no rows, close unchanged — the second reported as unchecked rather than passing — verified by `packages/doctrina-cli/test/integration.test.js`.
9. [verified] The shipped CI action carries the runtime step, and the command it runs exits 1 on the same broken declaration — verified by `packages/doctrina-cli/test/integration.test.js`, `action.yml`.
10. [verified] A scaffolded contract produces a summary that names the unchecked runtime surface and never the word "consistent"; a contract whose declared wiring holds produces both the consistency and the row count; and `contract check`, `doctor` and `triage` describe the same undeclared state the same way — verified by `packages/doctrina-cli/test/runtime-commands.test.js`.
11. [verified] An undeclared surface reports `verdict: unchecked` at exit 0, a declared one that holds reports its row count, a declaration that does not hold carries its findings with code, level, message and remedy, the payload parses as the whole of stdout, and the other contract subcommands keep the captured envelope — verified by `packages/doctrina-cli/test/runtime-commands.test.js`.
12. [verified] A contract with a duplicated port and a reference to a missing spec fails `contract check`, stops the close at the runtime step and fails the doctor's runtime row with the same CT codes, while a contract with no defect and no rows stays unchecked at exit 0 — verified by `packages/doctrina-cli/test/the-close-runs-the-whole-contract-check.test.js`.
13. [verified] a sibling repository's file pinned by a relative path passes contract check, fails it as CT04 once it changes, passes again once pinned again, and fails as CT05 once deleted; a missing file pins nothing — verified by `packages/doctrina-cli/test/o-contrato-fixa-o-arquivo-de-outro-time.test.js`

## Out of scope for this spec

- The closing sequence and the other gates it drives (coverage, trace,
  review, verify, docs) — covered by the `gates` capability spec.
- Scaffolding a contract (`contract new`) — covered by the `authoring`
  capability spec.
- What a project's runtime should be: the contract states it; this spec
  only checks the code and workflows against it (ADR 0005).
