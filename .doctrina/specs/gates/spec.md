# Spec — Quality Gates and Insight Commands

**Capability:** gates
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Source:** `packages/doctrina-cli/src/commands/{coverage,trace,review,verify,analyze,clarify,close,doctor,ci}.js`, `packages/doctrina-cli/src/lib/{gates,coverage-model,trace-model,analysis,clarity,clarify-scan,reproducibility,signoff,docs-impact,verify-cache,install,properties}.js`, `scripts/bench.js`, `scripts/e2e-packed.mjs`, `scripts/release.mjs`, `scripts/github-releases.mjs`, `scripts/dogfood/**`, `action.yml`, `packages/doctrina-cli/src/lib/apply-undo.js`, `packages/doctrina-cli/src/lib/verify-scope.js`, `packages/doctrina-cli/src/lib/close-preflight.js`, `packages/doctrina-cli/src/lib/adversarial-review.js`, `packages/doctrina-cli/src/lib/coverage-model.js`
**Last updated:** 2026-09-11
**Version:** 1.88.0

## Purpose

Define the semantics of the GATE commands that judge EVIDENCE — whether
the tree is proven, conformant and reproducible (`coverage`, `trace`,
`review`, `verify`, `analyze`, `clarify`) — and the drivers that sequence
them (`close`, `doctor`, the emitted CI pipeline). A gate reads the tree
in order to refuse.

Whether the tree is well-FORMED is asked first and asked elsewhere:
`doctrina validate` and the `.doctrina/` grammar it enforces moved to the
`structure` spec. A requirement that constrains `validate` together with
one of the gates above stays here, with the cross-cutting claim.

Split out of the `cli` spec when that spec crossed its own 400-line cap,
and split again when this one did: the read-only half — context assembly
and the commands that render state without judging it — moved to the
`insight` spec. The `cli` spec keeps the command surface,
scaffolding/workflow commands, and the surface-wide constraints (exit
codes, zero-deps, no-network).

The checks that hold a contract to the code and workflows it names — `contract check`, the close's runtime step, `validate --runtime` and the doctor's runtime row — moved to the `runtime-surface` spec when this one crossed its 400-line cap again (change 0326).

## Requirements (EARS)

### Ubiquitous

- The system shall keep every gate deterministic: gates check structure
  and cited evidence, and shall leave semantic fidelity judgement to
  the executing agent or human (ADR 0005).
- The system shall treat `verify` as the build gate and `validate` as
  the structural gate; the shipped pre-commit hook runs only the
  latter.
- The system shall declare in one place which gates guard which lifecycle transition and which steps make up each gate sequence, and every command or pipeline that drives one shall render that declaration rather than carrying its own list.
- The system shall declare every dependency a gate needs, and its automation shall install them from the lockfile before running the gate.
- The system shall stream the output of a check declaring an output expectation as it arrives, while accumulating a copy for the match — reading a check's output shall not withhold it.
- The system shall derive a capability's implementation state from its acceptance-criteria coverage — every criterion proven yields verified, at least one but not all yields partial, none yields planned — and every surface that reports or applies that state shall read the same derivation.
- The system shall report a sign-off it cannot hold to the code — one carrying no commit, covering no declared path, or made outside a repository — as unverifiable rather than passing, and shall distinguish executed proof from signed proof wherever it reports the build gate.
- The system shall read and write the archive ledger through one grammar, so that a line the CLI appends is a line the CLI can read back.
- The system shall determine which capability owns a source file from the `**Source:**` globs the capability specs declare; for a file no glob claims, from the specs citing its exact path; and only for a file neither claims, from path and basename inference over the specs that declare no Source — never adding an inferred owner to a declared or cited one (ADR 0027).
- The system shall evaluate a clarity rule against the end of the preceding line as context, reporting only matches that begin on the line being scanned, so a phrase split across a line break gets the same verdict as an unwrapped one.
- The system shall treat a capability as participating in intent provenance only when its `**Realizes:**` header cites at least one anchor id, so a scaffolded header that names none does not count as opting in.
- The system shall expand a glob's brace groups against their matching close and split alternatives only at the group's own depth, and shall compile the pattern from that expansion rather than from the unexpanded text.
- The system shall exclude a proposal's verification section when reading it for documented-surface signals, since that section names the commands the author will RUN to prove the change rather than the ones it alters.
- The system shall derive a closing sequence's concluding claim from the steps that actually ran, naming the skipped ones, so the sentence can never assert a gate the run did not perform.
- The system shall distinguish a tree that declares no acceptance criteria from a filtered capability that declares none of its own, so neither absence is reported in the other's words.
- The system shall accept as evidence for an acceptance criterion only a cited path that resolves to a file inside the project root; a path that resolves outside the root, or to a directory, shall be reported as not resolving, with the reason.
- The system shall derive the Implementation state no higher than `implemented` while any covered acceptance criterion is still marked `[unverified]`, and shall say, in `validate` and in `coverage`, which criteria are waiting for their mark to be flipped.
- The system's own pipeline shall run its gates on every branch that receives merged work, not only on the branch that publishes.
- The system shall render a gate sequence it shows from the one declaration that runs it, deriving each step's advisory or forceable marker from the step's declared level rather than from the label's text.
- The system shall run every check the project declares in its verify configuration on every pull request, so that no declared check first reports after the work has been integrated.
- The system shall measure a gate's sensitivity against a fixed sample of the project's own history, excluding the artifacts that silence the gate by declaration, so that ordinary new work cannot move the measurement and only a weakened check can.
- The system shall offer the same smell categories in every language lexicon it carries, so that a document and its translation receive the same verdict; a term that belongs to one language only shall carry, beside it, the reason it cannot cross.
- The system shall hold every prose enumeration of what a driver runs to that driver's own declaration — the gate sequence for a sequence, the shipped template for a hook — so that an abridged list is a failure rather than a reading.
- The system shall count a `[verified]` or `[property]` criterion as proven only by a test, a file a verify check runs, or a verify check it names, report one proven by any other file as verified by no test, and count a criterion marked `[inspected]` — proven by reading the file it cites — as covered and apart.
- The system shall run each verify check with its own doctrina first on PATH, and shall fail a test check whose output says it ran no test unless the check declares an expect block.
- The system shall write a note when spec set --implementation auto derives planned for an active spec, and trace shall report an every-spec Realizes n/a answer as ok instead of asking for anchors.
- The system shall read a launcher script that runs a CLI's `src/index.js`, by a quoted or an unquoted path, as that CLI.
- The docs gate of `close` shall read Doctrina's own command names as a documented surface only in Doctrina's own repository — a project whose root or `packages/doctrina-cli/` package is named `doctrina-cli` — while a project's declared surface signals everywhere (ADR 0036).
- A criterion's citation may say where its proof runs — "(on windows|linux|macos)" or "(needs ENV_VAR)" — and `doctrina coverage` shall keep such a criterion covered while saying, on a machine that cannot run it, that it was not run here (ADR 0038).
- The system shall say, where coverage would stop a close at a criterion the change writes, that only `Implementation: planned — <why>` defers its proof, and `partial` and `implemented` ask for it.
- The system shall end the structure section of `change check` with a verdict that names itself the structure's and says the close's verdict follows.
- The system shall name, under a coverage refusal before the apply, what each refused spec's Implementation header reads once the change's deltas land, and say that a bare `planned` defers no proof.
- The system shall fail `change check` and the close on a `tasks.md` that lists no task, naming `change fill --task`, instead of reading it as finished.
- The system shall read a cited .NET file whose name ends in `Test` or `Tests` before `.cs`, `.fs` or `.vb` as a test, whatever folder it sits in, and shall not read one whose name only contains those letters otherwise as a test.

### Event-driven

