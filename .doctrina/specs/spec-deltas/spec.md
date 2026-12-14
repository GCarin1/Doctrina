# Spec — Spec Deltas

**Capability:** spec-deltas
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Depends on:** cli, authoring
**Source:** `packages/doctrina-cli/src/lib/{change-ops,applied-deltas,spec-ops,delta-advice}.js`
**Last updated:** 2026-12-10
**Version:** 0.5.0

## Purpose

Define how a change states what it does to a spec: the MODIFIED delta's
`ops` block — the verbs that set headers, append, replace, extend and
remove requirements and criteria, and write prose sections — and the
commands that write it (`change delta`), preview it (`change check`) and
merge it into the spec (`change apply`), with the advice they print about
what a delta replaces or leaves behind.

Split out of the `authoring` spec when that spec crossed its 400-line cap
(change 0325). The seam is the delta itself: `authoring` keeps the commands
that create and move artifacts through their lifecycle, and this spec keeps
the grammar a change uses to say what it does to a spec and the commands
that read and apply it.

## Requirements (EARS)

### Ubiquitous

- The system shall support the EARS requirement verbs `append-requirement <section>: <text>` and `replace-requirement <section> <n>: <text>` in a MODIFIED delta's ops block, resolving bullet position and numbering at apply time so concurrent open changes appending to the same spec cannot collide.
- The system shall let a MODIFIED delta take a requirement or an acceptance criterion out — `remove-requirement <section> <n>` and `remove-criterion <n>`, the criteria after a removed one renumbered — and every op that replaces or removes an item shall take it whole, continuation lines included.
- The system shall drop the RANKED GUESS comment when change delta writes ops into the guessed delta, say that stale prose is edited in the spec itself, and say, when a close stops past its apply step, that the apply was undone — or, for a change applied before the close began, that the delta is applied and close resumes.
- The RANKED GUESS comment of a guessed delta shall say that `change delta` confirms the capability and removes the comment, and the delta advice shall end by saying it is advice the close does not stop on.
- The ops grammar shall provide `append-header <Name>: <text>`, which adds to a header's value — after ", " for a list header (Source, Depends on, Realizes), skipping an item already listed and replacing n/a, and after "; " for any other — and `cite-criterion <n>: <path>`, which marks criterion n [verified] and appends its proof; `set-header` in a delta shall add a header the spec does not have, and append-header on a state header (Status, Implementation) shall add the text to the header's note, after " — " when it has none, refusing a value that is itself a state and naming set-header.
- The ops grammar shall provide `append-section <Heading>: <text>` and `replace-section <Heading>: <text>`, which write a prose section of the spec matched by its heading or the start of it — append adding a line, replace swapping the body while keeping its comments and reporting what it took out — and shall refuse them on the Requirements and Acceptance criteria sections, naming the ops that write those.
- The ops grammar shall provide `extend-requirement <section> <n>: <text>`, which adds the text to the end of requirement n — before its closing period and any closing parenthetical, after ", " unless the text starts with its own punctuation — continuation lines included, and reports the requirement it extended.

### Event-driven

- When `doctrina change apply <id>` runs, the system shall process every
  spec delta under the change folder: ADDED writes the new spec, REMOVED
  deletes the target spec, and MODIFIED carrying a fenced `ops` block
  (`set-header` / `bump-version` / `set-criterion` / `replace-criterion`
  / `append-criterion`) is applied mechanically to the target spec —
  all ops or none, refusing to write and exiting 1 when any op errors —
  while a MODIFIED delta with no `ops` block prints a manual-merge
  pointer without writing (ADR 0007). On any spec write the system shall
  regenerate `.doctrina/index.json` from the tree so the index never
  drifts from the applied spec.
- When `doctrina change apply <id>` processes an ADDED delta whose target
  spec is still the untouched `spec new` scaffold, the system shall replace
  the scaffold with the delta body; a target with real content shall refuse
  with a MODIFIED/REMOVE hint (ADR 0014).
