# Spec — Artifact Authoring Commands

**Capability:** authoring
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Depends on:** cli
**Source:** `packages/doctrina-cli/src/commands/{intake,work,spec,change,decision,contract,skill,intent}.js`, `packages/doctrina-cli/src/lib/{change-numbers,work-model,intake-model,code-inventory,lexicon,adr-guard,criteria,names}.js`
**Last updated:** 2026-09-11
**Version:** 0.73.0

## Purpose

Define the semantics of the commands that AUTHOR and ADVANCE the artifacts
inside a Doctrina project: `intake` and `work` (turning intent into a
change), `spec`, `change`, `decision`, `contract`, `skill` and `intent`
(creating and moving each artifact through its lifecycle). Which lane and
track a request takes is read before any of them runs: the `triage` spec.

What these commands share is a target — the artifacts under `.doctrina/`,
whose on-disk grammar ADR 0021 owns — and a discipline: they scaffold from
the canonical templates and stop where judgement begins, leaving every
semantic decision to the agent (ADR 0005).

Split out of the `cli` spec the third time that spec crossed its 400-line
cap, when its own context pack reached the budget ceiling and began omitting
accepted decisions (ADR 0022). The seam is the one the `cli` spec's Purpose
already named: the surface itself — the executable, its flags, its exit
codes and the conventions every command shares — against the commands that
write the tree. The `cli` spec keeps the surface; `scaffolding` keeps the
commands that materialise and maintain the project; `gates` and `insight`
keep the checks and the read path.

The delta's ops grammar and the commands that write, preview and apply it (`change delta`, `change check`, `change apply`) moved to the `spec-deltas` spec when this one crossed its 400-line cap again (change 0325).

## Requirements (EARS)

### Ubiquitous



- The system shall rank an accepted decision that names a capability in its `Scope:` header above one that reaches that capability only through a declared dependency, and both above an unscoped decision, when assembling that capability's context pack.
- The system shall apply one rule for telling a path from prose, and the commands that ingest a project description shall answer the same input shape the same way.
- The system shall build every index entry for an artifact through one constructor per record shape, so a command that registers an artifact and the command that rebuilds the index can never disagree about its fields.
- The system shall declare, in one place, the domain of the `Status` header (`draft`, `active`, `deprecated`), of the `Implementation` header (`planned`, `partial`, `implemented`, `verified`) and of the acceptance-criterion mark (`verified`, `unverified`, `orchestration`), and every operation that writes one of them — `spec set`, `set-header`, `set-criterion`, `append-criterion` — shall read that declaration.
- The system shall number the boxes of a change — tasks.md, then the proposal's Verification — in reading order over every box, ticked or not, so that an ordinal names the same box on every invocation of `change tick`.
- The system shall treat a task line opened by any Markdown bullet marker (`-`, `*`, `+`) as a box, for `change tick` and for the archive gate alike.
- The system shall validate the name of a new spec, contract or skill against one shared grammar, defined once in `packages/doctrina-cli/src/lib/names.js` — lowercase letters, digits and hyphens, starting with a letter, no trailing or doubled hyphen, at most 64 characters, never a Windows reserved device name (con, prn, aux, nul, com1-com9, lpt1-lpt9) — and shall name the rule that failed.
- The system shall keep a version or a number from the prompt in a derived change slug — "cortar a 0.17.0" slugs to `cortar-0-17-0`, "migrar para Node 24" to `migrar-node-24` — reading the slug's own tokens rather than the retrieval tokenizer's letter-first words, while still dropping stopwords and one-letter words.
- The system shall scaffold a change's `tasks.md` with implementation tasks only, and shall count its boxes through one counter that leaves out a legacy `## Closing steps` list, so no surface asks an agent to tick "apply", "archive" or "update the index" before the command that performs them has run.
- The system shall keep the line ending a change file already uses when `change tick` ticks its boxes or `work` writes its Why, its pinned capability or its `Delivery:` line, so a CRLF checkout does not see every line of the file change.
- The system shall print, in the bootstrap and absorb playbooks, the rules that keep a spec to what its source states — no requirement without the intake sentence or the code that does it, numbers and messages verbatim, a contradiction or a missing value as a question — and a step that checks the facts before the gates: the bootstrap rereads the intake sentence by sentence, the absorb hands each spec to a reader that did not write it.
- The system shall number a new change past every id the ledger records, abandoned ones included, and past every number another `doctrina work` running at the same moment takes.
- The system shall number a new change past every change another branch added in the last 180 days, as far as the git history of the clone records one.
- The system shall scaffold a spec whose example acceptance criterion cites no proof, with the advice to cite a test only once it exists, the Portuguese EARS forms and the Source header.
- The system shall leave the files its adapters write out of the code inventory and out of the review's files with no capability, and shall name the top-level folders holding code when the inventory finds no conventional area.
- The system shall say, where it asks for a step an agent working alone cannot meet or prints a record nothing gates on, what that step or record asks of the agent.
- The system shall show, in the work playbook's tasks step, the `change fill` card a tick runs — `--task "<task> | Files: <paths> | Verify: <command>"` — and say that a task with no `Verify:` is ticked on the agent's word.
- The system shall leave out of a change id derived from the prompt a word whose every part another word already taken spells.
- The system shall keep the line ending of a proposal or tasks file that `change fill` writes.
- The system shall record a change opened in a lane other than the classifier's as that lane first, followed by what the classifier read, so a reader of the header's first word counts the change in the lane it was opened in.

### Event-driven

- When `doctrina intake <file>` (or `doctrina intake --text "<text>"`)
  runs, the system shall store the description verbatim at
  `.doctrina/intake.md` with `Status: pending` and print the
  agent-executed bootstrap playbook (see ADR 0005): fill `product.md`,
  derive capabilities, `spec new` plus EARS per capability, run the
  quality gates, and flip the intake to `converted`. The CLI performs
  no natural-language interpretation of the description.

- When `doctrina intake` runs with no source and a pending
  `.doctrina/intake.md` exists, the system shall reprint the bootstrap
  playbook; when the intake is already `converted`, it shall say so and
  point at `doctrina work`; when no intake exists, it shall exit with a
  clear error.