- When `doctrina analyze <change-id>` runs, the system shall
  inspect the change folder at `.doctrina/changes/<change-id>/`
  and report on: proposal.md presence and presence of a "## Why"
  section; tasks.md presence and presence of at least one
  unchecked `[ ]` task; design.md presence (informational); each
  spec delta's Operation header validity and target spec path
  resolution. Exit 0 when no `✗` lines, 1 otherwise. The command
  does not modify any files.
- When `doctrina clarify <path>` runs, the system shall read the
  Markdown file at `<path>` and emit a per-line warning for each
  occurrence of a weasel word, vague quantifier (not immediately
  followed by a number), placeholder token (`TBD`/`TODO`/`FIXME`/`XXX`/`???`),
  or empty `## Acceptance criteria` section. Matches inside fenced
  code blocks, HTML comments, and inline backtick spans shall be
  skipped. Exit 0 when no smells are found, 1 otherwise. The
  command does not modify the file. The weasel-word set excludes
  `may` because the EARS Optional grammar legitimately uses
  "the system may ..." and an unfiltered match would render the
  command unusable on EARS-formatted specs.
- When `doctrina clarify --all` runs, the system shall scan every
  living document — `product.md`, capability specs, open changes,
  and skills — in one pass and exit 1 when any smell is found.
  ADRs and the change archive shall be excluded.
- When `doctrina clarify` scans a file, the system shall pick the smell
  lexicon by language — the project-declared `.doctrina/config.json`
  `"language"` wins, else a per-file stopword count decides — and in
  Portuguese mode shall not flag the English false positives (bare `TODO`
  is the pronoun; only `TODO:` is a marker) while flagging the PT lexicon
  (`talvez`, `provavelmente`, `vários`, ...); a line carrying
  `<!-- clarify:ok -->` shall never be flagged (author-accepted; ADR 0014).
- When `doctrina coverage` classifies a criterion in a spec that declares a
  deliberate deferral (`Implementation: planned — <note>`, the same escape
  hatch `validate` honours), the system shall report it as `deferred` —
  visible in report and JSON output, never a `--strict` failure; with
  `--only <cap,cap>` the report/gate shall be scoped to those capabilities,
  and with `--run` the system shall execute each unique resolving cited
  test file through the project-declared `evidence_runner` command template
  (`{file}` placeholder) from `.doctrina/verify.json`, exiting 1 when any
  run fails or no runner is declared (ADR 0014).
- When `doctrina close <id>` gates coverage, the system shall scope it to the capabilities the change's deltas touch, so a declared deferral elsewhere cannot block an unrelated close (ADR 0014), and within them to the criteria the change writes — an unproven criterion it does not write is reported as carried, never this close's failure, while a citation that does not resolve stays gated; a change with no delta writes no criterion and carries every unproven criterion of the tree; a failing coverage step names the spec file to edit (ADR 0034, ADR 0037).
- When `doctrina coverage` runs, the system shall report per spec how
  many `## Acceptance criteria` cite an evidence path (a backtick file
  token) that exists, marking each covered, conditional (the only
  resolving proof is a test file whose suite is skipped), dangling (cited
  path missing), or bare (none cited); it exits 0 as a report and 1 under
  `--strict` when any criterion is bare, dangling, or conditional
  (ADR 0008).
- When `doctrina trace` runs, the system shall map `product.md` intent
  anchors (`- [SC1] ...`) to specs that declare `**Realizes:**`, reporting
  dropped intent, dangling realizes, and untraceable active specs; it exits
  0 as a report and 1 under `--strict` when any provenance break exists.
- When `doctrina verify` runs, the system shall execute each check in
  `.doctrina/verify.json` in order, stream its output, and exit non-zero
  if any fails (no config exits 1, pointing at `--init`; `--list` prints
  without running). This build gate is distinct from `validate` and never
  runs in the pre-commit hook.
- When a `verify.json` check declares `"type": "manual"`, the system shall not run a command for it but treat it as a qualitative gate whose sign-off records the commit it was made at and the paths the check declares it covers; it passes only while none of those paths has changed since, and is otherwise reported as pending, expired, or unverifiable — non-blocking by default, failing under `--strict`. `doctrina verify --signoff "<name>=<note>"` shall record such a sign-off for a declared manual check and exit (review 2026-06-27).
- When `doctrina verify --clean` runs, the system shall not execute the
  configured checks but instead lint the project's `package.json` files
  for reproducibility footguns — an entry point under a build-output dir
  with no `prepare`/`prepack`, and a Prisma dependency with no
  `postinstall`/`prepare` generate step — exiting 1 on any risk and 0 when
  clean, so "verify green" cannot hide a clean checkout that won't build
  (ADR 0008).
- When `doctrina review` runs, the system shall report structural
  conformance breaks between the working tree (or `--diff <ref>`) and the
  spec/ADR/contract tree — code changed under a capability whose spec was
  not updated, changed code mapping to no capability, acceptance criteria
  citing missing proof, dropped product intent, and contract collisions —
  exiting 0 as a report and 1 under `--strict` when any hard break exists;
  it never judges semantic fidelity (review 2026-06-27).
- When `doctrina close <id>` runs, the system shall drive the closing sequence in one pass — analyze → review (advisory) → change apply → runtime → verify (skipped with a note when no `verify.json`) → coverage `--strict` → trace (advisory) → change archive → validate — stopping at the first failure with the exact command to rerun, and exit non-zero on that failure (review 2026-06-27).
- When `doctrina doctor` runs, the system shall drive the diagnostic set — the structural checks, the index drift check, the coverage/trace ratios, the clean-checkout lint, the template shape, the runtime surface, and the verify-config presence — by reading each as a collection IN THE SAME PROCESS, reporting each area with its exact remediation command, adding no checks of its own, and exiting 1 when any area fails (advisory findings stay exit 0).
- When `doctrina status`, `validate`, `coverage`, or `trace` runs with
  `--json`, the system shall emit the same data the human rendering
  shows as JSON with a stable shape, while preserving the command's
  exit semantics.