- When `doctrina change check <id...>` runs, the system shall report, read-only: analyze's structural findings, every MODIFIED delta's ops block executed in memory against its target spec, the archive-gate blockers, and an advisory list of accepted ADRs whose text cites the touched capabilities; with `--verbose` it shall additionally print, per delta, what applying it would do to its target — the same preview the deprecated `change diff` prints.
- When an ops block replaces an EARS requirement that wraps over continuation lines, the system shall replace the whole item, so no line of the previous requirement survives beside the new one.
- When `change delta <id> <capability>` is given requirements, criteria, a bump or op lines, the system shall write them into the change's MODIFIED delta for that capability — creating it from the template when absent — parsed by the grammar `apply` reads, one op for every `--requirement`, `--criterion` and `--op` given, in the order given, with a later bump replacing an earlier one, and shall write nothing unless the whole block applies to the spec.
- When `doctrina change apply` runs on a change already stamped `applied`, the system shall apply the deltas and the ops its record in `proposal.md` does not name, each once, and shall refuse with exit 1 when an op the record names changed or is gone; a change with no record shall be left as it is.
- When change delta, change check or apply meets a MODIFIED delta, the system shall warn about each requirement it writes in a shape the EARS check flags and about each spec line that still cites a value the delta replaced, — naming the requirement by the section and number a `replace-requirement` op takes — and about each [verified] criterion it writes that cites no path in backticks or cites a file not on disk.
- When change delta is given --replace-requirement or --replace-criterion, the system shall write the matching replace op, rewriting that item in place and keeping its number.
- When a delta writes a call (a code span shaped `name(…)`) that a line of the spec — prose, or a requirement or criterion the delta does not touch — cites by the same name with other arguments, `change delta`, `change check` and `apply` shall name that line and the call the delta writes, as advice that never refuses.
- When `change delta` writes a replace-requirement or replace-criterion op, the system shall print the line it takes out, and shall warn — in `change delta`, `change check` and `apply` — when the new text shares almost no words with it.
- When `change delta` writes ops that change a spec's requirements, criteria or sections and no `bump-version`, the system shall note, as advice, that the version is not bumped and name `--bump minor` and `--bump patch`; and its note on a requirement that reads as a property shall say it is advice the close does not ask for.
- When `change delta` appends a requirement or a criterion, the system shall print the number it will have once the delta lands — `<cap>-R<n>` with its section and number, `<cap>-C<n>` — as `show` and a task card read them.
- When `change check` or `close` reads a change not yet applied, the system shall refuse before the apply, naming the fix, a proposal whose `Affects specs:` names a capability the change has no delta for or omits one a delta changes, and shall list each open question of the proposal without refusing it, the close repeating them in its sentence for the human.
- When `change delta` writes a new capability's ADDED delta whose Realizes header or Purpose section is still the spec template's, the system shall name each with the `--op` that replaces it, and `change check` and the close shall refuse the change until it is replaced.

### Unwanted-behavior (must-not)

- The system shall not auto-merge arbitrary MODIFIED spec prose; only a
  delta's declared, bounded `ops` block (headers and acceptance-criteria
  markers) is applied mechanically (ADR 0007), and any other MODIFIED
  body is left for the user to merge.
- The system shall not execute an ops block that sits inside an HTML comment of a delta (the scaffolded template carries an example block in its instructional comment).

## Acceptance criteria