- When `doctrina work "<prompt>"` runs, the system shall derive a sequential change id of the form `NNNN-<slug>` (the next number across open and archived changes; the slug an ASCII-folded kebab-case of the prompt), scaffold the change folder via the same path as `change new`, record the prompt verbatim under the proposal's `## Why`, rank existing specs by deterministic term overlap as a capability hint, and print the agent-executed work playbook (context, spec delta, tasks, implement, then `doctrina change check <id>` to preview the close and `doctrina close <id>` to finish). With `--capability <cap>` the system shall pin that capability instead of ranking, and with `--id <id>` it shall use the given id instead of deriving one. The CLI's language processing is limited to slugging and case-insensitive term counting; all semantic work is the executing agent's.

- When `doctrina work --resume <id>` runs, the system shall reprint the
  work playbook for that open change and create nothing; and when the
  prompt is a bare resume word (`continue`, `prossiga`, `next`, ...) while
  an open change exists, the system shall suggest resuming it rather than
  opening a change named after that word, unless `--force` is supplied.
  The resume-word set is a fixed deterministic stoplist, not language
  understanding.

- When `doctrina work --from-diff` runs inside a git repository, the
  system shall read the working-tree changes (tracked and untracked),
  require no prompt, record the changed files under the proposal's
  `## Why`, rank capabilities by those files, and print a code-first
  backfill playbook (write the spec describing the existing code, each
  criterion `[unverified]` until proven). With no working-tree changes it
  exits 1 (ADR 0010).

- When `doctrina work --chore` (alias `--no-spec`) runs, the system shall open a spec-less chore change and print a playbook that omits the spec-delta steps (ADR 0010) and ends, like the work playbook, with `doctrina close <id>` — never a hand-run apply, archive and validate, which skip the close's review, documentation, coverage, trace and ADR gates.

- When `doctrina spec new <capability>` runs, the system shall create
  `.doctrina/specs/<capability>/spec.md` from `templates/spec.md.template`
  and add the entry to `.doctrina/index.json`.

- When `doctrina spec set <capability>` runs with at least one of `--implementation`, `--status`, `--bump major|minor|patch`, or `--criterion "<n>:<mark>"`, the system shall apply those bounded ops to the spec headers (and criterion marks) — every `--criterion` given, in order, before `--implementation auto` derives the header from the criteria as the call leaves them — stamp `Last updated`, and regenerate `.doctrina/index.json` from the tree so the spec and index never drift, all ops or none, leaving the spec untouched on any error (ADR 0007/0009); with no edit flag it exits 2. When a criterion moves without `--implementation`, the system shall name an Implementation header coverage no longer supports and `--implementation auto`.

- When `doctrina change new <id> "<title>"` runs, the system shall create
  `.doctrina/changes/<id>/` populated with `proposal.md`, `tasks.md`,
  and `design.md` from the change templates. With `--chore` (alias
  `--no-spec`) it shall mark the proposal spec-less (`Affects specs:
  (none — chore)`) for infra/docs/build changes that still earn a
  proposal + ledger (ADR 0010).


- When `doctrina change abandon <id>` runs, the system shall delete the
  open change folder and its `.doctrina/index.json` entry, append a
  one-line abandonment record to `.doctrina/changes/archive/LEDGER.md`
  (with the optional `--reason "<text>"`), and rebuild the index from the
  tree. It is the inverse of `change new`.

- When `doctrina change archive <id>` runs, the system shall move the
  change folder to `.doctrina/changes/archive/YYYY-MM-DD-<id>/` and
  update `.doctrina/index.json`.

- When `doctrina decision new "<title>"` runs, the system shall create
  the next sequentially numbered ADR from the decision template.

- When `doctrina decision supersede <number>...` runs, the system shall create one new ADR that supersedes every target number given before the title, checking each target before writing anything, and update only the `Status:` and `Superseded by:` headers of each target ADR.

- When `doctrina decision land <number> [path ...]` runs against an
  accepted ADR, the system shall stamp the `Landed:` header with the date
  and cited proof, leave the decision body untouched, and refuse otherwise.

- When `doctrina spec new <capability>` runs, the system shall scaffold a
  `**Realizes:**` header in the new spec from the capability template, so the
  intent link is opt-out (record `n/a — <why>`) rather than opt-in.

- When `doctrina spec new <capability> --bug` runs, the system
  shall scaffold the capability spec from
  `templates/spec-bug.md.template` instead of
  `templates/spec.md.template`.

- When `doctrina skill new <name>` runs, the system shall
  scaffold `.doctrina/skills/<name>.md` from the skill template
  and index the new artifact under `artifacts.skills` in
  `.doctrina/index.json`.

- When `doctrina skill list` runs, the system shall print one
  line per skill containing the slug and the description from
  frontmatter. The command is strictly read-only.

- When the deprecated `doctrina skill sync` runs, the system shall leave the index `doctrina index rebuild` leaves — every skill on disk registered, each frontmatter `description:` mirrored, a written description never replaced by a scaffold placeholder, skills without a `description:` field reported and skipped — and shall name the rebuild on stderr.

- When `doctrina change diff <id>` is invoked after its removal in 0.17.0, the system shall run nothing and refuse with the usage class, naming `doctrina change check <id> --verbose`, which prints the same per-delta preview — ADDED with its line count, REMOVED with its target, MODIFIED as a line diff against the current spec.

- When `doctrina change archive <id>` runs, the system shall
  append a one-line summary (date, id, title, affected specs) to
  `.doctrina/changes/archive/LEDGER.md`, creating the ledger on
  first use. The CLI only appends; it never rewrites existing
  ledger lines.

- When `doctrina spec list` runs, the system shall print one line
  per capability spec containing id, version, status, line count,
  and last-updated date, read from the spec headers. The command
  is strictly read-only.

- When `doctrina decision accept <number>` runs against an ADR
  whose status is `proposed`, the system shall rewrite only the
  `Status:` header to `accepted` and update the index entry. Any
  other current status shall produce a clear error and no writes.

- When `doctrina decision list` runs, the system shall print one
  line per ADR containing number, status, date, and title, read
  from the ADR headers. The command is strictly read-only.