- When `doctrina close` runs on a change that alters a documented surface — a command, a flag, or an exit code named in the change's own proposal or deltas — the system shall refuse to close unless the same work also touches `docs/` or a README, and `--force` shall close anyway and record the gap in the archive ledger.
- When `doctrina doctor` reports the template row, the system shall describe the actual findings and name the remedy those findings carry, rather than assuming a missing recommended section.
- When `doctrina change apply` runs on a change whose structural checks fail, the system shall refuse, name the blocking gate and the command that clears it, and write nothing.
- When a lifecycle transition is forced with `--force`, the system shall proceed past a check, name the waived blockers, and record the gap in the archive ledger, creating the ledger when it does not yet exist; a person's decision among the blockers shall still refuse it (ADR 0046).
- When a verify check declares an output expectation, the system shall read that check's output and fail the check when the output matches a declared failure pattern or fails to match a declared required pattern, even though the command exited zero.
- When a verify check declares an output expectation that is not a valid regular expression, the system shall fail at configuration time with the usage exit code rather than skipping the expectation.
- When an acceptance criterion is marked `[orchestration]`, the system shall treat it as covered only when it cites a verify check that declares an output expectation, and shall report it as unguarded otherwise.
- When `doctrina analyze <change-id>` runs, the system shall refuse a change whose text raises a declared OUTPUT budget above the ceiling its contract records.
- When a gate sequence is rendered by a surface, the system shall take the steps, their order, and each step's level from the declaration, and shall run a declared step that the surface binds no handler to by invoking the command the declaration names.
- When `doctrina ci --emit <target>` runs, the system shall write the CI pipeline for the declared sequence to stdout, exiting with the usage code for an unknown or missing target, and shall write no file of its own.
- When a spec's written implementation state disagrees with the state its coverage supports, the system shall warn and name the operation that settles it, unless the written state carries an explanatory note or understates by exactly the uncertified rung.
- When `doctrina close <id>` reaches the implementation step, the system shall report the derived state for each capability the change touched and print the header operation that would apply it.
- When `doctrina spec set <cap> --implementation auto` runs, the system shall write the derived state, and shall refuse without writing when the spec declares no acceptance criteria to derive from.
- When `doctrina close <id>` reaches the review step, the system shall report the conformance breaks between the change and the spec tree before applying any delta, so a finding can still change what is written.
- When a check is rendered by one command and reported by another, the system shall express it once as a collection under `lib/` and let both read it, so that no command starts a second process to ask a question this one can answer.
- When `doctrina report` runs, the system shall report how many archived changes touched each capability in the period, from the archive ledger rather than from the file history, and shall report the count without a verdict on it.
- When `doctrina review` runs, the system shall note how many changes each touched capability has landed in a recent window, as history rather than as a finding.
- When `doctrina close` runs the coverage gate, the system shall additionally report the capabilities that declare a dependency on the ones this change touched, with their coverage, without widening the gate to them.
- When no acceptance criterion is declared, the system shall report coverage as absent rather than as a percentage, and every view shall render that absence identically.
- When the documentation gate refuses a change, the system shall name the documentation locations the checked project itself has, and shall name no path or procedure that exists only in Doctrina's own repository.
- When a step declared in a gate sequence has no runner in the driver executing it, the system shall report that step as unimplemented and name the command that answers it, in every driver alike.
- When deciding whether a change must carry documentation, the system shall recognise as documented surface the names the checked project declares in its own contracts, and shall fall back to its own command catalog only for a project that declares none.
- When a change names a route, an HTTP method with a route, or an environment-variable identifier in a code span, the system shall treat it as documented surface even when no contract declares it yet.
- When `doctrina review` runs, the system shall name each changed file that belongs to no capability, one by one, rather than reporting the absence only when the whole diff matches nothing.
- When a covered criterion also cites a file path that does not resolve, the system shall keep the criterion covered and name the path that does not resolve, while a directory cited next to a resolving proof is read as a prose mention and not reported.
- When a spec's `Status` or `Implementation` header, or an acceptance-criterion mark, carries a state word outside the declared domain, the system shall report an error that names the header or criterion, the value found and the legal values.
- When `clarify` scans a document with no language forced by `--lang` and none declared in the project configuration, the system shall apply both the English and the Portuguese smell lexicons, so that a smell written in either language is reported.
- When a spec's `Depends on` header names a capability that has no spec, the system shall report an error naming the spec, the missing capability and the remedy, because the pack, the dependency graph and the review all read that header.
- When an open change's `Affects specs` header names a capability that has no spec and no ADDED delta in that change, the system shall report a warning naming the change and the capability.
- When `product.md` declares the same intent anchor id twice, the system shall report an error naming both lines, and `trace` shall name the duplicate rather than silently keep the first.
- When `.doctrina/specs/` holds a loose Markdown file, a capability directory without `spec.md`, or an extra Markdown file inside a capability directory whose title opens with `# Spec`, the system shall report a warning naming the file and the canonical path `.doctrina/specs/<capability>/spec.md`.
- When `.doctrina/config.json` cannot be loaded or carries a value that is rejected, the system shall report the `config` row of `doctor` as failing, naming the error, rather than as the defaults it fell back to.
- When `.doctrina/config.json` carries a key the CLI does not know, the system shall report a warning in `validate` and in `doctor` naming the key and the keys it accepts.
- When a change is analyzed, the system shall execute each MODIFIED delta's ops block against its target spec in memory and report an op that would fail at apply time, so the pre-flight refuses exactly what the apply refuses.
- When a gate command is given a path that does not exist, the system shall report a usage error rather than a gate failure, so a consumer does not retry an invocation that cannot succeed unchanged.
- When the project publishes a release, the system shall run every gate a pull request already runs, and shall not publish while any of them fails.
- When a criterion cites its proof after a citation marker, the system shall read only the paths in that citation as claims of evidence, and shall treat the paths named before it as the scenario the criterion describes.
- When `doctrina close` runs on a change that alters a documented surface, the system shall refuse the close unless the same work also records the change in the project's changelog, shall stay silent for a project that keeps none, and `--force` shall close anyway and record the gap in the archive ledger.
- When a change's proposal declares `Documented surface: n/a — <why>`, the system shall read the names in that change's prose as mentions and report no surface signal, and shall ignore the declaration when it carries no reason.
- When `doctrina close` finishes writing — after the archive step, which is the last step that rewrites the index — the system shall compare the index against a rebuild and refuse the close when the two disagree.
- When the docs gate refuses a change, the system shall name both remedies — documenting the surface, and declaring on the record that the names are only mentioned — before offering to force the close.
- When `product.md` declares two intent anchors that state the same intent under different ids, the system shall report a warning naming both lines and the remedy, because realizing one leaves the other dropped and `trace --strict` fails on a gap no spec can close.
- When the deprecated `doctrina analyze <id>` runs, the system shall behave as before and name `doctrina change check` on stderr, because `change check` prints the same structural checks as its first section and then answers whether the close would pass — so it also exits with the gate class while a Verification box is open, where `analyze` did not; `change apply` keeps refusing what `analyze` refused.
- When a change has its tasks done and a delta to merge, `doctrina next` shall recommend `doctrina change check <id>` followed by `doctrina close <id>`, and when the close stops on its structural step it shall name `doctrina change check <id>` as the rerun instead of the deprecated `analyze`.
- When `review` runs for a change — `--change <id>`, as `close` runs it — the system shall count the capabilities that change's deltas target as updated, and shall report code under capabilities the change carries no delta for in one finding naming them all.
- When a close finishes, whatever its outcome, the system shall list the other open changes — one line each for a change that looks finished (applied, or every task ticked) and was never closed, with its close command, and for one open 7 days or more, with its age — and count the rest, without moving the exit code.
- When `verify --reuse` runs — as `close` runs it — and the last run in which every check passed started from a byte-identical fingerprint of the code (the working tree minus `.doctrina/`, plus the verify configuration and the CLI version), the system shall skip the checks and say which run it reused; any difference shall run every check, and a plain `verify` shall always run them.
- When a close archives a change, the system shall end with the sentence for the human naming the change and its archive path.
- When `doctrina close`, `doctrina change check` or `doctrina analyze` meets a change whose proposal is already `applied`, the system shall report its pre-apply checks as not asked again and count only the integrity checks, and `doctrina change apply` shall skip an applied change before consulting the apply gate, so a close stopped after its apply can be rerun.
- When `doctrina review --change <id>` decides which capability owns a changed file, the system shall read each spec the change targets as the change will leave it — its ops applied in memory, as `change check` dry-runs them — so a file cited by a criterion the change appends, or claimed by a `Source:` it sets, is not reported as belonging to no capability before `apply` merges the delta.
- When `doctrina verify --init` runs in a project whose manifests declare build or test commands the code inventory recognises, the system shall write those that return on their own as the starter checks — each unit's with its `cwd` — and print them for the human to confirm; with none it shall write the fail-closed example.
- When `doctrina change check <id>` dry-runs a MODIFIED delta's ops, the system shall scan the spec the ops produce with the clarify lexicons and warn, naming the delta and the word, of every smell the merged spec would have that the current one does not — advisory, never a failure.
- When `doctrina review` runs without `--change` and code changed under a capability that an open change carries a delta for, the system shall report a note naming that change instead of a break.
- When `doctrina doctor` runs, the system shall report the install that is running and every other `doctrina` the PATH holds with its version, as a warning when the first one on the PATH is not the one running, when more than one is there, or when none is there while an agent hook of the project calls `doctrina` by name; and, in a git repository that owns its `.doctrina/`, whether `.gitattributes` and the merge driver of the clone are in place.
- When `doctrina coverage --properties` runs, the system shall list, per capability, the requirements whose wording claims something of all inputs — round-trip, idempotence, bound, uniqueness, order or a plain invariant, in English and Portuguese — each with the property it suggests, together with the number of criteria already marked `[property]` and the property library the project's manifests point at, and exit 0.
- When `doctrina change delta` appends a requirement that reads as an invariant and the same call claims no property, the system shall print one note per such requirement naming its shape, and the `--property` command once.
- When verify --init runs in a repository that holds no code, the system shall declare a gate over the specs (validate and clarify --all), and when the proposal's Automated checks box waits on no declared gate, the archive blocker shall name how to declare one.
- When an acceptance criterion is marked [manual], the system shall count it covered only once every manual verify check it cites carries a current sign-off, and shall otherwise name it with the declaration or sign-off command that closes it.
- When the Release workflow runs on main, the system shall create the GitHub Release of each version tag newer than the newest Release, with the version's CHANGELOG section as its notes and the highest version marked latest.
- When `verify --init` seeds a test-shaped check and the code inventory found no test file, the system shall say that the check will fail as running no test and show the `expect` block that declares an honest run.
- When the docs gate of `close` refuses on a command signal, the system shall name the file and line of the change's authored text that names each command, never the scaffold's own Verification box.
- When `doctrina close` runs a verify or coverage step that passes, the system shall tick the proposal's Verification box that gate proves — "Automated checks pass" only while `.doctrina/verify.json` declares a gate — and the close preflight, `change check` and `next` shall not count such a box as a blocker; `change archive` by hand shall still require every box (ADR 0035).
- When `doctrina close <id>` runs on a change not yet applied, the system shall, before writing anything, ask the coverage of the specs as the change's deltas will leave them and the docs and changelog gates, and refuse with nothing written when either would stop the close (ADR 0037); and when a step from the apply up to the archive stops the close, the system shall restore every file the apply wrote to its state before the close and name the restored files, and `doctrina change check <id>` shall ask the same pre-apply questions through the same function and fail naming each refusal, so it never reports a change ready that the close refuses; when a step after the archive stops the close, the system shall name the archived path and the step to rerun, not a second close (ADR 0039).
- When a verify check declares "on" for platforms other than this one, `doctrina verify` shall list it as not run here instead of running it, and when a check declares "needs" an environment variable that is unset, `doctrina verify` shall fail that check (ADR 0038).
- When `doctrina review --change` reads a changed file that three or more specs' Source claim, the system shall report it once as shared wiring and count it against no capability.
- When `doctrina close <id>` runs verify, the system shall pass it the capabilities the change's deltas touch and those whose Depends on names one of them, and verify shall skip a check whose declared `capabilities` are all outside that set, naming it as not this change's; a check with no declared capabilities, a change with no delta and a plain `doctrina verify` shall run every check, and a declared capability with no spec shall be refused (ADR 0040).
- When `doctrina coverage` finds no criterion proven and every criterion deferred, the system shall open its summary with `deferred` rather than `ok`, and when `doctrina trace` reports a dropped anchor it shall name `doctrina spec set <capability> --realizes "<id>"`.
- When a change folder holds findings.md, doctrina close shall run each finding's Repro command before the apply and shall stop with nothing written when one exits non-zero.
- When doctrina close finishes a change that writes acceptance criteria, its closing line shall say how many of those criteria are proven and how many are deferred.
- When doctrina work opens a change that touches a capability declaring Risk: high, it shall end with a line saying the plan needs a person's approval before implementation.
- When doctrina close is run on a change missing its approval or a mandatory adversarial review, it shall name that first and stop with nothing written.
- When the docs gate refuses in a project with no README and no docs folder, its hint shall name README.md to create, the card line to add it to, and the Documented surface n/a declaration.
- When doctrina close runs its validate step, it shall print the warnings of the specs the change touches and count the warnings of other specs in one line.
- When change check finds the structure ready, it shall say that the verdict is the structure's and that the areas the close asks follow.
- When `doctrina close` stops before its apply at unchecked boxes, the system shall also name, under them, every refusal `change check` names after the boxes — coverage, Affects specs, docs and changelog — and write nothing.