1. [verified] Replacing a wrapped requirement removes its continuation lines, leaves the bullets around it intact, and still numbers by bullet rather than by line — verified by `packages/doctrina-cli/test/spec-ops.test.js`.
2. [verified] `change delta` turns --requirement, --criterion, --bump and a raw op line into one block that `change check` applies cleanly, replaces a second bump, writes nothing for a block that would not apply (exit 1), refuses a malformed op, an unknown change or a capability with no spec (exit 2) and an ADDED delta (exit 3), and never writes into an example block inside a comment — verified by `packages/doctrina-cli/test/o-change-delta-escreve-as-ops.test.js`.
3. [verified] `remove-requirement` and `remove-criterion` delete the whole item and renumber the criteria after it, `replace-criterion` replaces a wrapped criterion without leaving its old tail, and a removal naming nothing refuses — verified by `packages/doctrina-cli/test/uma-spec-tambem-encolhe.test.js`.
4. [verified] `change delta` given two --requirement, two --criterion and two --op writes them as six ops in the order given, then the bump — verified by `packages/doctrina-cli/test/o-change-delta-escreve-as-ops.test.js`.
5. [verified] `change check --verbose` previews an ops delta as the spec before against the spec after apply — the new requirement and the bumped version as changes, unchanged lines as context — verified by `packages/doctrina-cli/test/o-change-delta-escreve-as-ops.test.js`.
6. [verified] `change check` prints the clarify warnings for the spec a delta writes — verified by `packages/doctrina-cli/test/o-change-delta-escreve-as-ops.test.js`.
7. [verified] After an apply, an op added to the same delta and a delta added for another capability are applied by the next close exactly once, with one version bump; an applied op that was edited stops the apply with nothing written; an applied change with no record answers "already applied" — verified by `packages/doctrina-cli/test/o-delta-que-chega-depois-do-apply.test.js`.
8. [verified] A replaced value still cited in Purpose, Maturity or an untouched criterion is reported and a rewritten one is not; an unwanted requirement with no negation is reported before the close; change delta and change check print both and rewrite nothing — verified by `packages/doctrina-cli/test/o-delta-diz-o-que-deixa-para-tras.test.js`.
9. [verified] --replace-requirement and --replace-criterion rewrite in place and the next criterion keeps its number, nothing stale is left, and change --help names both flags and the replace-criterion verb — verified by `packages/doctrina-cli/test/change-delta-substitui-no-lugar.test.js`.
10. [verified] change delta removes the RANKED GUESS comment; a close that stops at verify after the apply says the apply was undone, and over a change applied by hand says the delta is applied and close resumes; the stale advice says to edit the spec line — verified by `packages/doctrina-cli/test/fluxo-do-delta-diz-o-proximo-passo.test.js`.
11. [verified] An appended requirement citing `total(itens, percentual = 0)` makes change delta name the untouched line still citing `total(itens)` — verified by `packages/doctrina-cli/test/delta-avisa-assinatura-desatualizada.test.js`
12. [verified] The guessed delta's comment names change delta as its remover, and the advice ends with its advisory line — verified by `packages/doctrina-cli/test/rodada-5-do-dogfood.test.js`
13. [verified] A replace that swaps unrelated requirements is flagged and a rewrite is not, and append-header, cite-criterion and a created set-header apply — verified by `packages/doctrina-cli/test/ops-que-dizem-o-que-trocam.test.js`
14. [verified] append-header joins Source with a comma so its globs parse, skips an item already listed, replaces a Depends on of n/a, and joins a prose header with a semicolon — verified by `packages/doctrina-cli/test/ops-que-dizem-o-que-trocam.test.js`
15. [verified] append-section adds a bullet under a bullet and a paragraph under prose and drops the template placeholder; replace-section keeps the comment and reports the old body; both refuse a numbered section and an unknown heading, naming the spec's sections; `change delta --replace-section` prints the prose it takes out and the apply writes it — verified by `packages/doctrina-cli/test/ops-de-secao.test.js`
16. [verified] extend-requirement adds before the closing period and a closing parenthetical, joins with the text's own punctuation, takes the continuation lines and names a missing number; `change delta --extend-requirement` echoes the line it extends and the apply writes it — verified by `packages/doctrina-cli/test/estender-um-requisito.test.js`
17. [verified] A removal, and the renumbering of the criteria after it, reports no stale value: a split of this repository's own `authoring` spec printed 48 findings for criterion numbers before — verified by `packages/doctrina-cli/test/o-delta-diz-o-que-deixa-para-tras.test.js`
18. [verified] A delta replacing a requirement with no bump draws the version note, one with `--bump` does not, and the property note says it is advice — verified by `packages/doctrina-cli/test/mensagens-da-rodada-6.test.js`
19. [verified] append-header joins a clause to Implementation's note after " — ", refuses a new state naming set-header; the EARS advice names `unwanted 1` and the replace op; a [verified] criterion citing no backticked path, or a file not on disk, is named when the delta is written — verified by `packages/doctrina-cli/test/o-delta-diz-o-que-o-close-dira.test.js`
20. [verified] change delta prints `new <cap>-R<n> · <section> <n>` and `new <cap>-C<n>` for each line it appends, and append-requirement into an empty section keeps a blank line before the next heading — verified by `packages/doctrina-cli/test/o-delta-diz-o-que-o-close-dira.test.js`
21. [verified] Affects specs naming a capability with no delta stops change check and the close before the apply with the fix named and nothing applied; an open question passes, is listed by change check and repeated in the close's sentence for the human — verified by `packages/doctrina-cli/test/o-preflight-ve-o-que-o-adversario-via.test.js`
22. [verified] a new capability's template Realizes and Purpose are named on write and refused by change check until replaced — verified by `packages/doctrina-cli/test/a-capability-nova-nao-fica-com-o-modelo.test.js`

## Out of scope for this spec

- The commands that create and move a change through its lifecycle (`work`,
  `change new`, `change tick`, `change archive`, `change abandon`) — covered
  by the `authoring` capability spec.
- The closing sequence that runs the apply and the gates after it —
  covered by the `gates` capability spec.
- Semantic judgement of whether a delta says the right thing stays the
  agent's job (ADR 0005).