- When `doctrina contract new <name>` runs, the system shall scaffold
  `.doctrina/contracts/<name>.md` and index it under
  `artifacts.contracts`; `doctrina contract check` shall error on a port
  collision or a missing referenced `specs/<capability>`, and warn when a
  declared environment variable is absent from `.env.example`.

- When `doctrina change archive <id>` runs, the system shall refuse (exit 1) while any checkbox in `tasks.md` or the proposal's `## Verification` section is unchecked — a legacy `## Closing steps` list excepted, since apply, archive and index are what the close does — unless `--force` is supplied, which archives and records the gap.

- When `doctrina skill suggest` runs, the system shall list fix-shaped
  lessons whose skill is not yet captured, drawn from two deterministic
  sources — archived changes and the git commit history — deduplicated by
  slug; with `--write` it shall scaffold a stub per candidate (pre-seeded
  from its source) and index it, and with `--since <ref>` it shall scan
  commits in `<ref>..HEAD` instead of the most recent window (ADR 0013).

- When `doctrina intent add "<text>"` runs, the system shall append a new
  intent anchor bullet (`- [SC5] <text>`) to product.md's Success criteria,
  allocating the next number for the dominant prefix (or honouring an
  explicit `"SC15: <text>"` form, refusing a duplicate id), and shall print
  the `**Realizes:**` follow-up; `doctrina intent list` shall print every
  anchor in document order. Read-only apart from the appended bullet
  (0.12.0 field-review follow-ups; ADR 0014).


- When `doctrina change archive <id>` archives a proposal still marked
  `proposed` (the manual-merge path), the system shall stamp it
  `applied` with an `Applied:` date before the move, so the archived file
  never contradicts the ledger (ADR 0014).

- When `doctrina work` derives a change id from a prompt longer than the
  slug cap, the system shall truncate the slug at a word boundary; with
  `--title "<short>"` the title shall drive the slug and the proposal H1
  while the full prompt still lands under `## Why` (ADR 0014).

- When `doctrina change new` runs, the system shall scaffold `design.md`
  only under `--design` (ADR 0014).

- When `doctrina spec set <cap> --version X.Y.Z` runs, the system shall set
  the spec's `Version:` header explicitly, and every `spec set` output
  shall echo the SPEC's resulting version, not the CLI's (ADR 0014).


- When `doctrina change tick <id>` runs, the system shall list the unchecked boxes of `tasks.md` and the proposal's `## Verification` section in one ordinal space, and shall check the boxes named by ordinal arguments or every box under `--all`.

- When `doctrina work` opens a change and can name the affected capability — pinned with `--capability <cap>`, or ranked first by term overlap with a margin over the runner-up that the ranking's length tie-breaker alone cannot produce — the system shall scaffold `specs/<cap>/delta.md` inside the change with the `**Operation:**` header prefilled (MODIFIED when the target spec exists, ADDED when it does not), and under `--quiet` shall print a one-line confirmation instead of the playbook.

- When `doctrina change tick` targets a box whose text is empty, the system shall refuse without ticking anything and shall name the fix; the tick listing shall mark such boxes as scaffold placeholders.

- When `doctrina change abandon` runs without `--force`, the system shall list the files it would delete, state that the deletion cannot be undone, and require confirmation; off a terminal it shall refuse rather than proceed.

- When `doctrina decision scope` runs, the system shall report the capabilities each ADR governs and propose one for each unscoped ADR from the archived change that cites it, applying them only under --write.




- When `doctrina skill suggest --from-error <text|file>` runs, the system shall draft one skill from that failure with a trigger built from the error's paths, identifiers and distinctive terms, and shall treat the flag given without a value as a usage error.