### State-driven

- While a MODIFIED delta carries no ops block, the system shall report it as a manual merge rather than a failure, since apply writes nothing and prints a merge pointer for it.
- While a change touches a capability whose spec declares Risk: high and has no findings.md, doctrina change check and doctrina close shall refuse it.
- While an open change on a Risk: high capability has no valid approval, doctrina next shall name it as awaiting approval instead of its open tasks.
### Unwanted-behavior (must-not)

- The gate commands shall not modify any file, with two documented
  exceptions: `validate --fix` regenerates `.doctrina/index.json` from
  the tree, and `verify --signoff` records a sign-off in
  `.doctrina/verify.signoffs.json`.
- The gates shall not certify semantic fidelity; a green gate means the
  structure and the cited evidence hold, never that the prose is true
  (ADR 0005, ADR 0008).
- The system shall not raise the documentation gate from the scaffolded boilerplate of a change; only content the author wrote counts as a documented-surface signal.
- The system shall not raise the documentation gate outside a git repository, where it cannot tell what moved.
- The system shall not evaluate a gate at a transition where its question is not meaningful; the structural gate asks whether a change is safe to apply, so archiving shall not re-ask it.
- The system shall not pass a change whose proposal carries a section holding only its scaffold comment; a heading that survived is not a section that was written.
- The system shall not invoke a gate through a resolver that installs a missing package from a registry; a gate whose tool is absent shall fail loudly rather than run something fetched in its place.
- The system shall not let a surface invent, drop, or reorder a step of a declared gate sequence.
- The system shall not rewrite an implementation header from a gate; a derived state shall be proposed and applied only by an explicit command.
- The system shall not infer which paths a manual check covers; an undeclared coverage shall make the sign-off unverifiable rather than assumed.
- The system shall not let an advisory step decide a driver's exit code; a step declared advisory shall report and the sequence shall continue.
- The system shall not report a diagnostic row by running its own binary and parsing that output, and shall not repair the tree from a read-only diagnostic; a declared row with no reporter shall be reported unchecked, never silently skipped.
- The system shall not fail, rewrite, or discard a ledger line a human wrote outside the entry grammar; it shall skip it and keep reading.
- The system shall not derive a documented-surface signal from text inside an HTML comment when deciding whether a change must carry documentation.
- The system shall not treat a metadata header whose value is still the shipped template's placeholder as a header the author supplied.
- The system shall not run its own binary as a subprocess to satisfy a step of a sequence it is already executing.
- The system shall not offer, as a place to write documentation, a directory of the checked project that contains no prose.
- The system shall not let a `**Source:**` pattern that matches no file on disk pass unreported, because a claim over code that is not there reads as coverage and provides none.
- If a quantifier appears inside an interrogative phrase such as "how many", the system shall not report it as a vague term, because the phrase names the number the requirement demands rather than leaving one unstated.
- If no intent anchor is declared, the system shall not report the trace as satisfied, because a ratio over zero anchors states nothing true about provenance.
- If a glob carries a brace with no matching close, the system shall not expand it into a partial set of alternatives; the pattern shall match nothing so the malformed declaration is reported rather than silently covering less than it claims.
- If a change declares the chore lane, the system shall not require documentation of a surface it named, because the lane is the author's recorded statement that no behaviour changes.
- If a closing step has nothing to check, the system shall not report conformance; it shall report the absence instead, because a universal statement over an empty set is vacuously true and reads as a check performed.
- If a scope filter names a capability that has no spec, the system shall not report a verdict; it shall report a usage error naming the value and the capabilities that exist, because a gate that measured nothing must not be indistinguishable from a gate that passed.
- If a review is asked to diff against a ref the repository cannot resolve, the system shall not report an empty diff; it shall report a usage error naming the ref, because a filter that matches nothing is not a tree with no changes.
- The system shall not re-execute a change's ops block once the change is applied, since the target then holds what those ops wrote and the question has no meaning.
- The system shall not accept a `Documented surface` declaration that lies inside an HTML comment, because annotation is not something a person wrote.
- The system shall not print the full skill-candidate listing at the end of a close: once per run, it shall name the candidate a just-closed fix-shaped change produced and count every other one, printing nothing when there is none.
- The system shall not count an UPPER_SNAKE name in a change's text as an environment-variable signal unless the text reads it as a variable (`process.env.X`, `$X`, `X=`, `getenv`), names it on a line about the environment, it carries a configuration suffix, or the project's env example file declares it.
- The system shall not count a criterion marked `[property]` as covered when no test file it cites generates its inputs (Hypothesis, fast-check, jqwik, proptest, quickcheck, rapid, FsCheck, ScalaCheck); it is reported unguarded and fails `coverage --strict`.
- If an acceptance criterion cites a placeholder (`a definir`, `TBD`, `TODO`, `pendente`, a dash) as its proof, then the system shall name the placeholder in coverage and validate and shall not count it as evidence, advising the criterion be marked [unverified] with no citation.
- If a task or a proposal Verification box the archive needs is unchecked, then close shall not apply any delta, and shall name the boxes and how to tick them.
- If a covered criterion cites a file git ignores, then `doctrina coverage --strict` shall not count it as proven (ADR 0038).
- If a sentence says `could not`, then `doctrina clarify` shall not flag `could` as a weasel word.
- If a finding has no Repro command or names a category outside error-path, unproven-criterion, edge-case, contract-break and security, then the review shall report it as an opinion and shall not count it as a gate.
- If the coverage the close ran passed with a criterion this change writes unproven, then the box the close ticks shall not read as coverage passed alone.