- When `doctrina work` scaffolds a delta from the ranking rather than from `--capability`, the system shall mark the file as a guess — naming the score it won on, the capability it beat, and the command that removes it — and shall say so in the playbook's spec-delta step, including on `--resume`, where the mark is read back from the file.
- When a capability spec cites a decision whose `Scope:` header does not name that capability, the system shall report it, naming the header to extend.
- When a decision record is accepted, the system shall re-derive its whole index entry from the file, so the summary and scope the author wrote before accepting are the ones recorded.
- When a change is opened without an explicit title, the system shall derive the identifier from the prompt's content words rather than from the whole prompt, and shall keep the whole prompt as the proposal's title.
- When a description is given where a file path is expected, the system shall accept it as the description when it cannot be a path, and shall otherwise report the missing file naming the form that passes text directly.
- When `doctrina work` opens a change, the system shall register its index entry only after the proposal is fully written — lane and affected specs stamped — so the tree it leaves passes `doctrina validate` without a rebuild.
- When `doctrina change new <id>` runs with an id that is not lowercase letters, digits and hyphens opening on a letter or a digit, the system shall report a usage error and create nothing.
- When `change tick` names a box that is already ticked, the system shall leave it as is and say so; when it names something that is not a box number, the system shall refuse with the usage class and name the argument.
- When a lifecycle transition is forced past its gates, the system shall record the waived blockers in the change ledger only after that transition has actually taken effect.
- When `doctrina intake --converted` runs, the system shall write the stored intake's Status header itself, so the bootstrap is closed through the CLI rather than by hand-authoring a metadata header, and shall answer the precondition class when there is no intake to mark.
- When `doctrina decision supersede` creates a successor ADR, the system shall carry the superseded ADRs' Scope into it — their union, or none when any of them is global — and say so, because an unscoped ADR is global and the refinement of a decision that governed one capability would otherwise load into every context pack.
- When `doctrina intent add` is given a text that an existing anchor already states — compared with case, accents, spacing and trailing punctuation folded away, pinned id or not — the system shall refuse without writing, naming the anchor that states it, because the twin would stay dropped once a spec realizes the first and `trace --strict` would fail on a gap no spec can close.
- When `doctrina spec set` refuses an operation, the system shall answer the usage class if any error lies in the invocation — a value outside the header's or the mark's domain, a malformed flag, a criterion the spec does not declare — and the gate class only when every error lies in the spec itself, because retrying an invocation error unchanged never succeeds.
- When `doctrina work` runs with `--design`, the system shall also scaffold the change's `design.md`, identical to the one `doctrina change new --design` writes, and without the flag shall scaffold none, so a change that needs a design document never has to leave the recommended door for the manual one.
- When `work --consolidate <capability>` is run, the system shall open a change pinned to that capability with a MODIFIED delta scaffolded and print the spec's measured shape — lines, requirements per EARS subsection, criteria — with a consolidation playbook, leaving what is redundant for the agent to decide (ADR 0005).
- When a change's delta targets a capability — scaffolded by `work`, pinned or ranked, or written by `change delta` — the system shall name that capability in the proposal's `Affects specs:` header once, leaving a chore's declared none untouched.
- When `work` opens a change, the system shall end with the sentence for the human naming the change id, its title and its folder.
- When `doctrina intake --from-code` runs, the system shall store the code inventory of the current directory as `.doctrina/intake.md` with `Status: pending` — read from the whole repository, not its root: every unit (a directory with its own manifest) with its build, name, package manager, frameworks and test count; the workspace tooling; languages by file extension; candidate areas inside each unit, a JVM tree's feature packages included; entry points; interfaces (OpenAPI, protobuf, GraphQL, AsyncAPI, route folders); migrations and schemas; CI and runtime manifests at any depth; env example NAMES, never values, and the real env files named as present and not read; the documentation, decisions and agent instructions that already exist; and the facts it had no access to — each fact with the file it came from — and print the absorb playbook.
- When `doctrina work --resume <change> --delivery <id>` runs on a change that carries no delivery, the system shall write `- **Delivery:** <id>` into its proposal; on a change that already belongs to another delivery it shall refuse with the precondition class.
- When `doctrina intake` runs with no source and the stored pending intake is a code inventory, the system shall print the absorb playbook, never the bootstrap one.
- When `work --delivery` ranks the capabilities a change may touch, the system shall rank them by the prompt and the delivery's `## Story` together.
- When `change abandon` deletes a change whose proposal names a delivery, the system shall record `(delivery <id>)` on its ledger line.
- When `doctrina change renumber <id>` runs on an open change, the system shall move its folder to the next free number, rewrite the id in the Markdown files of that change and derive the index again; an id that is not an open change shall exit 2.
- When `doctrina validate` runs and an open change shares its number with another change, the system shall warn, naming `doctrina change renumber <id>` for one of the two — the same one from either side.
- When work finds no term match and the project has exactly one spec, the system shall scaffold that spec's delta as a marked guess, and the duplicate check shall not count a one-term title as covered.
- When `intake --from-code` finds no conventional root, the system shall name the top-level folders holding code in its summary line instead of counting zero candidate areas.
- When `change tick` ticks a box of the proposal's Verification section, the system shall say that each is a claim that something was proven and that the close runs the checks again.
- When `doctrina work` prints its playbook, the system shall open it with a short summary of the steps — read the context, write the delta with `change delta`, replace the placeholder tasks and the What, implement, close — say that the close applies the delta, and offer `change delta` before the hand-written delta format.
- When `change tick --all` runs, the system shall leave unticked the Verification boxes a close gate proves, and name them as left for `doctrina close`; ticked by number they shall tick, and while no verify gate is declared it shall leave "Automated checks pass" unticked too, naming `doctrina verify --init`, since no check has run.
- When `doctrina change fill <id>` runs with --what, --scope or --task, the system shall write them into the proposal's What and Scope boundaries and the tasks list, replacing an unwritten placeholder or empty box first, a task's card lines given after a bar (`<task> | Files: … | Verify: …`) written indented under its box, and a bar not followed by `Name:` kept in the text.
- When `doctrina work` opens a change with `--delivery`, the system shall print the short playbook — the change, its delta, the steps one line each naming `change delta`, `change fill`, `change card` and `close`, and `work --resume <id>` for the whole playbook — since the delivery playbook already gave the orchestration.
- When `doctrina spec new <capability>` is given --purpose, --requirement "<section>: <text>", --criterion, --realizes, --source, --status or --implementation, the system shall write them into the new spec through the delta ops before the file exists — the first criterion replacing the template's placeholder, a requirement section left empty keeping no bullet, the index recording what was written — and shall name each requirement the EARS check flags, in the spec's language; it shall refuse with nothing written when one cannot be written, or when the bug shape is asked.
- When `doctrina spec set <capability> --source "<paths>"` runs, the system shall write the Source header, each path or glob in backticks, creating it when the spec has none.
- When `doctrina decision new "<title>" --light` runs, the system shall write the next ADR from the `decision-light.md.template` template — Context, Decision and Consequences, with the same headers as any ADR.
- When a task card declares `After: <n>, …`, the system shall hold the task until those tasks are ticked: `change card` shall hand out the first released open task and refuse a numbered one that waits, naming what it waits for; `change tick` shall not tick it before them (a task ticked earlier in the same run counts); and `next` shall name the released tasks and the waiting ones.
- When doctrina change delta targets a capability with no spec, it shall build an ADDED delta from the spec template with the ops applied, which the close writes as the new spec.
- When doctrina spec new runs while a change is open, it shall say that a capability the change adds is written inside the change with change delta.
- When doctrina change fill is given --affects, it shall set the proposal's Affects specs header to the capabilities named.
- When the proposal's Affects specs disagrees with the change's deltas, the refusal shall name change fill --affects with the capabilities the deltas change.
- When the work playbook prints the context command for a request, it shall quote the request for the shell instead of removing characters from it.
- When doctrina work derives a change id from a request that names a file path, it shall count the path as the file's name, without its directory and extension words.
- When `doctrina work` ranks capabilities and the request names none of them, the system shall name `doctrina change delta <id> <new-name>` as the way to write a new capability inside the change, and step 1 of the playbook shall read the context cut by the task alone, naming only a capability that was pinned, scaffolded or named in the request.
- When `doctrina work` opens a change that touches a `Risk: high` capability, the system shall say the approval it waits for before the playbook's steps, once, naming the steps that make the plan and the step it stops before.
- When the request or the title given to `doctrina work` carries a credential the secret scan reports, the system shall record it in the change, the index and the playbook as `<redacted: <id>>`, leave it out of the change id, and say that the request carried one, to keep the value out of every file and rotate it.
- When `doctrina work` is given `--what`, `--scope` or `--task`, the system shall write the proposal's What and Scope boundaries and the tasks as `change fill` does, in the same run that opens the change; without them, `--quiet` shall say the plan is still the scaffold's and name the command that writes it.

### Unwanted-behavior (must-not)

- The system shall not mutate the body of an accepted ADR; only the
  `Status:` and `Superseded by:` headers may be rewritten, and only by
  the `decision accept` and `decision supersede` commands.



- The system shall not treat a token substitution as authorship when deciding whether a scaffolded file is pristine; comparison is by template shape, excluding the volatile date line and the CLI-owned surface block.


- The system shall not scaffold a delta from a ranked capability whose lead over the runner-up is within the ranking's length tie-breaker, nor from the `--from-diff` or `--chore` paths.
- The system shall not accept a decision record whose Context, Decision or Consequences section is still the shipped template, and shall name the sections that remain unwritten.
- If a change is opened without a capability the CLI can name, the system shall not create the change's `specs/` directory, because a directory nothing was written into asserts that spec deltas live there.
- The system shall not resolve an artifact path that escapes the project working directory, whatever the shape of the identifier that produced it.
- The system shall not write a `Status`, `Implementation` or criterion mark whose state word is outside its domain; the operation fails and the spec is left untouched, while a note after a legal state word remains accepted.
- The system shall not open a change for a Portuguese prompt that its English twin would be held as RUNTIME; `work` holds both with the precondition class.
- The system shall not supersede an ADR whose Status is not `accepted`; `decision supersede` refuses a proposed or already-superseded target naming its current state and the remedy for a proposal that fell (set its Status to rejected, or delete it).
- The system shall not create an ADR whose title is only digits; `decision supersede` reads every leading number as a target, refuses a target that does not exist with nothing written, and names the grammar `supersede <number>[ <number>...] "<title>"`.
- The system shall not overwrite an intake whose Status is `converted`, even under `--force`; `intake` refuses with the precondition class and points at `intent add` for new intent and `work` for a change of behaviour, while an intake still `pending` may be replaced.
- The system shall not record a forced transition that wrote nothing, so the ledger never claims an event that did not occur.
- The system shall not mark the stored intake converted while `doctrina validate` reports an error; it shall list the errors, name `doctrina validate --fix` for index drift, exit with the gate class and write nothing, and shall convert anyway only under `--force`, because converting makes the specs the source of truth and an error says they are not yet well-formed.
- The system shall not resolve a change reference given to `change apply|archive|check|tick|abandon`, `close`, `analyze` or `work --resume` that is not a single folder name under `.doctrina/changes/` — one containing a path separator, `.`, `..`, or the archive's own folder name — and shall refuse it with the usage class before touching the filesystem, while still resolving an existing change whose id predates the `NNNN-slug` grammar.
- The system shall not scaffold a change whose request mostly repeats an open change or one archived in the last 14 days — measured as term overlap from either side, each side counting only its own terms — without `--force`: it shall hold the request with the precondition class, naming the change and either the resume command or the archive path.
- If `doctrina intake --from-code` meets a converted intake, then the system shall not replace it — it refuses with the precondition class — and over a pending one it shall not replace it unless `--force` is given.
- If a declared script is long-running, interactive or npm's `no test specified` placeholder, or a unit has test files and declares no runner for them, then the code inventory shall not offer it to `verify --init`, and shall list it with the reason instead.
- The system shall not seed into `verify --init` a package script that keeps running — `--watchAll`, `-w`, `nodemon`, and `ng test`, `react-scripts test` or `karma start` without `--watch=false`, `--no-watch`, `--single-run` or `CI=true` — and shall seed one those flags make return.
- The system shall not write, in a code inventory, that documentation exists beyond a root README the repository does not have.
- If `intake --converted` runs while `.doctrina/product.md` still leaves Vision, Problem and Target users unwritten — under their English headings or their Portuguese ones (Visão, Problema, Usuários-alvo) — then the system shall not convert the intake, unless `--force` is given, and shall name the headings it reads.
- If `spec set --criterion <n>:verified` names a criterion that cites no path in backticks — a bare "verified by <path>" included — then the system shall not set the mark; `<n>:verified:<path,...>` shall set it, quoting a path the criterion already names where it stands and appending "— verified by" with the others.
- If an open or archived change shares only a two-term title, or only a capability's name — counted as one term whether written whole, hyphenated or by its parts — with a new request, then `doctrina work` shall not hold the request as a duplicate.
- If an open change's After lines name no task, make a task wait for itself, or form a cycle, then `doctrina validate` shall not pass, and shall report each as an error.
- If no ranked capability is named in the request and none shares at least half of the request's terms, then doctrina work shall not write a guessed delta and shall say that none is named.

## Acceptance criteria

The authoring commands are v0 spec-compliant when:

1. [verified] A hollow change cannot close: analyze fails on scaffold placeholders, `change tick` refuses empty boxes, validate warns on every run — verified by `packages/doctrina-cli/test/integration.test.js`.
2. [verified] `decision scope` proposes from the ledger, prefers it over text matching, and writes only under --write — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
3. [verified] `decision new` and `index rebuild` produce the same record, so a freshly created ADR is never index drift — verified by `packages/doctrina-cli/test/integration.test.js`.
4. [verified] `skill suggest --from-error` drafts a trigger that satisfies validate's trigger check, and refuses a valueless flag — verified by `packages/doctrina-cli/test/orchestration.test.js`.
5. [verified] `work` scaffolds the winning capability's delta with `**Operation:** MODIFIED` and a guess mark when the prompt ranking has a real margin, writes nothing when it does not, and never marks a pinned delta a guess — verified by `packages/doctrina-cli/test/scaffolded-delta.test.js`.
6. [verified] `change check --verbose` prints the per-delta preview the removed `change diff` printed — target, operation and the line diff itself — and the plain check stays the summary it was — verified by `packages/doctrina-cli/test/deprecation.test.js`.
7. [verified] Every decision this repository's specs cite names the citing capability, the `authoring` pack keeps all of them, a decision that names a capability outranks one it only inherits even when its number is older, and an unscoped decision is never reported as a violation — verified by `packages/doctrina-cli/test/adr-scope-follows-capability.test.js`.
8. [verified] An untouched decision record is refused with its unwritten sections named and its Status left alone, one with a one-line decision is accepted, and accepting leaves the index in sync — verified by `packages/doctrina-cli/test/the-mould-is-not-content.test.js`.
9. [verified] A change opened on the default path has an identifier under fifty characters while its H1 still carries the whole prompt and the parse returns it whole, `--title` decides both halves as before, and the derivation is deterministic — verified by `packages/doctrina-cli/test/change-title.test.js`.
10. [verified] The description passed directly is stored verbatim with a note naming the explicit form, a missing path is still an error that names that form, a real file is never read as prose, and `init` answers all three the same way — verified by `packages/doctrina-cli/test/intake-accepts-prose.test.js`.
11. [verified] `doctrina work` followed by `doctrina validate` exits 0 on a freshly initialised project, with the classified lane present in the index entry — verified by `packages/doctrina-cli/test/one-change-entry.test.js`.
12. [verified] The entry the writer stores equals the one the deriver builds, and re-deriving it replaces rather than duplicates — verified by `packages/doctrina-cli/test/one-change-entry.test.js`.
13. [verified] A change with no resolved capability holds only its proposal and tasks, while a pinned capability still gets its delta in its own directory — verified by `packages/doctrina-cli/test/no-empty-specs-dir.test.js`.
14. [verified] A traversing change id is refused and nothing appears beside the project — verified by `packages/doctrina-cli/test/change-id.test.js`.
15. [verified] An id carrying a space, an uppercase letter or a leading hyphen leaves no folder in the tree — verified by `packages/doctrina-cli/test/change-id.test.js`.
16. [verified] The id shape `work` derives is still accepted, and the change grammar stays distinct from the stricter capability one — verified by `packages/doctrina-cli/test/change-id.test.js`.
17. [verified] `spec set --status bogus`, `--implementation banana` and `--criterion 2:banana` are refused with the spec untouched, and a delta's `set-header`, `set-criterion` and `append-criterion` refuse the same values; a note after a legal word is accepted — verified by `packages/doctrina-cli/test/a-header-has-a-domain.test.js`.
18. [verified] Four sequential `change tick <id> 1..4` calls tick tasks 1-4 and never a closing step or a Verification claim; a `* [ ]` task is ticked and counted; `tick <id> abc` exits 2 naming the argument — verified by `packages/doctrina-cli/test/a-box-keeps-its-number.test.js`.
19. [verified] `supersede` of a proposed ADR is refused naming the state, `supersede` of an accepted ADR still creates the successor and rewrites the target, and a digits-only title is refused with the grammar in the hint — verified by `packages/doctrina-cli/test/only-an-accepted-adr-is-superseded.test.js`.
20. [verified] `spec new`, `contract new` and `skill new` refuse `nul`, `com1`, `trail-`, `a--b` and a 65-character name with exit 2 and nothing created, and every name in this repository passes — verified by `packages/doctrina-cli/test/a-name-is-portable.test.js`.
21. [verified] `intake --force` over a converted intake exits 3, leaves the file untouched and names `intent add` and `work`; over a pending intake it replaces the file — verified by `packages/doctrina-cli/test/a-converted-intake-does-not-go-back.test.js`.
22. [verified] A forced apply that fails claims nothing in the ledger, and the target spec and proposal prove nothing happened — verified by `packages/doctrina-cli/test/the-ledger-records-what-happened.test.js`.
23. [verified] A forced apply that succeeds is still recorded, naming the gate it waived, and a forced archive is recorded only once the folder has moved — verified by `packages/doctrina-cli/test/the-ledger-records-what-happened.test.js`.
24. [verified] Recording follows the outcome across every gated transition, not the override — verified by `packages/doctrina-cli/test/gate-parity.test.js`.
25. [verified] Every tracked source file in this repository is claimed by a capability's declared `Source:` header, and a file a spec merely mentions does not read as declared — verified by `packages/doctrina-cli/test/code-has-an-owner.test.js`.
26. [verified] The command closes the bootstrap and `next` stops asking for it, marking one that never started costs the precondition class, and the bootstrap playbook names the command instead of the file — verified by `packages/doctrina-cli/test/o-status-do-intake-tem-dono.test.js`.
27. [verified] A successor inherits its predecessor's scope and, once accepted, stays out of the packs its predecessor stayed out of, while an unscoped predecessor yields an unscoped successor — verified by `packages/doctrina-cli/test/uma-adr-substituta-herda-o-escopo.test.js`.
28. [verified] The same intent added twice, in any casing, accenting, spacing or with a pinned id, is refused naming the existing anchor and writes nothing, while a different intent is still added — verified by `packages/doctrina-cli/test/uma-intencao-nao-vira-duas-ancoras.test.js`.
29. [verified] An out-of-domain value, a malformed flag and a missing criterion answer the usage class and leave the spec untouched, a spec lacking the header the operation needs answers the gate class and passes once repaired, and both at once answer the usage class — verified by `packages/doctrina-cli/test/spec-set-diz-o-que-corrigir.test.js`.
30. [verified] The chore playbook and its opening line name `doctrina close` and neither `change apply` nor `change archive`, and a chore done by its playbook closes in one pass in a fresh project — verified by `packages/doctrina-cli/test/a-chore-fecha-como-toda-change.test.js`.
31. [verified] `work --design` writes the design.md that `change new --design` writes for the same title, and `work` without the flag writes none — verified by `packages/doctrina-cli/test/o-work-esboca-o-design.test.js`.
32. [verified] Prompts carrying a version or a number keep it in the slug, and one-letter words are still dropped — verified by `packages/doctrina-cli/test/change-title.test.js`.
33. [verified] Over a tree whose hand-edited spec drifted the index, `intake --converted` exits 1 naming the errors and the fix and leaves the intake pending; with `--force` it converts — verified by `packages/doctrina-cli/test/o-status-do-intake-tem-dono.test.js`.
34. [verified] A scaffolded tasks.md carries no closing steps, `change tick` numbers the tasks and then the Verification claims, and the counter leaves a legacy `## Closing steps` list out while the grammar still sees its boxes — verified by `packages/doctrina-cli/test/one-box-count.test.js`.
35. [verified] Every command that takes a change reference refuses `../../victim` and `archive` with exit 2, leaving an outside directory, the ledger and the index untouched, and a legacy id such as `Add_Login` still resolves — verified by `packages/doctrina-cli/test/um-id-de-change-e-um-nome.test.js`.
36. [verified] `work --consolidate auth` opens `0001-consolidate-auth` affecting `auth`, prints its measured shape and the `change delta` removal commands, and an unknown capability exits 2 — verified by `packages/doctrina-cli/test/uma-spec-tambem-encolhe.test.js`.
37. [verified] An unpinned `work` whose ranked delta targets `health` writes `Affects specs: health`, and two `change delta` calls for `cloud` add it once, with the index following — verified by `packages/doctrina-cli/test/o-proposal-nomeia-a-spec-do-delta.test.js`.
38. [verified] `work --chore` ends with `Tell the human: opened change 0001-tidy` naming its title and folder — verified by `packages/doctrina-cli/test/o-trabalho-aparece-para-o-humano.test.js`.
39. [verified] A request for "the doctrina work" of payment and admin scenarios is held with exit 3 naming the archived change and its path and scaffolds nothing, an open change is offered with `work --resume`, unrelated work and `--force` go through, and a term shared only with the Why does not match — verified by `packages/doctrina-cli/test/o-work-nao-repete-trabalho-feito.test.js`.
40. [verified] `intake --from-code` stores the inventory — stack, test count, candidate areas, build command, env names without values — prints the absorb playbook naming the workspace when there is one, refuses a converted intake with exit 3 and a pending one without `--force` — verified by `packages/doctrina-cli/test/o-codigo-existente-vira-intake.test.js`.
41. [verified] `work --resume --delivery` stamps a CRLF proposal and `change tick` ticks a CRLF tasks file, neither leaving a line that ends in LF alone — verified by `packages/doctrina-cli/test/um-arquivo-crlf-continua-crlf.test.js`.
42. [verified] On reductions of five public projects the inventory reads every build a polyglot repository declares, a full-stack monorepo's units, package manager and areas, a Spring app's own name, feature packages and entry point, interfaces, delivery and migrations, never names or reads a real `.env`, and names the facts it had no access to — verified by `packages/doctrina-cli/test/o-intake-le-o-projeto-inteiro.test.js`.
43. [verified] `--watch`, `--ui` and the npm placeholder are listed and not seeded, and test files with no declared runner seed nothing — verified by `packages/doctrina-cli/test/o-intake-le-o-projeto-inteiro.test.js`.
44. [verified] The bootstrap playbook prints the no-invention rules and the sentence-by-sentence check before the gates — verified by `packages/doctrina-cli/test/playbooks.test.js`.
45. [verified] `change card` renders the card the delivery spec states — the story, what the delta does, the spec as it stands, the binding decisions — and a plain change's card unchanged — verified by `packages/doctrina-cli/test/o-cartao-leva-o-que-a-change-faz.test.js`.
46. [verified] a watching script is listed as not seeded, and the flags that make a runner return are seeded; a Python unit is seeded with the linter and the type checker it declares and with nothing it does not; `change renumber` leaves a longer id that starts the same untouched — verified by `packages/doctrina-cli/test/a-segunda-auditoria-fecha-o-fluxo-multi-repo.test.js` and `packages/doctrina-cli/test/a-setima-auditoria-fecha-fim-de-linha-conflito-e-concorrencia.test.js`.
47. [verified] a bare `intake` reprints the absorb playbook for a stored inventory, its workspace step numbered after step 9 — verified by `packages/doctrina-cli/test/a-segunda-auditoria-fecha-o-fluxo-multi-repo.test.js`.
48. [verified] a delivery's story ranks the capability its title does not name — verified by `packages/doctrina-cli/test/a-segunda-auditoria-fecha-o-fluxo-multi-repo.test.js`.
49. [verified] the ledger keeps the abandoned change's delivery and its number is not reused — verified by `packages/doctrina-cli/test/a-terceira-auditoria-fecha-os-caminhos-de-falha.test.js`.
50. [verified] A change opened on `main` takes 0002 when a branch the clone knows already added 0001; two open changes under one number are named by `validate` for the one that sorts last, and `change renumber` moves it to the next free number with its title lines rewritten and the index in step — verified by `packages/doctrina-cli/test/branches-paralelas-se-juntam.test.js`.
51. [verified] spec new writes `[unverified] <observable signal>` with no citation, the Portuguese EARS forms and the Source header; validate's scaffold warning advises [unverified] with no citation; next recommends criteria with no linked proof — verified by `packages/doctrina-cli/test/o-modelo-de-spec-nao-cita-prova-provisoria.test.js`.
52. [verified] The inventory of a freshly initialised project lists no .claude folder and names src/ as the area to read, not test/; the review lists no adapter file or AGENTS.md as code with no capability — verified by `packages/doctrina-cli/test/arquivos-do-doctrina-nao-sao-codigo.test.js`.
53. [verified] work in a one-spec project scaffolds the delta for it with a note naming why; a prompt saying the one word of an archived title is not held as a duplicate — verified by `packages/doctrina-cli/test/work-adivinha-a-unica-spec.test.js`.
54. [verified] The absorb playbook says what to do with no second reader, an uncertain Lane says it is a record, and coverage's bare criterion line shows an example citation — verified by `packages/doctrina-cli/test/passos-opcionais-dizem-que-sao.test.js`.
55. [verified] The intake names src/, a template product.md refuses the conversion, an uncited [verified] is refused and a given path is cited, and change tick names the Verification claims it ticked — verified by `packages/doctrina-cli/test/mensagens-de-primeira-viagem.test.js`
56. [verified] The work playbook opens with its In short summary and names change delta first, and the bootstrap playbook tells a specs-only repository to declare Implementation planned — verified by `packages/doctrina-cli/test/playbooks.test.js`
57. [verified] tick --all names the boxes it left for the close and ticks the rest — verified by `packages/doctrina-cli/test/o-close-marca-o-que-prova.test.js`
58. [verified] change fill writes What, Scope and four tasks, and with fewer tasks than the scaffold's boxes leaves no empty box; an unsure lane records only its signals, and a skill scaffold links no missing page — verified by `packages/doctrina-cli/test/bordas-do-relatorio-aegis.test.js`
59. [verified] One ADR supersedes two given as `0001,0002`, carrying `Supersedes: 0001, 0002` with each target superseded by it; a target still proposed refuses the whole supersede with nothing written; a second number that is no ADR is refused naming the grammar — verified by `packages/doctrina-cli/test/only-an-accepted-adr-is-superseded.test.js`
60. [verified] A request that names a hyphenated capability both whole and by its parts is not held as a duplicate of a change on that capability, while one that repeats the change beyond its name still is — verified by `packages/doctrina-cli/test/o-work-nao-repete-trabalho-feito.test.js`
61. [verified] `work --delivery` prints fewer than twenty lines naming change delta for the scaffolded capability, the full playbook's resume command and the sentence for the human, and `work --resume` still prints the whole playbook — verified by `packages/doctrina-cli/test/o-orquestrador-ve-os-cartoes.test.js`
62. [verified] `spec new` with a purpose, two requirements, two criteria and Realizes writes each where the template puts it and validates; a requirement in an unknown section and content flags on the bug shape are refused with no spec written — verified by `packages/doctrina-cli/test/spec-new-preenche-por-flag.test.js`
63. [verified] With no verify.json, `tick --all` leaves "Automated checks pass", the listing and the note name `doctrina verify --init`, the close refuses before writing, and once a gate is declared the close ticks the box and closes — verified by `packages/doctrina-cli/test/o-close-marca-o-que-prova.test.js`
64. [verified] A template product.md is refused with the headings named in both languages, and the same file with its Vision written under `## Visão` converts — verified by `packages/doctrina-cli/test/mensagens-de-primeira-viagem.test.js`
65. [verified] `spec new` writes Source, Status and Implementation, keeps no bullet in an empty requirement section, names a Portuguese requirement without "deve" in Portuguese and leaves validate with no error; `spec set --source` writes a brace glob whole — verified by `packages/doctrina-cli/test/spec-new-preenche-por-flag.test.js`
66. [verified] `change fill --task` with `| Files: … | Verify: …` writes the card lines under the box, appends after the last box's lines, keeps a bar with no field in the text, and `change card` runs the Verify line — verified by `packages/doctrina-cli/test/bordas-do-relatorio-aegis.test.js`
67. [verified] spec set applies two --criterion, derives auto after them, quotes a bare path once, refuses a bare "verified by" as no proof, and names a partial header a verified criterion left behind — verified by `packages/doctrina-cli/test/o-spec-set-aplica-cada-criterio.test.js`
68. [verified] `decision new --light` writes an ADR whose only sections are Context, Decision and Consequences, and it validates — verified by `packages/doctrina-cli/test/o-preflight-ve-o-que-o-adversario-via.test.js`
69. [verified] After lines parse to task numbers and a just-proven task counts; card hands out the released task and refuses a waiting one with exit 3, tick refuses an early task and ticks in dependency order, next names released and waiting tasks; validate refuses a cycle, a self-wait and a missing task, and card then names that none is released — verified by `packages/doctrina-cli/test/o-cartao-espera-o-anterior.test.js`
70. a request that only shares words with a spec gets no delta, verified by `packages/doctrina-cli/test/o-palpite-precisa-do-nome.test.js`
71. change delta builds the ADDED body and the close writes the spec, verified by `packages/doctrina-cli/test/a-capability-nova-nasce-na-change.test.js`
72. the mismatch names fill --affects, which corrects it, verified by `packages/doctrina-cli/test/o-affects-tem-comando.test.js`
73. the suggested context command keeps R$ and runs nothing from the request, verified by `packages/doctrina-cli/test/o-comando-sugerido-guarda-o-cifrao.test.js`
74. a path counts as its file's name in the id, verified by `packages/doctrina-cli/test/o-id-ignora-o-caminho.test.js`
75. [verified] for a new capability the work hint names change delta, not spec new, and step 1 reads no ranked spec the request does not name — verified by `packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js`
76. [verified] a Risk: high change's playbook says the approval once, before In short, and step 4 shows the card with Files: and Verify: — verified by `packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js`
77. [verified] an id leaves out a word another one already spells (precodetexto-texto-preco-texto becomes funcao-precodetexto-converte-escrito) — verified by `packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js`
78. [verified] a request's key is written as <redacted: stripe-key> in the proposal and kept out of the index, the id and the playbook, and guard scan passes — verified by `packages/doctrina-cli/test/a-chave-do-pedido-nao-vai-para-a-change.test.js`
79. [verified] work --what --task writes the plan as it opens; the quiet line names the missing plan; change fill keeps CRLF — verified by `packages/doctrina-cli/test/a-change-nasce-preenchida.test.js`
80. [verified] a chore's Lane header leads with chore, keeps the classifier's verdict, and no delta is written — verified by `packages/doctrina-cli/test/a-chore-se-diz-chore.test.js`

## Out of scope for this spec

- The command surface itself — the executable, help and version, flag
  declaration and parsing, exit-code classes, JSON output, and the
  cross-cutting doors (git, the lexicon, the usage log) — covered by the
  `cli` capability spec.
- Project scaffolding and maintenance (`init`, `adapter`, `templates`,
  `hooks`, `index`, `upgrade`, `watch`, `metrics`, `completion`) — covered
  by the `scaffolding` capability spec.
- The gates that judge what these commands wrote (`analyze`, `validate`,
  `coverage`, `trace`, `review`, `verify`, `close`) — covered by the
  `gates` capability spec, and the read path by `insight`.
- The lane and track a request is read into (`triage`, and the hold and the
  direct answer `work` gives) — covered by the `triage` capability spec.
- Semantic judgement of any artifact's content: whether a requirement is
  the right requirement stays the agent's job (ADR 0005).

- The delta ops grammar and `change delta`, `change check` and `change apply` — covered by the `spec-deltas` capability spec.