### Optional

- Where `verify --affected` is given, the system may skip a check that declares `paths` when the uncommitted work touches none of them — running every check that declares none, naming the checks it skipped, and never remembering such a run as green — and `close` shall never pass it.

## Acceptance criteria

The gate surface is spec-compliant when:

1. [verified] Every gate command listed under "Event-driven" runs and
   produces the documented effect — proven by
   `packages/doctrina-cli/test/integration.test.js`.
2. [verified] `doctrina coverage --strict` and `doctrina trace --strict` exit 0 against this repository — the gates hold on the framework itself — verified by `verify:coverage` and `verify:trace`.
3. [verified] The hub-drift and self-certified-criterion gates are
   regression-tested — `packages/doctrina-cli/test/commands.test.js`.
4. [verified] A change altering a documented surface with no accompanying documentation is refused by `doctrina close`, closes under `--force`, and the gap is written to the ledger — verified by `packages/doctrina-cli/test/integration.test.js`.
5. [verified] Scaffold boilerplate raises no documentation signal, so the gate stays quiet on a change that touches no documented surface — verified by `packages/doctrina-cli/test/docs-impact.test.js`, `packages/doctrina-cli/test/integration.test.js`.
6. [verified] An adapter-pointer finding is reported by `doctor` with the remedy that resolves it, and is not labelled a missing section — verified by `packages/doctrina-cli/test/remedies.test.js`.
7. [verified] Every lifecycle transition is guarded identically regardless of which command drives it, enumerated by a table-driven suite — verified by `packages/doctrina-cli/test/gate-parity.test.js`.
8. [verified] A refused transition mutates nothing, and a forced one records the waived blockers in the ledger — verified by `packages/doctrina-cli/test/gate-parity.test.js`.
9. [verified] A freshly scaffolded change fails analyze naming each unwritten section, and passes once they carry prose — `packages/doctrina-cli/test/integration.test.js`.
10. [verified] The test suite passes on a checkout with no node_modules, skipping the typecheck rather than fetching a compiler — `packages/doctrina-cli/test/typecheck.test.js`.
11. [inspected] No workflow or verification check invokes a gate tool through `npx` — `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `.doctrina/verify.json`.
12. [verified] A verify check that exits 0 having printed "0 scenarios" fails the gate, and passes once the run is real — verified by `packages/doctrina-cli/test/runtime-commands.test.js`.
13. [verified] An orchestration criterion citing a check with no expect guard is reported unguarded and fails `coverage --strict` — verified by `packages/doctrina-cli/test/orchestration.test.js`.
14. [verified] `analyze` refuses a change that raises a declared output ceiling and stays silent on an input ceiling — verified by `packages/doctrina-cli/test/orchestration.test.js`.
15. [verified] A check with an output expectation emits its output progressively rather than in one block at the end — verified by `packages/doctrina-cli/test/runtime-commands.test.js`.
16. [verified] The close sequence, the doctor rows, and the emitted CI pipeline all derive from the single declaration, and a surface that starts carrying its own copy fails the suite — verified by `packages/doctrina-cli/test/gate-sequences.test.js`.
17. [verified] A step added to the declaration reaches the CI surface with no further edit, in declared order — verified by `packages/doctrina-cli/test/gate-sequences.test.js`.
18. [verified] `doctrina ci --emit github` reproduces the versioned `action.yml` byte for byte, so a stale file fails the build instead of shipping — verified by `packages/doctrina-cli/test/gate-sequences.test.js`, `action.yml`.
19. [verified] The three bands of the derivation, the uncertified-rung exemption, and the explanatory-note escape hatch each behave as declared — verified by `packages/doctrina-cli/test/implementation-derived.test.js`.
20. [verified] `spec set --implementation auto` writes the derived state, refuses a spec with nothing to derive from, and leaves that spec untouched — verified by `packages/doctrina-cli/test/implementation-derived.test.js`.
21. [verified] The close proposes the header op and the spec it reports on is byte-identical afterwards — verified by `packages/doctrina-cli/test/implementation-derived.test.js`.
22. [verified] A signature records what it covers and the commit it covers it at, expires when a covered path changes by commit or by an uncommitted edit, and survives a change elsewhere — verified by `packages/doctrina-cli/test/signoff.test.js`.
23. [verified] A sign-off with no recorded commit, no declared paths, or made outside a repository is reported unverifiable rather than passing, and warned about at signing time — verified by `packages/doctrina-cli/test/signoff.test.js`.
24. [verified] Every non-fresh state is non-blocking by default and fails `--strict`, each manual check falls into exactly one state, and every read-only view and `doctor` report signed proof separately from executed proof — verified by `packages/doctrina-cli/test/signoff.test.js`.
25. [verified] The review runs before the apply, reports a capability whose code moved while its spec stood still, and leaves the close's exit code untouched — verified by `packages/doctrina-cli/test/integration.test.js`, `packages/doctrina-cli/test/gate-sequences.test.js`.
26. [verified] A whole `doctor` run is one CLI invocation — proved by the usage log, which recorded four before this — and its rows agree with the commands that render the same collections; the one process it starts is the doctrina an installed guard hook runs, asked for a `guard hook` decision and for no gate — verified by `packages/doctrina-cli/test/doctor-in-process.test.js`
27. [verified] The ledger of this repository parses in full — abandonments and waived-gate lines included — a hand-written line is skipped rather than fatal, and churn counts only the changes that landed — verified by `packages/doctrina-cli/test/ledger.test.js`.
28. [verified] `report` shows capability churn for the period, `review` reports it as history, and `close` names the dependents of the touched capabilities without gating on them — verified by `packages/doctrina-cli/test/ledger.test.js`.
29. [verified] A change scaffolded on the default path, whose guessed delta names `doctrina work` inside its guess comment, produces no command signal, while a command the author wrote outside a comment still does — verified by `packages/doctrina-cli/test/comment-is-not-content.test.js`.
30. [verified] A project whose specs declare no criterion reports "no criteria declared" in `status`, `prime`, `report`, `handoff`, `coverage` and its JSON (`pct: null`), never 100%, while one declared criterion still reports a real ratio — verified by `packages/doctrina-cli/test/absence-is-not-approval.test.js`.
31. [verified] An active spec still carrying the scaffold's `Realizes:` placeholder warns, and a deliberate `n/a — <why>` or a real anchor stays silent — verified by `packages/doctrina-cli/test/absence-is-not-approval.test.js`.
32. [verified] A project with no documentation is pointed at a README rather than at `docs/en` and `docs/pt`, a project with one documentation directory is pointed at that one, and in this repository both languages are still named — verified by `packages/doctrina-cli/test/portable-remediation.test.js`.
33. [verified] Every step the close declares has a runner, the close starts no subprocess of its own binary, and close and doctor describe a runnerless step the same way — verified by `packages/doctrina-cli/test/export-drift.test.js`.
34. [verified] No export under `src/lib/` is referenced by nothing at all, a seam reached only by tests is reported apart from dead surface rather than failed, and a newly orphaned export is caught — verified by `packages/doctrina-cli/test/export-drift.test.js`.
35. [verified] A command, an environment variable and a configuration key an adopting project declares each produce a signal; an endpoint and a variable being added produce one by shape; a purely internal change produces none; and a project with no contract behaves exactly as before — verified by `packages/doctrina-cli/test/docs-gate-reads-the-contract.test.js`.
36. [verified] A declared glob claims its file and outranks every inference, and every tracked source file in this repository has an owning capability — verified by `packages/doctrina-cli/test/code-has-an-owner.test.js`.
37. [verified] "how many" passes while a bare quantifier still smells, across a line break included, and a number after the quantifier still exempts it — verified by `packages/doctrina-cli/test/a-question-is-not-vagueness.test.js`.
38. [verified] The preceding line is read as context and never as content: its own smell is reported once, on its own line — verified by `packages/doctrina-cli/test/a-question-is-not-vagueness.test.js`.
39. [verified] A scaffolded spec does not turn zero anchors into a green verdict, and `trace` and `doctor` read the empty tree the same way — verified by `packages/doctrina-cli/test/trace-does-not-approve-nothing.test.js`.
40. [verified] A cited anchor with none declared is a gap that fails `--strict`, a declared and realized anchor is still green, and a project that declared nothing is still not nagged — verified by `packages/doctrina-cli/test/trace-does-not-approve-nothing.test.js`.
41. [verified] A one-element group and a nested group each match exactly the files they name, and an unmatched brace matches nothing — verified by `packages/doctrina-cli/test/brace-expansion-is-exact.test.js`.
42. [verified] A nested `**Source:**` declaration claims every file it names and is not reported as a dead pattern, and the `*`, `**` and `?` patterns behave exactly as before — verified by `packages/doctrina-cli/test/brace-expansion-is-exact.test.js`.
43. [verified] A chore that cites commands produces no surface signal and closes without `--force`, and the verification section leaks none — verified by `packages/doctrina-cli/test/citing-a-command-is-not-changing-it.test.js`.
44. [verified] A product change naming a command in its What still signals, and the archived product changes keep their signals — verified by `packages/doctrina-cli/test/citing-a-command-is-not-changing-it.test.js`.
45. [verified] A close whose verify step was skipped does not report the change as verified and names the skip, while a close that runs every gate still claims all three — verified by `packages/doctrina-cli/test/the-close-claims-only-what-it-ran.test.js`.
46. [verified] A step with nothing to check reports the absence, and a step with something to check reports how much it checked — verified by `packages/doctrina-cli/test/the-close-claims-only-what-it-ran.test.js`.
47. [verified] A filter naming no capability is refused with the usage class and prints no verdict, a near miss is named, and one bad name in a list is enough to refuse — verified by `packages/doctrina-cli/test/a-filter-that-matches-nothing.test.js`.
48. [verified] A filter naming a real capability still reports, and an empty tree and an empty capability say different things — verified by `packages/doctrina-cli/test/a-filter-that-matches-nothing.test.js`.
49. [verified] A ref the repository cannot resolve is refused with the usage class while a valid ref reports exactly what it reported, and a valid ref with no difference is still an empty diff — verified by `packages/doctrina-cli/test/a-ref-that-resolves-to-nothing.test.js`.
50. [verified] Outside a git repository the command stays silent, and the ref probe tells a missing ref apart from a repository with no commits, which git words identically — verified by `packages/doctrina-cli/test/a-ref-that-resolves-to-nothing.test.js`.
51. [verified] A path outside the project, an absolute path and a directory leave a criterion dangling with the reason named; a criterion citing one resolving file and one missing file is covered with the missing one named; a directory next to a real proof is silent — verified by `packages/doctrina-cli/test/proof-lives-in-the-project.test.js`.
52. [verified] With one covered criterion still marked [unverified], validate proposes "implemented" naming the count, `spec set --implementation auto` writes `implemented`, coverage lists the criterion with the op that flips the mark, and flipping it lets the same doors read `verified` — verified by `packages/doctrina-cli/test/the-mark-is-the-authors.test.js`.
53. [verified] A spec carrying an English and a Portuguese vague term reports both under per-file detection and only the forced language's under `--lang` — verified by `packages/doctrina-cli/test/the-triage-speaks-portuguese.test.js`.
54. [verified] `Depends on: fantasma` is a validate error, `Affects specs: fantasma` without an ADDED delta is a warning and with one is silent, and a duplicated `[SC1]` is a validate error named by trace — verified by `packages/doctrina-cli/test/a-ghost-reference-is-named.test.js`.
55. [verified] An invalid config fails the doctor's config row naming the error, a misspelled key draws a warning from validate and from doctor naming the valid keys, and a valid config is silent — verified by `packages/doctrina-cli/test/the-doctor-reads-the-config-that-exists.test.js`.
56. [verified] `analyze` refuses an ops block that `apply` would refuse, and names the offending op — verified by `packages/doctrina-cli/test/the-preflight-runs-the-ops.test.js`.
57. [verified] The refusal reaches `apply` through the structure gate, not only through `analyze`'s own rendering — verified by `packages/doctrina-cli/test/the-preflight-runs-the-ops.test.js`.
58. [verified] A MODIFIED delta with no ops block still passes, and an applied change still archives — verified by `packages/doctrina-cli/test/the-preflight-runs-the-ops.test.js`.
59. [verified] `clarify` refuses a missing path with the usage class while still gating a real file, and every command taking a path answers a missing one identically — verified by `packages/doctrina-cli/test/retrieval-folds-and-refuses.test.js`.
60. [verified] The release job runs `verify`, the packed-install harness and the strict example check, and publishes with `--provenance`; removing any of the four fails the suite — verified by `packages/doctrina-cli/test/the-release-gate-is-not-weaker.test.js`.
61. [verified] A path named before `verified by` draws no unresolved-evidence note, a second path cited after it still does, and a criterion with no marker keeps every cited path as a claim — verified by `packages/doctrina-cli/test/proof-lives-in-the-project.test.js`.
62. [verified] A surface change with an untouched changelog is refused naming what it saw change, touching the changelog satisfies it, a change touching no documented surface is never asked, and a project with no changelog is never given one to keep — verified by `packages/doctrina-cli/test/the-changelog-is-a-gate.test.js`.
63. [verified] The declared triggers name every branch work lands on, and removing one fails the suite — verified by `packages/doctrina-cli/test/the-ci-gate-runs-where-work-lands.test.js`.
64. [verified] A declared, explained non-change reports no signal, `none` reads as `n/a`, a bare one silences nothing, and an undeclared change keeps the gate exactly as sensitive — verified by `packages/doctrina-cli/test/a-mention-is-not-a-change.test.js`.
65. [verified] The drift step is declared after the archive, a close refuses on an index whose order disagrees with a rebuild even though `validate` passes it, and a clean close leaves an index a rebuild agrees with — verified by `packages/doctrina-cli/test/the-close-checks-what-it-wrote.test.js`.
66. [verified] The declaration inside a comment does not silence the gate, and a change scaffolded from the shipped proposal template with a real surface change is still caught — verified by `packages/doctrina-cli/test/a-mention-is-not-a-change.test.js`.
67. [verified] The close command's help names every declared step, in the order the close runs them, and any governed prose that spells the closing sequence out names all of it — verified by `packages/doctrina-cli/test/a-sequencia-tem-um-autor-so.test.js`.
68. [verified] Every check declared in this repository's verify configuration appears in the pull-request workflow or in the gates action it invokes — verified by `packages/doctrina-cli/test/toda-checagem-declarada-roda-no-ci.test.js`.
69. [verified] The docs gate's sensitivity sentinel reads a chronological prefix of the archive and skips proposals carrying a documented-surface declaration, so closing a change does not change what it measures — verified by `packages/doctrina-cli/test/citing-a-command-is-not-changing-it.test.js`.
70. [verified] The same claim written in English and in Portuguese produces the same smells, and both lexicons declare the same rule names — verified by `packages/doctrina-cli/test/um-smell-test-nao-muda-de-lingua.test.js`.
71. [verified] The contract's description of the composite action names every step of the declared CI sequence — verified by `packages/doctrina-cli/test/o-que-um-driver-roda-tem-um-autor.test.js`.
72. [verified] A hand-written twin anchor in `product.md` makes `validate` warn, naming the twin and the first anchor's line — verified by `packages/doctrina-cli/test/uma-intencao-nao-vira-duas-ancoras.test.js`.
73. [verified] Over a hollow change `analyze` and the first section of `change check` print the same check lines with the same verdict; over a structurally sound change with open Verification boxes `analyze` exits 0 and `change check` exits 1 naming the verification blocker while `change apply` still refuses a hollow proposal; `analyze` warns naming `change check`, and `close` and `next` point to `change check` — verified by `packages/doctrina-cli/test/o-change-check-cobre-o-analyze.test.js`.
74. [verified] A `**Source:**` pattern ending in `/` claims every file under that directory, so `validate` does not report it dead and `declaredOwners` names its capability — verified by `packages/doctrina-cli/test/um-source-de-diretorio-reivindica-o-diretorio.test.js`.
75. [verified] A file claimed by one spec's `**Source:**` is owned by that spec alone even when other specs mention its basename, and `review --change <id>` names neither the change's own capability nor more than one line for the other changed capabilities, while plain `review` keeps one break per capability and an unknown or path-shaped id exits 2 — verified by `packages/doctrina-cli/test/o-review-do-close-olha-a-change.test.js`.
76. [verified] Closing one change prints the other open changes, naming the finished-but-open and the 20-day-old ones and counting the recent one, never the change being closed — verified by `packages/doctrina-cli/test/o-close-avisa-a-change-esquecida.test.js`.
77. [verified] Closing two changes in one run prints one skills section naming the just-closed fix-shaped change and counting three older candidates without listing them, and the docs step prints its line once — verified by `packages/doctrina-cli/test/o-close-nao-se-repete.test.js`.
78. [verified] After a green `verify`, `verify --reuse` runs no check while a plain `verify` runs again; an edited file, a new file or a red run makes `--reuse` run everything; `.doctrina/` and ignored files do not move the fingerprint; and `close` passes `--reuse` — verified by `packages/doctrina-cli/test/o-verify-verde-nao-roda-duas-vezes.test.js`.
79. [verified] With an edit under `packages/api`, `verify --affected` runs the api check and the path-less one and skips the web check by name; an untracked file counts as touched; the partial run is not reused; plain `verify` runs all three; and `close` never passes `--affected` — verified by `packages/doctrina-cli/test/o-verify-afetado-roda-so-o-que-mudou.test.js`.
80. [verified] Closing a chore ends with `Tell the human: change 0001-tidy is closed — archived at` its dated archive folder — verified by `packages/doctrina-cli/test/o-trabalho-aparece-para-o-humano.test.js`.
81. [verified] Over an applied change whose ADDED spec exists, `change check` reports the pre-apply check as not asked again and `close` resumes past structure and apply — verified by `packages/doctrina-cli/test/o-close-retoma-a-change-aplicada.test.js`.
82. [verified] A test cited only by the change's delta, and a path claimed only by a `Source:` the delta sets, are owned under `review --change`, and a plain `review` reports the test as owner-less — verified by `packages/doctrina-cli/test/o-review-do-close-olha-a-change.test.js`.
83. [verified] `verify --init` in a project with `test`, `build` and `start` scripts writes `npm run test` and `npm run build` and never `start`, and with no candidate keeps the fail-closed example — verified by `packages/doctrina-cli/test/o-verify-init-parte-do-inventario.test.js`.
84. [verified] `verify --init` on a polyglot repository writes each unit's test command with its `cwd`, and npm's placeholder never reaches the gate — verified by `packages/doctrina-cli/test/o-intake-le-o-projeto-inteiro.test.js`.
85. [verified] `change check` warns of the weasel and vague words a delta writes, not of one the spec already had, and never as a failure — verified by `packages/doctrina-cli/test/o-change-delta-escreve-as-ops.test.js`.
86. [verified] a bare review counts an open change's delta as the spec update — verified by `packages/doctrina-cli/test/a-quinta-auditoria-mede-a-escala.test.js`.
87. [verified] an error code or a constant cited by a change raises no environment signal, while a variable shown in each of those ways still does — verified by `packages/doctrina-cli/test/o-gate-de-docs-distingue-variavel-de-ambiente.test.js`.
88. [verified] `doctor` reports a CLI run by path with no `doctrina` on the PATH as ok, names an older install found first on the PATH with its version as the one the hooks run, warns when a hook calls `doctrina` by name and the PATH holds none, and reports the merge setup as missing before `hooks install` and in place after it — verified by `packages/doctrina-cli/test/o-doctor-nomeia-o-binario-que-roda.test.js`.
89. [verified] A `[property]` criterion citing an example test is reported unguarded and fails `coverage --strict`, the same criterion citing a Hypothesis test is covered, and `validate` accepts the mark while refusing an unknown one — verified by `packages/doctrina-cli/test/um-requisito-que-e-invariante-pede-uma-propriedade.test.js`.
90. [verified] `coverage --properties` lists the requirements that read as invariants with the more specific shape first, leaves out a one-event requirement, names the library the project declares and exits 0; `change delta --property` writes an `append-criterion [property]` op, and `change delta --requirement` notes an invariant once — verified by `packages/doctrina-cli/test/um-requisito-que-e-invariante-pede-uma-propriedade.test.js`.
91. [verified] A [verified] criterion citing only `AGENTS.md` fails `coverage --strict` as verified by no test; `[inspected]` on the same citation is covered and reported apart, in the JSON summary too; a test, a script a verify check runs and `verify:<check>` each prove a [verified] criterion; `inspected` is a mark `spec set` writes — verified by `packages/doctrina-cli/test/hooks-verify-e-criterios-inspecionados.test.js`.
92. [verified] A placeholder after "verified by", in Portuguese or English, backticked or not, is recognised and a real proof is not; coverage and validate name it with the [unverified] remedy and the capability's spec set command, one warning per criterion, and the honest [unverified] state draws none — verified by `packages/doctrina-cli/test/prova-provisoria-e-nomeada.test.js`.
93. [verified] verify --init in a repository with no code seeds the specs and clarity checks and they pass, while code with no known build keeps the fail-closed example; the archive blocker on the Automated checks box names verify --init until a gate is declared — verified by `packages/doctrina-cli/test/repositorio-sem-codigo-fecha.test.js`.
94. [verified] A [manual] criterion citing no manual check names how to declare one; citing an unsigned manual check it fails coverage --strict naming the sign-off command; signed off it is covered and counted apart; spec set writes the mark — verified by `packages/doctrina-cli/test/prova-manual-de-qa.test.js`.
95. [verified] The notes of a version are its CHANGELOG section; every tag newer than the newest Release is planned oldest first with the highest latest, older history and non-version tags are left alone, a version with no section is reported; the Release job runs the script after the tag with the token, on a push that published nothing too — verified by `packages/doctrina-cli/test/release-do-github.test.js`.
96. [verified] close with an unchecked Verification box exits 1 before applying, names the boxes and leaves the spec untouched; once proven and ticked the same close applies and archives; the scaffolded box reads as true for criteria kept [unverified] as debt — verified by `packages/doctrina-cli/test/close-recusa-antes-de-aplicar.test.js`.
97. [verified] The specs gate passes with no doctrina on PATH; a test check that printed '# tests 0' fails naming the remedy, passes once a test runs, a check that is not a test run is not read for one, and a declared expect block judges instead — verified by `packages/doctrina-cli/test/verify-roda-o-proprio-doctrina.test.js`.
98. [verified] auto on an active spec with nothing proven writes planned with its note and validate does not warn about it; trace offers the n/a remedy, then reports ok once every spec answers n/a — verified by `packages/doctrina-cli/test/conselho-nao-contradiz-a-proxima-checagem.test.js`.
99. [verified] A change on an absorbed spec closes with the baseline's unproven criterion carried, while a criterion it writes unproven stops the close naming the spec file — verified by `packages/doctrina-cli/test/close-cobra-so-o-que-a-mudanca-escreve.test.js`
100. [verified] verify --init warns of a seeded test check over no test file, and a hand-written launcher with an unquoted path is read as the running CLI — verified by `packages/doctrina-cli/test/mensagens-de-primeira-viagem.test.js`
101. [verified] A command signal is located at the proposal line that names it, and the scaffold's Verification box is never that line — verified by `packages/doctrina-cli/test/rodada-5-do-dogfood.test.js`
102. [verified] change tick --all leaves the gate-proven boxes, change check says the close ticks them, a hand archive refuses, and the close ticks them when verify and coverage pass — verified by `packages/doctrina-cli/test/o-close-marca-o-que-prova.test.js`
103. [verified] A proposal naming `doctrina verify` signals nothing in a project that uses Doctrina and a command signal in Doctrina's own repository — verified by `packages/doctrina-cli/test/comandos-do-doctrina-sao-do-doctrina.test.js`
104. [verified] A docs refusal is given before the apply with the spec untouched, and a change with no delta carries the tree's unproven criteria while a false citation still refuses — verified by `packages/doctrina-cli/test/close-confere-antes-de-escrever.test.js`
105. [verified] Coverage says a proof on another platform or needing an unset variable was not run here and refuses a proof git ignores; verify lists a check for another platform and fails one whose environment is missing — verified by `packages/doctrina-cli/test/prova-que-roda-em-outro-lugar.test.js`
106. [verified] A shared file is reported once and counted against no capability, a variable in deploy/.env.example counts, a contract declaring no runtime surface is not called unchecked, and could not is not flagged — verified by `packages/doctrina-cli/test/bordas-do-relatorio-aegis.test.js`
107. [verified] A close stopped at verify after its apply leaves the spec, the proposal and the index byte for byte as before and names them as restored; a spec folder an ADDED delta created is removed and a spec a REMOVED delta took comes back; a change applied by hand still resumes — verified by `packages/doctrina-cli/test/o-close-desfaz-o-proprio-apply.test.js`, `packages/doctrina-cli/test/fluxo-do-delta-diz-o-proximo-passo.test.js`
108. [verified] A close on the AI capability skips the database check and names it while the AI check and the undeclared one run; a close on the database runs its check and the API's, which depends on it, and names the rerun with --only; a plain verify runs every check; a capability with no spec is refused — verified by `packages/doctrina-cli/test/verify-do-close-roda-os-checks-das-capabilities.test.js`
109. [verified] The EARS warnings of a Portuguese spec come out in Portuguese: the language is read from the requirements without the template's comment and headings — verified by `packages/doctrina-cli/test/spec-new-preenche-por-flag.test.js`
110. [verified] Coverage over a spec whose only criterion is deferred opens with deferred and not ok, and trace names the realizes command for a dropped anchor — verified by `packages/doctrina-cli/test/mensagens-da-rodada-6.test.js`
111. [verified] change check fails naming the coverage refusal the close then makes for a proof cited without backticks, and a close stopped at validate after its archive names the archive path and `doctrina validate`, never a second close — verified by `packages/doctrina-cli/test/o-check-pergunta-o-que-o-close-pergunta.test.js`
112. close stops on a failing Repro and passes once it passes, verified by `packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js`
113. a high-risk change without findings.md is refused by change check, verified by `packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js`
114. a finding without a Repro is parsed as an opinion, verified by `packages/doctrina-cli/test/a-revisao-adversaria-reproduz.test.js`
115. a close with every written criterion deferred says 0 of N proven, verified by `packages/doctrina-cli/test/o-fechamento-conta-a-prova.test.js`
116. work, next and close name the approval first, verified by `packages/doctrina-cli/test/a-aprovacao-e-dita-cedo.test.js`
117. the remedy names the file, the card line and the n/a way out, verified by `packages/doctrina-cli/test/o-gate-de-docs-nomeia-o-arquivo.test.js`
118. the close's validate counts other specs' warnings in one line, verified by `packages/doctrina-cli/test/o-validate-do-close-separa-o-alheio.test.js`
119. the structure's ok says it is only the structure, verified by `packages/doctrina-cli/test/o-check-diz-de-que-e-o-ok.test.js`
120. [verified] a close stopped at an unchecked task also names the coverage refusal, the coverage message says only planned defers a proof, and the check's structure line says it is the structure's — verified by `packages/doctrina-cli/test/o-close-diz-tudo-o-que-o-check-diz.test.js`
121. [verified] the coverage refusal names the Implementation the spec reads and says a bare planned defers nothing — verified by `packages/doctrina-cli/test/o-coverage-diz-o-que-leu.test.js`
122. [verified] an empty tasks.md fails change check and is not called done — verified by `packages/doctrina-cli/test/a-change-nasce-preenchida.test.js`
123. [verified] A [verified] criterion citing `BodyTests.cs` under a `Core.Tests` project is covered and is runnable evidence, and one citing Contest.cs, Latest.cs or TestData.cs is still verified by no test — verified by `packages/doctrina-cli/test/coverage-reconhece-testes-dotnet.test.js`.

## Out of scope for this spec

- The structural gate: what `doctrina validate` refuses, and the grammar
  of the `.doctrina/` tree it enforces (covered by the `structure` spec).
- Context assembly and the read-only commands that render project state —
  `context`, `search`, `show`, `status`, `prime`, `handoff`, `report`,
  `why` (covered by the `insight` spec).
- The command surface, exit-code conventions, and scaffolding/workflow
  commands (covered by the `cli` spec).
- The content of `verify.json` checks — those are project-declared, not
  framework-defined.
- Semantic fidelity judgement of any artifact (ADR 0005).
- The runtime surface a contract declares and the checks that hold it (`contract check`, the runtime step) — covered by the `runtime-surface` capability spec.
