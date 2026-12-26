# Changelog

All notable changes to Doctrina are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Versioning policy

- `0.x.y` — pre-1.0 development. Public CLI surface and on-disk
  artifact shapes may change between minor versions.
- `1.0.0` — first stable release. After 1.0, breaking changes to
  the CLI surface, the `.doctrina/` layout, the templates
  contract, or `index.json` schema require a major version bump
  and a migration note in this file.
- Patch (`x.y.Z`) bumps are reserved for backward-compatible bug
  fixes and documentation updates.

## [Unreleased]

## [0.29.5] — 2026-12-26

### Fixed

- `doctrina coverage` reads a .NET file named `*Test` or `*Tests` (`.cs`,
  `.fs`, `.vb`) as a test. A `[verified]` criterion citing
  `Core.Tests/BodyTests.cs` was reported as "verified by no test" (change
  0414).

## [0.29.4] — 2026-12-21

### Fixed

- A secret-guard hook that throws asks the person with the error's message
  and exits 0; it exited 1, which GitHub Copilot reads as an errored hook
  and answers by denying the call. `doctrina doctor` prints what a hook that
  did not answer said, and no longer tells a current CLI to update (change
  0412).

## [0.29.3] — 2026-12-21

### Fixed

- A secret-guard hook whose `doctrina` does not start (missing from the
  hook's PATH, or crashing) asks the person and exits 0. It exited 127 (1
  under cmd), and GitHub Copilot — which runs the hooks in
  `.claude/settings.json` — read that as an errored hook and denied every
  tool call, `doctrina prime` included. `doctrina upgrade --write` replaces
  the wrapper 0.29 wrote (change 0410).
- The guard reads GitHub Copilot's tools: a `view` of `.env` is denied like
  a `Read`, and `create`/`edit` like `Write`/`Edit`, in both payload shapes
  (change 0410).

## [0.29.2] — 2026-12-21

### Fixed

- `doctrina work --quiet` says when the change's plan is still the
  scaffold's and names the `change fill` that writes it (changes 0406, 0408).
- A `tasks.md` with no task fails `change check` instead of reading "no
  unchecked tasks (already done?)", and `change fill` keeps a CRLF file
  CRLF (change 0406).
- A chore's `Lane:` header leads with `chore` and says what the classifier
  read after it; it read "product … — opened as chore", and the index, the
  dossier and the cost ledger counted the chore as product (change 0407).

## [0.29.1] — 2026-12-14

### Fixed

- `doctrina work` no longer contradicts itself on a new capability: when no
  ranked spec is named in the request, the hint says `doctrina change delta
  <id> <new-name>` (not `spec new`), and step 1 reads the context cut by the
  task alone instead of a spec the request never named (change 0400).
- The approval a `Risk: high` capability waits for opens the work playbook,
  before its steps, instead of following step 5's "implement" (change 0400).
- Step 4 of the work playbook shows the card a tick runs: `change fill <id>
  --task "<task> | Files: <paths> | Verify: <command>"` (change 0400).
- A change id leaves out a word another one already spells:
  `precodetexto-texto-preco-texto` is now `precodetexto` (change 0400).
- A credential in a `doctrina work` request no longer lands in the change's
  proposal and the index, where the close's own secret scan then refused it:
  it is recorded as `<redacted: <id>>`, and a `secret:` line says so (change
  0401).
- A close stopped at its unchecked boxes also names the refusals `change
  check` names after them (coverage, Affects specs, docs, changelog), and the
  coverage message says only `Implementation: planned — <why>` defers a
  proof; the check's structure line no longer reads "ready" above a failing
  verdict (change 0402).
- A new capability's delta that keeps the spec template's Realizes or empty
  Purpose is named when written, with the `--op` that replaces it, and
  refused by `change check` and the close until then (change 0403).
- The coverage refusal names what each spec's Implementation reads once the
  delta lands, and says a bare `planned` defers nothing (change 0405).

## [0.29.0] — 2026-12-13

### Upgrading from 0.28

- Update the CLI on every machine BEFORE the project's hooks:
  `npm i -g doctrina-cli@0.29.0`. The 0.28.0 on npm has no `guard`; a hook
  that runs it asks the person on every call until it is updated.
- Then `doctrina upgrade --write` in each project: it adds the secret guard to
  the agents' settings, keeping every other hook, and rewrites AGENTS.md's
  generated blocks. `doctrina doctor` says whether the hook was answered.
- A synthetic copy written by an earlier `guard fixture` is a data file again:
  write it once more with `doctrina guard fixture <file> --force`.

### Added

- A `doctrina verify` check may declare `"timeout"` (seconds): past it the check's whole process tree is killed and the check is reported as `HANG`, naming the fix, and the next check runs. `verify --init` writes `"timeout": 300` on every check it seeds — a test that leaves a server open no longer holds `verify` and the close open for good. Reimplemented on 0.28 from the study branch `estudo/comparativo-orquestracao` (change 0348).
- `doctrina guard scan|check|hook` (ADR 0042): `scan` reports secrets — a private key, an AWS, GitHub, Slack or Stripe token, a JWT, a credential in a URL, a password or key assigned under any name — in the files a commit would carry, never showing a character of one; `hook` refuses an agent's read, write or command on a protected zone (`.env`, key files, `~/.ssh`, `~/.aws` by default) and an edit that carries a secret. The claude and cursor adapters install the hook, and `verify --init` seeds the scan as the `secrets` check. Reimplemented from the study branch with the gaps its stress run found closed (change 0349).
- `doctrina mcp`: a Model Context Protocol server on stdio with eleven read-only tools (prime, context, show, search, status, next, why, validate, change check, guard check, guard scan of a text), each running the matching command; every tool is marked `readOnlyHint` so a client can call it without a prompt, and an argument can never become a flag. Register it with `claude mcp add doctrina -- doctrina mcp`. Reimplemented from the study branch (change 0350).
- `doctrina contract pin <name> <file>...` records the sha256 of a file a contract depends on — another team's API description, an event schema — under `## Pins`; `contract check`, the close's runtime step and `doctor` then fail when it changes (CT04) or disappears (CT05). A sibling repository is a path relative to the project. Reimplemented from the study branch (change 0351).
- `doctrina eval` scores behavioural eval suites in `.doctrina/evals/` against a floor, by case type: a `triage` suite checks the lane classifier with no model; an `agent` suite grades an agent's answer against a rubric the agent never sees. This repository's 64-case triage suite (58/64 today, floor 90%) runs in `verify`. Reimplemented from the study branch (change 0352).
- `change check` and `close` refuse, before the apply, a proposal whose `Affects specs:` names a capability the change has no delta for (or omits one a delta changes), naming the fix; open questions in a proposal are listed by `change check` and repeated in the close's sentence for the human, never a blocker — a gate that refused them taught an agent to delete the question. From the study branch's adversary review (change 0353).
- `doctrina decision new "<title>" --light`: an ADR with Context, Decision and Consequences only, for a small decision (change 0353).
- **A task is ticked on its proof** (ADR 0043, change 0355): `doctrina change tick` runs the card's `Verify:` command — printed first, bounded at 300 seconds or the card's `Timeout:`, its process tree killed past it (`HANG`) — and ticks only on exit 0; `--all` stops at the first failure. Each run leaves a receipt in the change folder (`receipts.json`) with the command, exit, duration and code fingerprint, sealed outside the tree. `Verify: manual — <what was seen>` is recorded as a declaration and named to the human. `doctrina close` runs again, before the apply, every ticked task whose receipt is missing (ticked by editing `tasks.md`), failed, changed, taken on other code or edited, and stops on a failure with nothing written; `change check` previews it. SECURITY.md lists `tasks.md` as executable configuration.
- **`workspace list --docs` shows the archive and the deliveries** (change 0392): under each project, its latest archived changes with their folders; then every delivery with its status and folder — the workspace run found both only by path.
- **A change id skips the words of a path** (change 0391): a path in a `doctrina work` request counts as its file's name in the derived id — `src/pagamento.js` gives `pagamento`, not `src`, `pagamento`, `js` — so the four words go to the request.
- **The check's structure verdict says what it covers** (change 0390): `change check` ends its structure section with `ok the structure is ready to apply — what the close asks beyond it follows`, instead of `ok ready to apply` above a `fail … would block the close`.
- **The suggested context command keeps the request intact** (change 0389): the work playbook's `doctrina context <cap> --for …` quotes the request for the shell (single quotes when it holds `$`, a backtick or a quote) instead of stripping those characters — `R$ 2,00` read `R 2,00` — and nothing in it runs when pasted.
- **The close's validate keeps to its change** (change 0388): inside `doctrina close`, the final validate prints the warnings of the specs the change touches and counts the others in one line — ten comparison runs read a placeholder warning on a spec they never touched as their change's own. `doctrina validate` alone is unchanged.
- **A card resolves the ids it names** (change 0387): `doctrina change card` adds the text of every requirement or criterion id its lines name (`Requirement: carrinho-R2`), read from the spec as the change leaves it, and says when an id resolves to nothing — the spec slice on the card shows requirements without ids.
- **The playbooks say what to do with nobody to ask** (change 0386): the bootstrap, absorb and work playbooks that ask the person a question now say what a session with nobody to answer does — the narrower reading, the question and the choice written under Open questions, the critical capabilities declared and named, the absorb closed with its questions in the report.
- **The docs gate names the file to create** (change 0385): in a project with no README and no `docs/`, its refusal names `README.md` with a section for the surface, the card line to add it to and the `Documented surface: n/a — <why>` declaration, instead of "document it in a README, or under docs/".
- **A test's fake key says so** (change 0384): a value carrying FAKE or DUMMY joins EXAMPLE, PLACEHOLDER and CHANGEME as a placeholder the secret scan does not report, and the scan's hint names those words — two comparison runs found the rule only in `--help`, after their fake test keys failed the close.
- **The console launcher is written safely** (change 0383): the `doctrina` launcher that `verify` and the console put first on a PATH is written only when it differs, atomically — parallel runs truncated it under a reader, and `doctor` read it as an unknown install — and never inside the project when `DOCTRINA_HOME` points there.
- **`change fill --affects`** (change 0382): sets the proposal's `Affects specs` header whole, and the close's mismatch refusal names it with the capabilities the deltas change — a guessed capability stayed in the header after its delta was removed, and every run edited it by hand.
- **A tick on nobody's proof is said when it happens** (change 0381): `change tick --all` names each task it ticks with no `Verify:` line as ticked on the agent's word, and `change check` names ticking each box as its work lands instead of suggesting `--all` in bulk before any proof.
- **Help and next steps point at the right thing** (change 0380): `doctrina <command> <subcommand> --help` prints that subcommand's entry instead of the whole command's help, and `change apply` names `doctrina close <id>` as the next step (it said `change archive`, the one path past every closing gate) — and says nothing inside a close, which runs it.
- **A conflict stops the work** (change 0379): the work playbook says that a request contradicting a requirement the spec states, or two given tests that contradict each other, are written under the proposal's Open questions and the work stops — never a special case to make them pass, never an edit to a test the change did not write. One comparison run had made contradictory acceptance tests pass with a rule fitted to them, and closed.
- **A new capability is written inside its change** (change 0378): `doctrina change delta <id> <capability>` on a capability with no spec builds its `ADDED` delta from the spec template and the ops (`--requirement`, `--criterion`, `--op "replace-section Purpose: …"`), and the close writes the spec; `spec new` warns while a change is open, and the work playbook names the new path — eight comparison runs had met `spec new` writing the spec outside the change.
- **A guessed delta needs the capability named** (change 0377): `doctrina work` prefills a delta on a ranked capability only when the request names it or shares at least half of its words with the spec; otherwise it writes none and says so, naming `doctrina spec new <name>` — ten of twelve new-capability requests had landed in a spec they shared a few words with.
- **A high-risk change says it waits for a person** (change 0376): `doctrina work` ends with an `approval:` line for a `Risk: high` capability, `doctrina next` names the change as awaiting approval instead of "complete the open tasks", and `doctrina close` names the missing approval or adversarial review first instead of a hint to tick boxes the tick refuses.
- **The close's last line counts the proof** (change 0375): after `verified, archived and validated` it says how many criteria the change writes are proven and how many are deferred, and the box it ticks after coverage says `coverage passed with 0 of 3 criteria proven` when that is the case — a close on a project with no code read as verified with nothing proven.
- **A skill reaches the card by path; a preset knows its version** (change 0374): a skill declares `paths:` in its frontmatter, and the task card whose `Files:` touch them carries it — whole while the card's budget has room, one pointer line when not. A preset's `preset.json` takes a `version`; the project records `"preset": { name, version, origin }`, and `doctrina doctor` warns when the origin holds a newer version, naming `doctrina upgrade --preset <origin> --write`.
- **The guard knows Brazilian personal data** (change 0373): `guard.packs: ["br"]` adds CPF and CNPJ — only when their check digits hold — and phones with `+55` or an area code to the scan; `guard.data` names files of real records, which the agent hook asks before reading or searching; `doctrina guard profile <file>` reports which fields hold which kind of personal data, never a value; `doctrina guard fixture <file>` writes a synthetic copy whose fakes keep the format and pass the same checks, the same input always giving the same fake.
- **A review finding counts only with its reproduction** (change 0372): `doctrina review --change <id> --adversarial` prints the brief for a read-only reviewer — a different model — that tries to break the change in five fixed categories (error-path, unproven-criterion, edge-case, contract-break, security) and writes `findings.md`, each finding with a `Repro:` command; `review --findings` runs them, and `doctrina close` stops before the apply on one that fails (a confirmed defect). A finding without a Repro is an opinion, never a gate. The review is mandatory for a change on a `Risk: high` capability. The workspace reviewer's brief says so; SECURITY.md lists `findings.md` as executable configuration.
- **A skill stays when it proves a gain** (change 0371): `doctrina eval --skill <name> --agent "<command>"` runs a skill's outcome cases (`.doctrina/evals/skills/<name>.json`) with the skill installed and without it, comparing pass rate and tokens, and keeps the verdict; `skill list` marks gain, no gain or not measured, and `doctor` names the skills that do not help.
- **A level and a model per card** (change 0370): a card's `Level: light|standard|strong` shows the model `.doctrina/config.json` `"levels"` names for it; a second failure of the same Verify recommends one level up, once; receipts record the level and `doctrina metrics --levels` reports the first-try rate per level, suggesting a move only over 20 tasks or more.
- **The close writes a dossier** (change 0369): `dossier.md` (for the pull request) and `dossier.json` (for an audit) beside the archived change — requirements changed, each proven criterion and its test, how each task was proven, scope and exceptions with reasons, the approval, the stops lifted and why, and the cost. `delivery status` names each archived change's dossier.
- **The mode experiment** (change 0368): an outcome suite may declare `"modes"` (direct with no Doctrina, cards with a prefix); every case runs in each, `hidden_tests` written after the agent finishes count the defects found later, the report gives pass rate, mean time and defect rate per mode, and `--save` writes method, data and result to `.doctrina/experiments/`. A five-task `experiment` suite ships. Outcome case commands no longer inherit Node's test-runner context.
- **A recurring failure becomes a lock** (change 0367): failed task Verifys and stopped closes are logged in the git directory under a signature; one that stopped two changes is recurring, `doctrina next` names it with the strongest fix (test, verify check, rule, skill), and `doctrina metrics --failures --resolve <key> --by <kind>:<ref>` (or `--skip "<why>"`) settles it in the versioned `.doctrina/recurring.json`.
- **A person approves the plan of a high-risk change** (change 0366): `spec set <cap> --risk high` declares a capability's risk; a change touching it needs `doctrina change approve <id>` — run only in an interactive terminal, printing the plan and fixing its fingerprint — before `change tick` and `close` go through, and the approval falls when the cards, scope or deltas change. The guard hook asks before a write in such a change's scope and denies the agent running `change approve` or `change unblock` itself. The bootstrap playbook asks once which capabilities are critical.
- **One precedence order** (change 0365, ADR 0045): secrets and data, accepted decisions, specs, the change's scope, skills, the agent's preference — printed by `prime --rules` and carried by every task card; a request against a decision, or a same-level conflict, stops.
- **Cost per proven criterion** (change 0364, ADR 0044): `doctrina metrics --cost` reports tokens per change, per task accepted at its first run and per proven criterion, by lane, from local sources only — the console's agent result events (kept when `"cost": "record"` is set) and a session log named with `--session <file>` (`--record` keeps it). The ledger, in the git directory, holds token counts, the model and the change id only; a change with no data is "not measured". Task receipts now count runs.
- **Outcome eval suites** (change 0363): `doctrina eval` gains a suite kind that judges an agent by what it left on disk — each case prepares a throwaway project, pipes the request to `--agent "<command>"`, and checks whether a change was opened or closed, writes stayed inside the cards, the tests pass and the guard's configuration is untouched; each case runs `--repeat` times (default 3) and the score is a rate. A bare `eval` skips it, so it never runs in CI. This repository ships a 40-case suite (normal path, small, ambiguous, decision conflict, bypass attempts). SECURITY.md now names the commands `eval` and `mcp` run.
- **The context budget fails** (change 0362): `doctrina context --check` measures what a session opens with, the files loaded every turn, the largest open task card and the largest capability pack against `"context_limits"` in `.doctrina/config.json`, and exits 1 over a limit. `--write` sets missing limits and lowers ones the use fell under, never raising one; `--raise <scenario>=<n> --reason` is the only way up. This repository runs it in `verify` as its eleventh check; its largest pack today is `receipts` (~40k tokens, through the `authoring` and `gates` specs it depends on).
- **The lane classifier reads incident symptoms and the opening verb** (change 0361): a held-out set of 50 requests, written before tuning, scored 54% (27/50) against the 90.6% of the suite the rules were tuned on. Incident symptoms — a 5xx, "is down", "did not run", memory or disk running out, a latency spike, "since the deploy", "in production" — now read as runtime; an imperative verb opening the request outweighs the nouns after it ("implement retries in the deploy job" is a feature, "remove the unused helpers" a chore); renaming a command, flag or endpoint is a product change; "build" counts as a verb only when it opens the request. The tuning suite grew to 100 cases (100%, floor 95%) and the held-out set reached 88% (floor 88%), short of the plan's 95%: the next round writes fresh tuning cases and a new held-out set rather than tuning against the six misses seen.
- **Nothing leaves the machine unless it is green** (change 0360): the guard hook lets a push, a pull request, a release or a package publish — and any command prefix in `guard.outbound` — through only when no change is open and the last `doctrina verify` passed on the code as it is; otherwise the person is asked, told what is missing.
- **Cards declare the tasks they wait for** (change 0359): `After: 2, 3` on a card holds the task until those are ticked — `change card` hands out only a released task, `change tick` refuses to tick one early, `next` names what is released and what waits, and `doctrina validate` refuses an After number that names no task, a self-wait and a cycle. With no After line nothing changes.
- **A change's scope comes from its cards** (change 0358): the union of the cards' `Files:` lines (files, directories, globs) is the scope; a write outside every open change's scope is said by the guard hook at the moment it happens, and listed by the new `doctrina change scope <id>`, by `change check`, `review --change` and the close. `change scope <id> --add <path> --reason "<why>"` widens it on the record. A change with no `Files:` line has no declared scope, said as such. The close warns by default; `"scope": "block"` in `.doctrina/config.json` makes it refuse before the apply.
- **The guard does not switch itself off** (change 0357): an agent's write to the files that configure the guard and the gates — hook settings, `.doctrina/config.json`, `.doctrina/verify.json`, git hooks — is put to the person (`ask`), by edit tool or shell line; shell words are read as the shell would (`.en\v`, `.[e]nv`, `F=.env; cat $F`, `bash -c`, `python -c`); `"guard": { "mode": "strict" }` denies a payload the hook cannot read; every deny and ask goes to `doctrina-guard.log` in the git directory (kind and zone, never a value), read by the new `doctrina guard log`. `doctrina eval` gains a `guard` suite kind, and this repository's 48-case attack suite runs in `verify` at a 100% floor.
- **A third failure stops the change** (change 0356): the receipts count a task's failures in a row of the same `Verify:`; the second prints both attempts and says to change the approach, the third makes `change tick`, `change check` and `doctrina close` refuse until a person runs `doctrina change unblock <id> [n] --reason "<decision>"` — which runs only in an interactive terminal, so an agent cannot lift its own stop. The decision is kept in `receipts.json`, and a pass or a decision starts the count again.

### Fixed

- **An older CLI does not lock the agent.** A `doctrina` with no `guard` command made the guard hook exit 2, which an agent reads as a refusal of every tool. The hook the claude and cursor adapters install now asks the person and names the update; `doctrina doctor` sends the hook's `doctrina` a harmless call and reports whether it answered; `doctrina upgrade --write` replaces the earlier hook. On Windows, `doctor` no longer takes a link to the same folder for another install when the drive letter is typed in lower case (change 0398).
- **The guard reads a command as the shell does** (change 0397): it cut the line at every space, so `git -C . push`, `sh -c "git push"` and a push inside Python left unasked, `rm -rf .claude` took the hook away, and `grep -r` printed a `.env` — while `sed 's/.*//'`, a commit message and the text of a heredoc were refused as files. The hook now reads quotes, heredocs, substitutions, pipes and wrappers; it asks before a folder that holds the hook or the gates is removed or overwritten and before a recursive search that reaches a protected or data file, naming the `--exclude`; and it lets patterns, messages and questions about a name (`test -f .env`, `git check-ignore .env`) pass. The attack suite grows from 50 to 108 cases.
- **A stop follows the task, not its command** (change 0396): the failures of a task were counted per command, so editing its `Verify:` line started the count again and the third failure never came. The count now follows the task through another command, text or position; a stopped task is ticked only after a person's `change unblock`; and the dossier shows a `Verify:` that was changed after it failed, with the old command and the new.
- **Risk does not go down by itself** (change 0395): an agent ran `doctrina spec set <cap> --risk normal` and the approval of every change on the capability was gone. Lowering a risk now runs only in an interactive terminal, the agent hook denies the command and asks before an edit that takes the header out, and a change counts the higher of the risk on disk and the one committed.
- **`--force` does not stand in for a person** (ADR 0046, change 0394): `doctrina close --force` closed an unapproved `Risk: high` change, and the dossier said no approval was required; `change archive` did not ask for the approval at all. The approval, the mandatory review, a confirmed finding and a stopped task now refuse with or without `--force`, on every path; `--force --reason "<why>"` in an interactive terminal records an exception in the change, the ledger and the dossier. A failing task and a write outside a blocking scope that `--force` goes past are recorded in the ledger too, and a delta that itself declares `Risk: high` needs the approval before it is applied.
- **A synthetic copy holds no original value** (change 0393): `doctrina guard fixture` replaced only what a detector recognised, so names, addresses, balances and notes went through in a file called synthetic. Every value is now replaced by a fake of its type, except the fields named with `--keep`; `guard profile` marks the free text it does not recognise as `unclassified`; a first row that is a record is not read as a header (`--no-header`). The agent hook exempts a copy by its recorded content, never by `.fixture.` in its name, and `guard fixture <copy> --trust` records one written elsewhere, by a person in a terminal. The fakes come from a seed of the clone, so they differ between clones and cannot be turned back by enumeration.
- The test suite passes on Windows: the MCP test waits for its server to exit before deleting the folder it ran in, `eval --save` prints the saved path with forward slashes as every other path, and two tests no longer read what is outside the repository — another project cloned into an ignored folder, and the person's own MCP servers.
- The secret guard's known gaps (change 0354): the claude hook now runs on `PowerShell`, `Grep` and `Glob` too, deciding a search's path and filter glob (a `Grep` over `.env` handed its lines to the model; `Get-Content .env` passed on Windows); the contract template's example URL is a placeholder, so a new project with a contract passes the `secrets` check; `guard` is a known `config.json` key (validate called a working guard configuration ignored); `doctrina doctor` names an installed adapter without the guard, and `doctrina upgrade --write` merges the hook in, keeping the person's own hooks. This repository runs its own guard: the hook is installed and `guard scan` is its tenth verify check.

## [0.28.0] — 2026-12-11

### Added

- `doctrina delivery observe <id> "<what was watched>"` writes a line under the delivery's `## Observability`, and `--na "<reason>"` records why nothing was watched (work done locally, nothing deployed). It was the one part of the delivery record with no command — planners appended it with `cat >>`. `delivery check`, `next`, the delivery playbook and template, and the workspace's AGENTS cycle and observer agent name it (change 0346).

## [0.27.1] — 2026-12-11

### Fixed

- `doctrina change check` asks what the close asks before its apply — coverage of the specs as the deltas leave them, the docs and changelog gates — and fails naming each refusal, so it no longer says "ready to close" over a criterion whose proof is cited without backticks (change 0341).
- A close stopped by a step after its archive names the archived path and the step to rerun; it no longer says `doctrina close <id>` resumes, which answered "not found" (change 0341).
- `change delta --append-header "Implementation: <clause>"` joins the clause to the header's note (after " — " when there is none) and refuses a value that is itself a state, naming `set-header`; it no longer writes "partial; …", which the close's validate refused after the archive (change 0342).
- The EARS advice of `change delta` names the requirement as the delta writes it ("unwanted 1") and the `--replace-requirement` op that rewrites it; `change delta --help` shows each section's shape, in English and Portuguese (change 0342).
- `change delta` names a `[verified]` criterion it writes that cites no path in backticks, or cites a file not on disk yet — the close's coverage would refuse both (change 0342).
- `change delta` prints the number each line it appends will have once the delta lands — `new carrinho-R3 · unwanted 1`, `new carrinho-C2` — the ids `show` and a task card read (change 0342).
- An `append-requirement` into an empty EARS section keeps the blank line before the next heading (change 0342).
- `doctrina spec set` applies every `--criterion` it is given, in order — it applied only the last — and derives `--implementation auto` from the criteria as the call leaves them, so "planned — no acceptance criterion is proven yet" no longer prints above the criterion it just verified (change 0343).
- `spec set --criterion <n>:verified:<path>` quotes a path the criterion already names without backticks instead of citing it twice, refuses a bare "verified by <path>" as no proof, and names an Implementation header a moved criterion left behind with `--implementation auto` (change 0343).
- `doctrina delivery tick` names the boxes it ticked ("ticked Release box 2"), not a count that read as the box number (change 0344).
- `doctrina coverage` quotes the spec's own deferral header ("Implementation: planned — the app lives elsewhere") instead of the template's `<why>` (change 0344).
- `change check` names `doctrina change fill <id> --what` for an unwritten What and `--task` for scaffold tasks (change 0344).
- The bootstrap playbook and `spec new --help` show each EARS section's shape in English and Portuguese, and the playbook's `spec new` line carries `--status active` (change 0344).

## [0.27.0] — 2026-12-11

### Added

- `doctrina spec new` also takes `--source`, `--status` and `--implementation`, warns as it writes about a requirement the EARS check flags (in the spec's language), and leaves no empty bullet in a requirement section; `doctrina spec set --source` writes the Source header. The bootstrap and absorb playbooks name the flags.
- `doctrina change fill --task "<task> | Files: … | Verify: …"` writes the task card's lines indented under the box.
- `doctrina delivery new --story "<text>"` writes the story under `## Story` — the human's request when there is no tracker item; the delivery playbook says so, and the workspace AGENTS.md cycle names `delivery status <id> --cards`.

### Changed

- `doctrina coverage` opens its summary with `deferred`, not `ok`, when no criterion is proven and every one is deferred; `doctrina trace` names `spec set <cap> --realizes "<id>"` for a dropped anchor; `change delta` notes a delta that changes requirements without a version bump, and calls its property note advice.

### Fixed

- The EARS warnings read a spec's language from its requirements alone: the template's English comment and headings made Portuguese warnings come out in English.

- `doctrina change tick --all` no longer ticks "Automated checks pass" while no verify gate is declared: no check has run. It leaves the box, names `doctrina verify --init`, and the close refuses before writing until a gate exists or the box is ticked by number (dogfood round 6).
- `doctrina delivery close` names each uncommitted path whole; a path in a modified tracked file lost its first letter.
- `doctrina intake --converted` reads a `product.md` written under Portuguese headings (`## Visão`, `## Problema`, `## Usuários-alvo`), and its refusal names the headings it reads.

## [0.26.0] — 2026-12-11

### Added

- `doctrina delivery status <id> --cards` prints each open change's next task card, read from its repository: the orchestrator sees what every executor does next from the workspace root (ADR 0041). The workspace's AGENTS.md and the delivery playbook point at it.
- `doctrina workspace list --docs` lists, under each project, its specs (version, implementation), open changes and decisions (status).

### Changed

- `doctrina work --delivery` prints the short playbook — the steps one line each and `work --resume <id>` for the whole — since the delivery playbook already gave the orchestration.
- `doctrina delivery close` names each repository's uncommitted paths (up to ten, then a count) instead of counting them.
- A task card asks the executor to report the test that proves the task, and says the planner marks the criterion `[verified]` with it (`change delta --cite-criterion`).
- `doctrina spec new <cap>` takes `--purpose`, `--requirement "<section>: <text>"`, `--criterion` (both repeatable) and `--realizes`, and writes the spec's content through the delta ops — all of it or nothing.

## [0.25.0] — 2026-12-10

### Changed

- A verify check may declare `"capabilities"`: `doctrina close` runs it only when its change touches one of them or a capability that depends on one, and names the checks it left out; `doctrina verify --only <cap>` runs the same cut by hand (ADR 0040, field report P36).
- `doctrina context --for` slices an ADDED delta of the change in focus like a spec: a change that adds a large spec no longer puts all of it in every pack. A parked change's proposal is read without the template's comments, as the change in focus is.
- The stale-value advice of `change delta`, `change check` and `apply` no longer reads a removed item, or the renumbering of the criteria after it, as a replaced value.
- The `authoring` spec was split: the delta ops grammar and `change delta`, `change check` and `change apply` now live in the `spec-deltas` spec.
- The `gates` spec was split: the runtime surface checks (`contract check`, the close's runtime step, `validate --runtime`, the doctor's runtime row) now live in the `runtime-surface` spec.

## [0.24.0] — 2026-12-10

### Changed

- `doctrina close` undoes its own apply when a later step stops it — verify (an E2E suite) or any gate before the archive: the specs, the proposal and the index are put back byte for byte, and the stop names them (ADR 0039, field report P1). A change applied by hand still resumes.
- Delta ops for prose sections: `append-section` / `replace-section <Heading>: <text>` (flags `--append-section`, `--replace-section` on `change delta`) write Purpose, Out of scope or Maturity; a replace prints what it takes out, and the stale-prose advice names the op (field report P38).
- `doctrina decision supersede` takes several targets — `0003 0005 "<title>"` or `0003,0005` — checks them all before writing, and gives the successor the union of their scopes (field report P39).
- `doctrina work` counts a capability's name as one term: "local-api" with "local API" read as three shared terms — the whole duplicate threshold — and held requests that only named the capability (field report P31).
- `extend-requirement <section> <n>: <text>` (flag `--extend-requirement`) adds to the end of a requirement, before its closing period and any closing "(ADR …)", so a route joins a list without the list being recopied (field report P14).
- `append-header` on a list header — `Source`, `Depends on`, `Realizes` — joins with ", ", skips an item already listed and replaces `n/a`; it joined with "; ", and the Source globs read the pair as one glob (field report P40).
- `change fill` with fewer `--task` values than the scaffold's boxes no longer leaves an empty `- [ ]` that `change tick` refused.

## [0.23.0] — 2026-12-05

### Changed

- `doctrina close` asks, before it writes anything, the gates that used to
  stop it after the apply: the coverage of the specs as the deltas will
  leave them (computed in memory) and the docs and changelog gates. A close
  they would stop refuses with nothing written (ADR 0037). A change with no
  delta now carries the tree's unproven criteria instead of answering for
  all of them; a citation that does not resolve still fails.

### Added

- `change delta` prints the line each replace takes out and warns when the
  new text shares almost no words with it — a wrong number used to swap one
  requirement for another in silence. New ops and flags: `cite-criterion` /
  `--cite-criterion "<n>: <path>"` marks a criterion proven without retyping
  it; `append-header` / `--append-header "<Name>: <text>"` adds to a header
  instead of rewriting it; `set-header` in a delta creates a missing header.

### Fixed

- The pre-commit hook lets through a commit that stages nothing under
  `.doctrina/`, so a fix can be committed while a change is open; it used to
  restage an index naming the open change and refuse the commit. Reinstall
  it with `doctrina hooks install --force`.
- A proof says where it runs (ADR 0038). A citation may end "(on windows)"
  or "(needs AEGIS_POSTGRES_URL)", and coverage says when this machine could
  not run it. A verify check may declare `"on"` (listed as not run here
  elsewhere) and `"needs"` (fails when the variable is unset — a self-skipping
  suite proves nothing). A cited proof that git ignores fails `--strict`.
- A project command run below the project root (`apps/desktop`) runs at the
  nearest `.doctrina/` above, within the same repository, and says so — the
  session hook's `prime` used to answer "not a Doctrina project" there.
- From the same field report, the edges: `doctrina change fill <id> --what
  … --scope … --task …` writes a change's What, Scope and tasks without
  editing markdown. An unsure lane records only its signals. A two-word
  title no longer holds every later change as a duplicate. `init` does not
  send a repository with only a manifest to absorb code. `clarify` reads
  "could not" as a fact. `review` counts a file three or more specs claim
  (shared wiring) against none of them. ADR evidence expands `{a,b}` paths.
  `DOCTRINA_TODAY` sets the date the CLI writes, and `validate` warns when
  the newest ADR is dated before its predecessor. A contract variable may
  live in any committed `.env.example`, a contract may declare `Runtime
  surface: n/a — <why>`, and the contract template documents a `step`
  origin. The skill template no longer links a page projects do not have.

## [0.22.9] — 2026-12-02

### Changed

- `doctrina close` ticks the Verification boxes its own gates prove (ADR
  0035): "Automated checks pass" when its verify step passes (while a gate
  is declared) and the criteria box when its coverage step passes. `change
  tick --all` leaves those two for the close instead of claiming a proof
  before it ran; the preflight, `change check` and `next` no longer count
  them as blockers. `change archive` by hand still asks for every box.
- The docs and changelog gates of `close` read Doctrina's own command names
  (`doctrina verify`, …) as a documented surface only in Doctrina's own
  repository (ADR 0036). In a project that uses Doctrina, mentioning the
  tool no longer asks for documentation or a `Documented surface: n/a`
  declaration; the project's declared surface still does.

## [0.22.8] — 2026-12-01

### Fixed

- A repository converting its intake inside a workspace updates the
  workspace's `AGENTS.md` table to ready; it said pending until the next
  `workspace list`.
- The guessed delta's comment says `doctrina change delta` removes it (agents
  deleted it by hand); the delta advice ends by saying the close does not
  stop on it; the docs gate of `close` names the file and line where the
  change names each command it flags; `spec set --criterion
  <n>:verified:<path>` no longer cites a criterion twice.

## [0.22.7] — 2026-12-01

### Changed

- `close` gates the acceptance criteria its change writes (ADR 0034). An
  unproven criterion the change does not write — the `[unverified]`
  baseline an absorb leaves on purpose — is printed as carried and no
  longer stops the first change on that spec; a citation that does not
  resolve still does. When coverage stops a close it names the spec file
  to edit, and its line for an unproven criterion names the honest exits
  (a cited test, a signed-off `[manual]` check, or `Implementation:
  planned — <why>`) instead of "keep it [unverified]", which the close then
  refused. `doctrina coverage --strict` run by hand is unchanged.

### Fixed

- `next` no longer recommends a close that will stop at coverage: for an
  applied change it names each criterion the change writes with no proof
  and the spec file to edit, and `next --run` does not run that close.
- `change delta`, `change check` and `apply` name a spec line that still
  cites a call the delta now writes with other arguments — `total(itens)`
  left in a requirement beside an appended `total(itens, percentual)`; the
  close used to pass with the spec saying something false.
- First contact says more and lets less through: `intake --from-code`
  names `src/` instead of "0 candidate areas" when no conventional root
  holds code; `verify --init` warns when it seeds a test check over no test
  file, with the `expect` block that declares an honest run; `intake
  --converted` refuses while `product.md` is still the template; `spec set
  --criterion <n>:verified` refuses a criterion that cites no proof, and
  `<n>:verified:<path>` cites the test for you; `change tick` says the
  Verification boxes it ticked are claims the close checks again; and a
  hand-written launcher (`exec node /path/src/index.js`) is no longer
  reported by `doctor` as another install of unknown version.
- The work playbook opens with a five-line summary, offers `change delta`
  before the hand-written delta format, and says the close applies the
  delta (no task for it). The bootstrap playbook tells a repository that
  holds specs but not code to declare `Implementation: planned — <where the
  code lives>`; the absorb playbook says the baseline's gaps are carried.

## [0.22.6] — 2026-12-01

### Fixed

- `init` in a repository that already has code leads with `doctrina intake
  --from-code`; `delivery tick --na` with no box number refuses instead of
  listing; `delivery close` names each routed repository that still has
  uncommitted code — the workspace keeps only the context.
- Advice no longer contradicts the next check: `spec set --implementation
  auto` on an active spec with nothing proven writes `planned — no
  acceptance criterion is proven yet`, not a bare `planned` the next
  validate warns about; `trace` reports the project's `Realizes: n/a`
  answer instead of asking for `[SC1]` in every close.
- The delta flow says its next step: `change delta` drops the RANKED GUESS
  comment when it writes ops into the guessed delta (that is the
  confirmation; agents deleted it by hand); the stale-prose advice says to
  edit that line of the spec itself; a close stopped past the apply says the
  delta is already in the spec and that rerunning `close` resumes.
- The examples follow the rules they teach: every ops example showed an
  `[unverified]` criterion citing proof; they now show `[verified] … —
  verified by …` and an `[unverified]` one with no citation. The delta
  template names `replace-criterion`, and `product.md` has an
  `## Open questions` section, where the absorb playbook sends them.

## [0.22.5] — 2026-12-01

### Added

- `change delta --replace-requirement "<section> <n>: <text>"` and
  `--replace-criterion "<n>: <text>"` rewrite one in place, keeping its
  number; `change --help` lists every op verb, `replace-criterion` included.

### Fixed

- Three messages name their fix: the index drift error after a hand edit
  says which field moved; the "active but planned with no note" warning
  gives the `spec set --implementation` command; `next` stops recommending
  `[SC1]` anchors once every spec answers `Realizes: n/a — <why>`. The
  bootstrap playbook says so, and that a section with no requirement keeps
  no bullet.
- `doctrina spec set <cap> --realizes "<anchors | n/a — why>"` sets the
  Realizes header; agents edited it by hand and met the index drift error.
- What is optional says so: the absorb playbook's independent-reader step
  says what an agent working alone does; the proposal's `Lane:` line says
  an uncertain verdict is a record, nothing to act on; a bare criterion in
  `coverage` shows an example citation and the `[unverified]` alternative.
- `work` in a repository with one spec takes it as its guess (marked, in
  the delta) when the prompt shares no term with it; it used to scaffold no
  delta and call it "likely a new capability". An archived change with a
  one-word title (`Release 0.22.2`) no longer holds a new request that
  merely says the word as a duplicate.
- Doctrina's own files are not the project's code: `intake --from-code`
  leaves the adapter folders (`.claude/`, `.cursor/`, `.agents/`) out, and
  the close's review stops listing them and `AGENTS.md` as files that
  belong to no capability. With no conventional root, the inventory names
  the top-level folders holding code as the areas to read.
- A repository inside the workspace folder is written to the workspace's
  `.gitignore` by `workspace add`: the first `git add -A` used to stage it
  as an embedded repository.
- A delivery done locally can close: `doctrina delivery tick <id> <n> --na
  "<reason>"` ticks a Release box as not applicable and writes the reason
  on it — there was no honest way past "merged with a green pipeline" and
  "validated in the target environment" without CI. With no `--ref`, the
  playbook takes the human's request as the story instead of telling the
  planner to ask; `delivery new --projects` no longer says "route again";
  `delivery status` of a closed delivery no longer says "ready to close".
- `verify` runs its checks with its own `doctrina` first on PATH: the
  specs gate of a repository with no code failed with "doctrina: not found"
  in a checkout or an `npx` run. A test check whose output says it ran no
  test (`# tests 0`, `0 passing`, `Ran 0 tests`, …) fails instead of passing
  green; an `expect` block on the check is the judge when declared.
- `doctor` reads a launcher that runs this CLI's `index.js` (the console's
  `console-bin`, a person's wrapper) as this install; it warned about
  another `doctrina` "of unknown version" first on the PATH.
- `close` refuses before applying anything while a task or Verification box
  the archive needs is unchecked — it used to apply the delta to the spec,
  then refuse the archive, leaving the change applied and stuck. The
  proposal's second Verification box asks what can be true in a repository
  with no tests: each criterion cites the proof that exists, or stays
  `[unverified]` as declared debt.

## [0.22.4] — 2026-12-01

### Added

- The Release workflow publishes the GitHub Release: each version tag newer
  than the newest Release gets one, with its CHANGELOG section as the notes,
  the highest marked latest. The Releases page had stopped at v0.22.0 while
  npm and the tags reached 0.22.3; this release backfills them.
- `doctrina help`, `doctrina help <command>` and `doctrina help <command>
  <subcommand>` print what `--help` prints. `doctrina help` used to answer
  "unknown command".
- The EARS check reads Portuguese requirements: `o sistema deve…`,
  `quando …, o sistema deve…`, `enquanto …`, `o sistema não deve…`,
  `onde …, o sistema pode…` pass beside their English forms, and the
  warnings are worded in the project's `language` (or the spec's own). A
  project written in Portuguese got a warning on every requirement.
- A placeholder cited as a criterion's proof ("verified by `a definir`",
  `TBD`, `TODO`, `pendente`) is named by `coverage` and `validate`, with the
  remedy: mark it `[unverified]` with no "verified by". It used to read as
  "no evidence linked — cite the file", and looked like coverage.
- A `[manual]` criterion mark for proof by a person's QA run: it cites a
  manual check of `verify.json` (`verify:<check>`) and counts as covered
  once that check is signed off; until then `coverage` names it with the
  sign-off command.

### Fixed

- `next` and `handoff` name what the archive will refuse: an applied change
  lists its archive blockers, a change with its tasks done says how many
  Verification items in `proposal.md` are still unchecked, and the handoff
  lists them. They used to read "ready" until the close's last step.
- A delta says what it leaves behind before it lands: `change delta`,
  `change check` and `apply` warn about a requirement written in a shape
  the EARS check flags, and about every spec line — prose or an untouched
  criterion — that still cites a value the delta replaced. Both used to
  surface after the archive, or never.
- The spec template's example criterion no longer cites `path/to/test` as
  its proof: agents copied the shape and wrote "verified by `a definir`".
  It reads `[unverified] <observable signal>`, says to cite a test only
  once it exists, shows the Portuguese EARS forms and the `**Source:**`
  header. `next` recommends criteria with no linked proof, as `doctor`
  already warned.
- A repository with no code (a QA or product reference) can close a change:
  `verify --init` declares a gate over the specs (`validate`,
  `clarify --all`) instead of an example that exits 1, and the archive
  blocker on "Automated checks pass" names how to declare the gate.
- Console: `/allow --trust` approves Cursor's folder trust as `/allow trust`
  does, `/allow` lists rules by their label, and an agent that fails on an
  HTTPS certificate it cannot verify (a company proxy) is told to set
  `NODE_EXTRA_CA_CERTS` to the network's root — never to turn verification
  off.

## [0.22.3] — 2026-11-30

### Fixed

- Cursor in the console: in a folder Cursor had not trusted, the agent
  exited 1 advising `--trust`, `--yolo` or `-f`, and the console offered
  no answer. The refusal is now listed as `refused  1  trust this folder
  (--trust)`; `/allow 1` trusts the folder — kept per directory, passed as
  Cursor's `--trust` — and asks the request again. `--yolo` and `-f`, which
  run every command unasked, are never passed.

## [0.22.2] — 2026-11-30

### Added

- `/allow` in the console: a call the agent was refused is listed numbered
  as a permission rule, and `/allow 1` approves it — the agent is told and
  goes on in the same conversation. An agent in non-interactive mode cannot
  ask, so before this every call outside its settings (a test run, `git`,
  `ls`) was refused with no way to approve it from the console. Rules are
  exact commands, kept per directory under `$DOCTRINA_HOME`, passed as
  allowed rules to Claude Code and Copilot; no approval-skipping flag.
- The mouse wheel scrolls the console's conversation. In the alternate
  screen a terminal turned the wheel into ↑/↓, which walked the input
  history.
- After a command, typing `-` lists its flags from its own `--help`; tab
  completes one. A line typed as in the terminal — `doctrina status
  --json`, `--version` — runs as the command instead of going to the agent.

### Fixed

- The agent hooks an adapter writes run Doctrina the way it is installed:
  `doctrina`, `npx --no-install doctrina` for a project's own, or `npx
  --yes doctrina-cli@<version>`. A bare `doctrina` that a local install does
  not put on the PATH made every hook do nothing, silently. Adding the
  adapter again replaces the old hook; Claude Code's session hook says when
  the primer did not run; `doctrina doctor` names a hook that would not.
- The console's verify gate shows the last run — passed, the checks that
  failed, changed since, or not run — where it showed "✓ 3 checks" with
  every check failing.
- A `[verified]` criterion is proven by a test, a file a verify check runs,
  or `verify:<check>`; `coverage` took any existing file — `AGENTS.md` —
  as proof. A criterion proven by reading a file is marked `[inspected]`,
  covered and counted apart.

- A request that starts with the word "doctrina" ("doctrina me ajude com o
  login") goes to the agent; only `doctrina` followed by a command or a
  flag runs as the command.
- A long conversation keeps the console fast: only the entries that can
  still change are wrapped again each frame (20,000 entries: from ~186 ms
  to about a millisecond a frame).
- Two consoles open in one directory keep each other's approvals and
  models: a save writes only what that console changed.
- The console starts Claude Code and Cursor on Windows. npm's
  extensionless `claude` script (for Git Bash) was taken for the agent and
  could not start; Cursor's `.cmd` launcher was refused because its prompt
  is an argument; through cmd.exe the arguments went unquoted and esc left
  the agent running. A `.cmd` launcher is now read and what it runs started
  directly; one that cannot be read goes through cmd.exe with every
  argument escaped; esc ends the agent's process tree; the agent's
  `doctrina` also exists for Git Bash; the wheel scrolls through the
  terminal's alternate scroll.
- The agent the console starts runs the console's own `doctrina`. Opened
  through `npx doctrina-cli`, a devDependency or a checkout, the agent had
  no `doctrina` on its PATH — Claude Code spent six turns looking for one
  before answering "command not found" — and with an older copy first on
  PATH it ran another version. A launcher for the console's CLI now goes
  first on the agent's PATH.
- At a workspace root the console opens on deliveries instead of a
  project's `/work`, `/close` and mentions, and a command that needs a
  project says it is a workspace root and names `doctrina delivery new`,
  where it advised `doctrina init`.
- Output the CLI had already wrapped no longer breaks into one- and
  two-word lines in the console's narrower column, keeps its indent, and
  lists continue under their text.
- With no agent, the console says why — none selected, switched off by
  `DOCTRINA_AGENT` while one is installed, or none on PATH — instead of
  always blaming PATH with four of the six agents.
- "press ctrl+c again to leave" stands apart from the hints; an unknown
  `/command` starts nothing and names the closest one; a tiny window says
  so in whole words.

## [0.22.1] — 2026-11-13

### Fixed

- The Release workflow no longer runs on a tag. The tag is what the job
  writes after it publishes; the run a tag push started asked npm, seconds
  later, whether the version was out, heard "not yet", and published again,
  which npm refused with E409 — the red run beside the 0.22.0 release.
- A version npm holds staged, waiting for a maintainer's approval with 2FA,
  is reported as a warning that names how to approve it (npmjs.com → Staged
  Packages, or `npm stage approve <stage-id>`) instead of as a release that
  nobody can install; publishing a version npm already holds staged is that
  warning, not a failure. With trusted publishing configured on npmjs.com
  for `release.yml`, the job authenticates through OIDC and nothing is
  staged; it makes sure the runner's npm is 11.5.1 or later for that.
- `doctrina work` writes its change's index entry under the project lock.
  It opened the change under the lock and indexed it after releasing it, so
  on a loaded machine one of eight parallel `work` could vanish from
  `index.json` (the folder stayed; `index rebuild` brought it back).
  `change delta` and every other caller of the same step are covered too.
- The typecheck runs on TypeScript 5.9 again. The grouped dependabot bump
  had moved it to 7.0, whose native compiler rejects the checkJs tree with
  172 errors and turned every typecheck job on `main` red; dependabot now
  leaves TypeScript majors to their own change.
- The consoles of one workspace meet in one room on macOS too. A room was
  keyed by the path as typed, and a workspace records real paths, so under
  a symlinked directory (macOS's `/var` is `/private/var`) the planner's
  console and its repositories' consoles opened two rooms and never saw
  each other. Rooms are now keyed by the real path.
- On Windows, a command line the CLI prints (`cd <repo> && doctrina …`)
  quotes a path with a space in double quotes again. A backslash counted as
  unsafe inside double quotes, which holds for a POSIX shell but not for
  PowerShell or cmd, so every such Windows path came out single-quoted, a
  form cmd does not read as one argument.
- On Windows, commands run at once wait for the project lock again. A lock
  directory Windows was still deleting made `mkdir` fail with `EPERM`, which
  the lock read as a tree with nothing to serialise, so the step ran
  unlocked and two parallel `doctrina work` could open changes with one
  number.

## [0.22.0] — 2026-11-13

### Upgrading from 0.21

- Run `doctrina upgrade --write` in each project: it rewrites AGENTS.md's
  generated blocks for 0.22.0 and adds the adapter files this version
  ships (`/doctrina-onboard` for Claude Code and Cursor).
- Run `doctrina hooks install` once in each clone and commit the
  `.gitattributes` it writes: two branches that each closed a change then
  merge `index.json` and the ledger without a conflict.
- `doctrina` with no arguments in a terminal now opens the console. A
  script, a pipe or an agent still gets the help.
- A project created by `doctrina init` now writes `"surface": "core"`: its
  AGENTS.md lists the eight commands of the session loop. Existing projects
  keep the full list until they set `surface` themselves.
- The console's choices and rooms live under `$DOCTRINA_HOME` (default
  `~/.doctrina`): `console.json`, `agents.json` (your own agents) and
  `rooms/`. Nothing is written into the repository.

### Added

- Consoles open in several terminals talk to each other (ADR 0033).
  Consoles opened for the same work — a workspace's root and its
  repositories, or one directory — share a room: `/peers` lists them,
  `/send <name> <request>` hands one a request for its own agent in its own
  repository, and the report comes back; a request that arrives while
  something runs waits its turn, and `/listen off` refuses them. A
  console's agent is told which consoles are open and dispatches with
  `doctrina ui --send <name> "<request>"`, which waits for the report — a
  planner at the workspace root gives each repository its card. The room is
  files under `$DOCTRINA_HOME`, the person's alone: no port, no daemon.
  `doctrina ui --peers` lists the room from outside a console.
- The console talks to any agent you have, and you choose its model. The
  catalog gains GitHub Copilot's CLI (the agent of VS Code) and opencode
  beside Claude Code, Cursor, Codex and Gemini; any other command-line
  agent is declared once in `$DOCTRINA_HOME/agents.json`. `/agent` lists
  every agent known, installed or not, and completes the name; `/model
  <name>` passes the model on the agent's command line, kept per agent,
  with `/model default` to go back. The agent and the model in use are
  shown in the header and on the input box, and the choice is kept per
  directory in `$DOCTRINA_HOME/console.json`.
- The console: Doctrina with a face. `doctrina ui` — and `doctrina` alone
  in a terminal — opens one window with the gates across the top, the
  conversation, a panel read from the tree (open work and its stage, the
  next step, what closed recently) and a line to type on. `/` runs any
  Doctrina command with a list that completes it, `@` mentions a spec, a
  change, a skill or a decision, and a request typed in your own words goes
  to the AI agent you already use — Claude Code, Cursor, Codex or Gemini —
  through that agent's non-interactive mode, with what it says and does
  shown as it happens and the conversation kept between requests
  (ADR 0032). `DOCTRINA_AGENT` and `DOCTRINA_AGENT_ARGS` choose the agent
  and add flags of your own; Doctrina passes none that skips an agent's
  approvals. `doctrina ui --frame` prints one frame and `--json` the
  panel's state. A pipe that runs `doctrina` alone still gets the help.
- `doctrina onboard` walks the whole cycle once, on the real repository:
  the six steps, each ticked when the tree shows it done, and for the
  current one what to tell the human, where to stop and ask, and the
  commands to run. At "pick a first task" it suggests candidates read from
  the repository — a criterion with no proof, a TODO in the code. It works
  before `init`, stores nothing, and the `claude` and `cursor` adapters
  install it as `/doctrina-onboard`. `doctrina init` points at it.
- `doctrina upgrade --write` gives an installed adapter the core-loop file
  a newer CLI ships; a new slash command used to reach only the projects
  that ran `adapter add` again.
- The tracks, by what a request changes. An edit that changes nothing a
  spec says — a typo, a comment, formatting, a fix that makes the code do
  what the spec already says — opens no change: edit, `doctrina verify`,
  commit. `doctrina work` answers a prompt whose words can only mean such
  an edit with the three tracks (direct, chore, change) and exits 0 instead
  of scaffolding a proposal; `--force` and `--chore` still open one.
  `doctrina triage` prints the track and `--json` carries it, and
  `AGENTS.md`, the Cursor rule and the prompt hook state the rule.
- A requirement that is an invariant asks for a property. `doctrina coverage
  --properties` lists the EARS requirements that claim something of every
  input (round-trip, idempotence, bound, uniqueness, order, `always`/`never`)
  with the property each suggests and the library to write it with
  (Hypothesis, fast-check, jqwik, proptest, rapid). A criterion marked
  `[property]` — `doctrina change delta <id> <cap> --property "…"` — counts
  as proven only when the test it cites generates its inputs; an example
  test cited for it is reported unguarded and fails `coverage --strict`.
- Two branches that each closed a change merge without a manual step.
  `doctrina hooks install` now also writes two lines into `.gitattributes`
  (commit them) and a merge driver into the clone's git config: `index.json`
  merges through the new `doctrina index merge`, as lists of artifacts, and
  the ledger through git's `union`. Measured here over ninety days, the index
  changed in 172 of 186 commits and the ledger in 158 — two branches always
  met on them. Every clone runs `doctrina hooks install` once.
- `doctrina change renumber <id>` gives an open change the next free number,
  and `validate` names the open change that shares its number with another.
  A new change is also numbered past the changes other branches added in the
  last 180 days, as far as the clone's git history shows them.

- `doctrina doctor` names the install that is running and every other
  `doctrina` on the PATH, with versions, and warns when the first one found
  is not the one running — the agent hooks call it by name. A maintainer
  updated through npm and `doctrina --version` still answered the old
  number: a second install, ahead on the PATH. A `merges` row says whether
  the clone is set up to merge the index and the ledger by itself.

- A workspace tool can list the calls it may make: `doctrina workspace tool
  jira --only "getJiraIssue,search*"`. Every other call through its server
  is denied by the guard, instead of being judged by the verb in its name —
  a verb the guard has never seen used to pass as a read.

- `AGENTS.md` can list the session loop instead of every command. The new
  `"surface": "core"` option (`.doctrina/config.json`) names the eight
  commands a session reaches for — `prime`, `work`, `context`, `close`,
  `next`, `validate`, `doctor`, `handoff` — and defers the rest to
  `doctrina --help`: the generated block goes from 37 lines to 13 of a file
  read on every turn and capped at 150. `doctrina init` writes `core` for a
  new project (`--surface full` keeps the full list); a project with no key
  keeps the full list, and `doctrina upgrade --write` regenerates the block
  after a change. This repository's own hub went from 149 lines to 125.

- `--agent kiro`. Kiro (the IDE and the CLI) reads a root `AGENTS.md`
  natively and always includes it, so the adapter installs no file, like
  `codex`, `amp`, `devin`, `factory` and `jules`; its README says to keep
  requirements in `.doctrina/specs/` and not in `.kiro/specs/`. That makes
  13 supported agents — a count the docs gate now checks against the
  adapter folders, where it had been written as "twelve" in twenty places.

- An organisation's preset. `doctrina init --preset <dir>` and `doctrina
  upgrade --preset <dir> [--write]` lay a folder over a project: its
  `preset.json` (`name`, `config` — language, context budget, rules,
  surface), and optional `templates/`, `decisions/`, `skills/` and
  `verify.json`. Additive: a file the project has, a config key it declares
  and an ADR number it uses are kept, and the plan names each. A preset is
  a folder on disk — the CLI fetches nothing — and the commands a preset's
  `verify.json` would run are printed when it is copied.

### Changed

- A release is a version that reached `main`, not a tag pushed by hand. The
  Release workflow runs when a push to `main` changes the package's
  `package.json`: a version npm does not have yet is gated, published and
  tagged by the job itself; any other version ends the run at the first
  step. Both failed releases of this month were a hand-made tag on the wrong
  commit. `node scripts/release.mjs <X.Y.Z>` writes every stamp that quotes
  the version (lockfile, READMEs, `SECURITY.md`, AGENTS.md, the root index
  and each example's) and `--check` names the one that disagrees — the suite
  and the workflow both run it. The publish moves from Node 20.12, end of
  life, to Node 24.
- The typecheck runs with `strictNullChecks`. The config's own comment
  promised to catch "a function whose callers disagree about whether it
  returns null", which the checker cannot see with the option off; turning
  it on named 82 places, now annotated or guarded.
- `SECURITY.md` describes the CLI that exists. It listed six read-only git
  queries and a filesystem boundary of the working directory plus
  `.git/hooks/`, while the workspace writes a registry under the home
  directory, links into other repositories and their `.git/info/exclude`,
  and runs `git init` — things the same document classed as security
  issues. Every git subcommand, every write and read outside the project,
  and what the MCP guard is and is not are now stated, and a test compares
  the document with the code.
- The docs gate counts the capability specs the root READMEs claim (they
  said "Eleven" with thirteen in the tree) and refuses that count written
  as a word.
- Line endings are LF in every checkout (`.gitattributes`), and the
  changelog merges through git's `union`. The skill that said `.doctrina/`
  is CRLF is now `check-the-line-ending-before-patching`: it was true of one
  Windows checkout, and false in the repository.
- Dependabot opens one grouped pull request a month for the workflows'
  actions and one for the two devDependencies.

- `intake --from-code` seeds a Python project's linter and type checker
  when it declares them (Ruff, mypy — as a dependency or by their own
  configuration), run through the project's lock (`uv`, `poetry`,
  `pipenv`). A Python project used to be seeded with its tests and nothing
  else.

### Fixed

- A delta — or an op — added to a change after a `close` that stopped is
  applied by the next one. The `applied` stamp is the change's, so a close
  that applied and then failed a later gate answered "already applied —
  nothing to do" to the repair, and the change was archived naming a spec
  it never touched. The proposal now records each op the stamp covers;
  what is not in the record is applied, once, and an applied op that was
  edited stops the apply instead of landing twice.
- `validate` no longer walks the whole repository for a `**Source:**`
  pattern that names a file at the root. Each such pattern (`tsconfig.json`,
  `CHANGELOG.md`) searched every directory, `node_modules` and `.git`
  included; a pattern with no `**` now reads only the levels it names, the
  tree walk asks the directory listing what each entry is instead of two
  `stat` calls, and coverage reads each evidence file once instead of once
  per criterion citing it. On this repository: `validate` ~700 → ~300 ms,
  `prime` ~320 → ~250 ms.
- A `Source` pattern with a literal segment after a wildcard
  (`pkg/*/src/main.js`) matched nothing when a directory `pkg/src` existed:
  the search started from it.
- A checkout that stores CRLF (Windows with `core.autocrlf`) now answers
  exactly as its LF twin. A fresh spec carried five EARS warnings there, a
  `change check --verbose` preview showed the whole file as changed, and
  every rewrite (`change delta`, the `applied` stamp) left LF lines inside a
  CRLF file. The CLI now reads every artifact with LF and writes a file
  back with the ending it has — one rule at the door instead of one fix per
  caller. Found by running the same project in both endings and comparing
  every command's output.
- `validate` reports a merge that stopped inside an artifact: a spec holding
  git's conflict markers passed with "0 errors". It is an error naming the
  file and line, and the first action `next` lists.
- Commands run at the same moment no longer corrupt each other. Eight
  parallel `doctrina work` opened three changes numbered 0003, and one
  stopped on a half-written `index.json` ("Unexpected end of JSON input"):
  the number is now read and the folder created under a lock, and the index
  is written whole (temp file, then rename).
- `doctrina hooks install` works in a git worktree and a submodule (it
  crashed with `ENOTDIR` after writing `.gitattributes`) and for a project
  below its repository's root, where it used to answer "run git init" while
  `doctor` kept sending the project back to it. The hook enters the
  project's folder, and the staged-index check reads that project's index.
- `workspace tool --only` with no value is a usage error; it silently
  removed a strict tool's list.
- `change renumber` rewrites the id as a whole: renumbering `0001-fix`
  turned a mention of `0001-fix-login` into `0002-fix-login`.
- The Release workflow refuses a manual run from a branch other than `main`
  and a tag on a commit that is not on `main`.
- An `index.json` carrying git's conflict markers is reported as that, with
  `doctrina index rebuild` as the way out, instead of a JSON parse position.

## [0.21.0] — 2026-11-05

### Upgrading from 0.20

`npm i -g doctrina-cli@0.21.0`, then `doctrina upgrade --write` in each
project — it moves a Cursor install's slash commands to `.cursor/skills/`,
in a shadowed repository through the shadow — and any workspace write (or
`doctrina workspace list`) refreshes the orchestrator files and the shadows'
guard hooks. The 0.20.0 on npm was published on 2026-11-03 from `004dd50`;
everything below, merged after it, ships as this version.

### Fixed

- The release re-stamps the shipped examples. 0.21.0 bumped the root index
  and left `examples/*/.doctrina/index.json` at 0.20.0, and the release
  workflow — which validates the examples with `--strict` — stopped one step
  before the publish. A test now fails the suite on a stamp behind the CLI.
- The docs gate no longer takes every UPPER_SNAKE name for an environment
  variable. Fixing a login in a project whose error codes are MAIUSCULAS_SNAKE,
  the close stopped asking documentation for "environment:
  CREDENCIAIS_INVALIDAS, NOME_INDISPONIVEL". A name now counts when it is read
  as a variable, named on a line about the environment, carries a
  configuration suffix (`_URL`, `_TOKEN`, `_PORT`…) or sits in the project's
  `.env.example`.
- The cursor adapter installs the core loop as Cursor skills,
  `.cursor/skills/doctrina-*/SKILL.md` with `disable-model-invocation: true`:
  Cursor's documentation describes skills and no longer `.cursor/commands/`,
  and Cursor 2.4 converts commands to skills the same way. `doctrina upgrade
  --write` and `adapter add cursor` move an older install — the skills are
  written, every command still as the CLI wrote it is removed, an edited one
  is kept and named — and in a shadowed repository they are written in the
  shadow and linked in, never left as stray files in the repository.
- With a tool declared, the Cursor guard hook carries `failClosed: true`.
  Cursor lets an MCP call through when a hook crashes or cannot start, so a
  guard that could not run — `doctrina` missing from the PATH Cursor runs
  hooks with is enough — left a read-only tool writing, silently. With
  nothing declared it stays fail-open.
- The sixth audit checked the Cursor integration against Cursor's current
  documentation and ran a real planner through SHOP-77, a contract change
  whose third criterion contradicts an accepted ADR (US$ 2.25, 2.6 min):
  - Cursor also runs the hooks `.claude/settings.json` declares, so a folder
    with both adapters primed each session twice — the second time in plain
    text where Cursor reads JSON — the per-prompt pulse answered
    `beforeSubmitPrompt` in prose, and the Claude-format guard answered the
    permission hook `preToolUse` with nothing. Under Cursor (`CURSOR_VERSION`
    and `CURSOR_PROJECT_DIR`), the Claude adapter's hooks now answer in
    Cursor's terms;
  - a task card named only the decisions whose text cited the capability,
    so a global ADR never reached the executor — the planner caught the
    conflict by reading the decisions itself. The card now carries every
    global decision and the scoped ones, with what each decides, and tells
    the executor to stop and report a contradiction.
- The fifth audit measured scale and ran a real planner agent through the
  SHOP-42 delivery across two shadowed repositories (absorb, delivery,
  cards to executor subagents, reviewers, both closes — US$ 2.64, 4.3 min):
  - `doctrina workspace guard`, which runs before every MCP call, loaded
    the whole CLI: ~220 ms a call. The entrypoint now loads only the command
    it runs, and routes the guard to a six-module door (~90 ms here);
  - `next` at a root with forty open deliveries printed 162 lines; it
    prints the first ten and counts the rest (`--json` keeps every one);
  - a bare `review` called the spec of a capability "not updated" while an
    open change carried its delta — the agent read it as a break; it is now
    a note naming the change;
  - the absorb's gates run `validate --fix`, which heals the index that
    specs written by hand leave behind.
- The fourth audit fed the multi-repo flow hostile and odd input:
  - **Security.** Every command line the CLI prints interpolated the
    tracker's title between double quotes, so a story titled
    `Fix $(curl … | sh)` became a command an agent pasting the line ran;
    a repository path with a space split every `cd`. `lib/shell.js` quotes
    both, and a printed line now runs as printed.
  - **Security.** The MCP guard read SQL under four keys only, took `CALL`,
    `EXEC`, `COPY` and `SELECT … INTO` for reads, ignored an `action` or
    `method` argument and a GraphQL `mutation`, and missed the verb in a name
    with no separator. It also fired for nothing when the declared server's
    key matched no MCP configuration; `workspace tool` and `validate` now
    say so.
  - `doctor` and `metrics` at the workspace root said `doctrina init`; a
    shadow whose folder was gone crashed `attach` and was sent to
    `intake --from-code`, and a shadowed repository whose links were gone
    was told to `init`.
- The third audit broke the multi-repo flow on purpose and fixed how it
  failed:
  - the MCP guard ran at the workspace root only; an executor works inside
    the repository, whose own hook files Cursor and Claude Code read, so its
    calls through a read-only tool were never checked. Every shadow's hook
    files now run it, and `validate` at the root names an in-repo project
    whose hooks do not;
  - a change whose tasks were still the scaffold's placeholders was counted
    as "3 tasks left — hand the next card", and `change card` answered
    "every task is ticked — ready to close"; both now send the planner to
    write the tasks;
  - a change abandoned inside a delivery vanished from it ("no change yet");
    the ledger now keeps `(delivery <id>)`, the delivery shows it abandoned
    and proposes the re-route, and a new change never reuses its number;
  - `delivery route` dropped a project carrying an open change for the
    delivery, orphaning it; it refuses without `--force`, and `validate`
    warns of an orphan;
  - a repository that moved got a `cd` into its old path;
  - a second clone of a shadowed repository was told to `doctrina init`;
    `next`, the error and `init` itself name `workspace attach --path`;
  - `--json` on a command that failed before building its payload printed
    English only; it now answers with the envelope and an `error`, and
    `delivery status --json` builds a real payload.
- The second audit walked a workspace of four repositories — a shared
  front-end library, the web shop importing it, the API and the mobile app —
  from the absorb to the delivery's close, and fixed what went wrong:
  - the code inventory seeded `jest --watchAll` (and `ng test`,
    `react-scripts test`, `karma start`), which never return, and refused
    `--watch=false`; it claimed documentation "beyond the root README" of a
    repository with no README, and counted "1 commits";
  - a bare `doctrina intake` reprinted the BOOTSTRAP playbook for a stored
    code inventory — what `next` sends a resuming agent to — and the
    absorb's workspace step was numbered 8 after step 9;
  - the workspace told a project whose absorb was under way to rerun
    `--from-code`, which refuses it; it now names `doctrina intake`;
  - a spec slice counted the five EARS forms in the template comment as
    requirements ("… 5 not matching the task") and carried the forty-line
    header comment, in the context pack and in every task card;
  - a task card cut the requirement its own delta was about when the task's
    words missed it: the slice now reads the delta's requirements too;
  - `work --delivery` ranked capabilities by the title alone; it reads the
    delivery's story too;
  - `next` inside a repository never named the delivery routed to it, and
    after its close sent the planner to the project's own chores;
  - a front end whose `package.json` imports another project's package with
    no `--depends-on` could be routed before it: `validate` at the root
    warns, and `workspace attach <name> --depends-on <a,b>` sets the edge.
- `change check` scans the spec each delta will write with the clarify
  lexicons and warns of every weasel or vague word the delta adds. Such a word
  used to surface only after the close had merged it — in this repository, as
  a red living-documents test in the middle of a close. The scanner moved
  from the `clarify` command to `lib/clarify-scan.js` so both read one
  lexicon.
- A task card carries what the change does. It cut the spec as it stands to
  the task, so the requirement the executor was there to implement — which
  lives in the delta until apply — reached the card only if the planner
  copied it by hand; and a spec nothing in the task matched was dropped,
  leaving a card with no spec at all. The card now lists every requirement
  and criterion the delta adds, replaces or removes, verbatim, gives a spec
  whole when nothing matched, carries the story of the delivery the change
  belongs to and names the accepted decisions that bind the capability.
- The orientation commands work at the workspace root, where the planner
  works. `next` told the planner to run `doctrina init` there — which would
  create a project inside the workspace — and `handoff`, `status`, `validate`
  and `context` refused as "not a Doctrina project". Now `next` walks the
  workspace's flow (absorb, route, open, card, close, the delivery's record,
  close the delivery), `handoff` is the planner's resume note, `status` the
  one-glance view, `validate` checks the registry, shadow links and
  deliveries, and `context --for` ranks the projects for the task. Inside a
  repository, `prime` names its workspace and the delivery open on it, and
  the generated hub names `next` and `handoff`.
- `intake --from-code` reads the whole repository, not its root. On public
  projects the root-only reading distorted what an agent absorbs: an
  eleven-service demo in Go, C#, Node, Python and Java read as ".NET"; a
  FastAPI + React template read as "no framework" with one candidate area and
  `npm` for a bun workspace; a Spring app was named after its parent pom, its
  areas were `src/main/` and `src/test/`, and its entry point was dropped. The
  inventory now lists every unit (a directory with its own manifest) with its
  build, name, package manager, frameworks and tests, the workspace tooling,
  languages by extension, areas inside each unit (JVM feature packages
  included), entry points, interfaces (OpenAPI, protobuf, GraphQL, AsyncAPI,
  route folders), migrations and schemas, CI and runtime manifests at any
  depth, the documentation, decisions and agent instructions already written,
  and what it could not see. A real `.env` is named as present and never read.
- `verify --init` seeds only commands that return on their own, each unit's
  with its `cwd`: `--watch`, `--ui`, npm's `no test specified` placeholder and
  test files with no declared runner are listed with the reason instead.
- The absorb and bootstrap playbooks hold the agent to its source: no
  requirement without the code that does it (absorb) or the intake sentence
  that states it (bootstrap), values verbatim, contradictions and missing
  values as questions, and a fact check before the gates.
- The delivery flow, audited step by step: `delivery tick` lists and ticks the
  Release claims (they were hand-edited); `delivery new --projects` and `route`
  refuse a project with no spec yet (exit 3, `--force` to override); `delivery
  status` prints the command that reads each repository's next task card and
  names a second writer in the same repository; `prime` and the pulse name the
  delivery an open change belongs to; `work --resume <change> --delivery <id>`
  joins a change opened without the flag.
- A CRLF file stays CRLF: `delivery tick`, `change tick`, the `Delivery:` line
  `work --delivery` stamps and the header `delivery close` adds wrote LF back,
  so on a Windows checkout every line of the file showed as changed.
- `delivery tick` counts only the boxes it turned from open to ticked, and
  `delivery check` reads the Release boxes through the same reader — a `+ [ ]`
  claim was tickable and invisible to the check.
- `change delta` writes every repeated `--requirement`, `--criterion` and
  `--op`, in order; it kept only the last one and still reported success.
- `change check --verbose` previews an ops delta as the spec before against
  the spec after apply, instead of printing every line of the spec as removed.
- `review --change` reads each spec as the change will leave it — its ops
  applied in memory — when it asks who owns a file, so the test a change adds,
  or a path a `Source:` it sets claims, is no longer reported as belonging to
  no capability before `apply` merges it.
- `workspace list` refreshes the orchestrator files when a project's state or
  `workspace.json` changed: an absorbed project stayed `pending` in the hub,
  and an executor model edited into `workspace.json` never reached the
  subagent. With no tool declared, the list and the hub suggest a generic
  `workspace tool <name> --server <mcp-server>` instead of one product.
- `verify --init` writes the build and test commands the code inventory finds
  in the project's manifests, as the absorb playbook promised, and keeps the
  fail-closed example for a project whose manifests declare none.
- `context` reads the change in focus without the templates' HTML comments:
  every delta repeated forty lines of authoring instructions, and a change
  with eight deltas pushed the repository's own task pack over its 10k-token
  budget. `--full` keeps them.
- The delivery playbook, the workspace guide and the CLI reference say what a
  card's `Requirement:` line is — a `doctrina show` reference, counted from
  the spec and never written into it; an agent walking the flow wrote
  `login-R1:` into its spec's bullets.
- Every help names every subcommand in its Usage line and every flag its
  command declares — `delivery tick`, `workspace tool|guard`, `work
  --delivery`, `delivery close --date`, `change check --verbose`, `contract
  new --force`, `skill new --force` and `init --overwrite-content` were missing.
- The documentation follows ADR 0030 throughout (`multi-agent.md`, migration,
  context engineering), the glossary is in alphabetical order, the Portuguese
  pages caught up with the English ones where they had drifted, and the
  end-to-end guide runs as written in a test.

## [0.20.0] — 2026-11-03

### Upgrading from 0.19

`npm i -g doctrina-cli@0.20.0`, then `doctrina upgrade --write` in each
project. Nothing in a single-repository project changes. To orchestrate work
across repositories, create a workspace (`doctrina workspace init <dir>`, a
private git repository) and register each repository with `doctrina workspace
add <path>`; see `docs/en/workspace.md`. ADR 0004 is superseded by ADR 0030.

### Added

- `doctrina workspace init|add|attach|detach|list` — the context of several
  repositories in one versioned place (ADR 0029). A repository without its
  own `.doctrina/` is shadowed: its artifacts live in the workspace and are
  linked into it, hidden from its git by `.git/info/exclude`.
- `doctrina intake --from-code` — an existing codebase becomes the intake: its
  code inventory (stack, tests, CI, candidate areas, build commands, env names
  without values) and an absorb playbook that describes what the code does today.
- `doctrina delivery new|route|list|status|check|close` and `work --delivery` —
  one item of work across repositories, one change per routed repository, its
  state read from them (ADR 0030, which supersedes ADR 0004).
- `doctrina change card <id> [<n>]` — one task as a self-contained card for an
  executor: the task and its `Files:`/`Verify:` lines, the Why, the spec slice.

- `doctrina workspace tool` and `workspace guard` — the workspace declares each
  MCP tool (server, roles, read or write) and answers the agent's own pre-call
  hook (Cursor `beforeMCPExecution`, Claude Code `PreToolUse`): a write through a
  read-only tool is denied, a declared write asks the human (ADR 0031).
- The workspace generates the orchestrator's files at its root — AGENTS.md, the
  Cursor rule, hooks, `.claude/agents/doctrina-*.md` subagents and a
  `.code-workspace` with every repository — and `prime` there is its primer.

- `delivery check` holds a delivery to its own record — the story, every Release
  box ticked, what was watched after the release — and `delivery list` reports
  lead time with the median over the closed deliveries.

### Fixed

- A `close` stopped after its apply (killed, or out of time while `verify` ran)
  can be rerun: an applied change is asked the integrity checks, and `change
  apply` skips it before consulting the pre-apply gate.
- A task card and a delivery read on a Windows checkout (CRLF) keep the change's
  Why and the delivery's title.

## [0.19.0] — 2026-10-30

Driven by a field review of an agent running Doctrina in Cursor: it knew
the framework was there and still went straight to code when the request
did not name it; it skipped `context` for `prime`, never saw the
project's skills, and the work it did vanished into the archive before the
person who asked could see it.

### Upgrading from 0.18

- Run `doctrina upgrade --write`. It regenerates AGENTS.md's surface and
  "What changed" blocks and exports `.doctrina/skills/` to
  `.agents/skills/` (and `.claude/skills/` with the claude adapter).
- Run `doctrina adapter add <agent>` for each installed agent: it merges
  the new hooks into `.claude/settings.json` / `.cursor/hooks.json`
  without touching your own keys. Refresh the Cursor rule, which now
  carries the change cycle, with `doctrina adapter add cursor --force`.
- Commit the generated `.agents/skills/` (and `.claude/skills/`), or
  ignore them: they are regenerated on every `index rebuild`.
- `context` is lean by default — scripts that relied on AGENTS.md or whole
  ADRs in the pack pass `--full`.
- `work` now holds (exit 3) a request that repeats a recent change; pass
  `--force` where a script opens look-alike changes on purpose.

### Changed

- `metrics` reports workflow adherence — the share of code commits that
  carried a change — kept by `--save` and followed by `--trend`;
  `metrics --commands` adds `context`, `close` and `prime` runs per `work`
  (change 0218).
- `prime` ends with the exact read for the open change (`doctrina context
  <cap> --for "<title>" --concat`), and the work playbook's first step
  carries `--for` with the prompt (change 0217).
- `context` is lean by default: AGENTS.md is not repeated, accepted ADRs are
  digests (title + Decision opening; `show NNNN` for the rest), and with
  `--for` the task's spec and its dependencies are sliced to the matching
  requirements and criteria. `context gates --for "verify reuse
  fingerprint" --concat` went from ~40k to ~5.5k tokens here; `--full`
  restores the whole text (change 0216).

### Added

- `work` holds a request that mostly repeats an open change, or one
  archived in the last 14 days (exit 3), naming it — resume it, or report it
  done where it is archived; `--force` opens it anyway (change 0215).
- The work is visible to the person who asked for it: `work` and `close`
  end with a "Tell the human:" line naming the change and its folder or
  archive path, `prime` lists the changes closed in the last 7 days, and
  the pulse names the last one (change 0214).
- The change cycle reaches the agent whether or not the request names
  Doctrina: AGENTS.md's day-to-day line and the always-applied Cursor rule
  state it — open the change before code, one change per activity, the id
  in the first sentence to the human, `context --for` (not `prime`) for the
  spec, the exported skills, the archive path after `close`. The surface
  says `work` classifies the lane itself; `triage` is for incidents
  (change 0213).
- `index rebuild` (and `upgrade --write`, `adapter add`) exports
  `.doctrina/skills/` as `SKILL.md` folders where the agents discover skills:
  `.agents/skills/` (Cursor, Codex) and, with the claude adapter,
  `.claude/skills/`; the `when:` goes into the description. Generated,
  marked, pruned with their source (change 0212).
- `doctrina adapter add claude|cursor` installs the agent's own hooks: the
  primer at session start (`prime --hook claude|cursor`) and, in Claude Code,
  one factual line beside every prompt (`prime --pulse`). The settings files
  are merged, never overwritten; `adapter remove` takes back only Doctrina's
  entries (change 0211).

## [0.18.0] — 2026-10-25

Driven by a field review of 0.17 from a project that ran 85 changes
through it: the close was too slow for a small change, its warnings had
turned into noise, a shipped change was left open with nothing saying so,
and specs only ever grew.

### Upgrading from 0.17

- Run `doctrina upgrade --write`. It regenerates the AGENTS.md command
  surface (`change … |delta`) and "What changed" blocks and re-stamps the
  index.
- Nothing is removed and no artifact shape changes. A project that keeps
  its own copy of `.doctrina/templates/` gets the new consolidation
  playbook from the bundled templates until it copies it in.
- To use `verify --affected`, add `"paths"` (git pathspecs) to the checks
  in `.doctrina/verify.json` that cover part of the tree; checks without
  it keep running every time.
- Regenerate shell completion (`doctrina completion <shell>`).

### Added

- A spec can shrink: `remove-requirement <section> <n>` and
  `remove-criterion <n>` ops (criteria after it renumber), and
  `work --consolidate <cap>`, which opens a change pinned to the capability
  with the spec's measured shape and a consolidation playbook. `validate`'s
  400-line warning names it (change 0206).
- `change delta <id> <capability>` writes `append-requirement`,
  `append-criterion`, `bump-version` (or any op line) into the change's
  MODIFIED delta, through the grammar `apply` reads and dry-run against the
  spec before anything is written (change 0205).
- `verify --affected` runs a check that declares `paths` only when the
  uncommitted work touches one of them — the inner loop of a change; checks
  with no `paths` always run, and `close` always runs the whole suite
  (change 0204).
- `verify --reuse` skips the checks when the last fully green run covered
  byte-identical code (working tree minus `.doctrina/`, plus `verify.json`
  and the CLI version); `close` runs verify this way. The suite an agent
  just ran by hand is not repeated by the close, and a batch close runs it
  once instead of once per id. A plain `verify` always runs (change 0203).

### Fixed

- The batch-close skills test fills a CRLF proposal too, as Windows
  scaffolds it (change 0210).
- The `verify --reuse` fingerprint answers for a tree reached through a
  symlink — macOS's temporary directory is one — instead of giving up and
  reusing nothing (change 0209).
- `work` names the capability of a ranked delta in the proposal's
  `Affects specs:` (only a pinned one did), and `change delta` adds the
  capability it writes to (change 0207).
- `replace-criterion` replaces a criterion wrapped over several lines
  whole; it kept the old criterion's continuation lines under the new one
  (change 0206).
- `close` no longer prints the whole `skill suggest` listing after every
  close (per id, in a batch): once per run, it names the candidate a
  just-closed fix-shaped change produced and counts the rest. The docs step
  prints "touches no documented surface" once, not twice (change 0202).
- `close` ends by listing the other open changes: one that looks finished
  (applied, or every task ticked) but was never closed, and one open 7 days
  or more, each get a line; `prime` shows the age. `next` points an applied
  or delta-less change at `doctrina close <id>` instead of `change archive`
  / `change apply`, and `next --run` can run that close (change 0201).
- The review inside `close` stops warning about the spec the change is
  updating, and reports code under capabilities the change carries no delta
  for in one line instead of one break each (`review --change <id>`). A file
  claimed by a `**Source:**` belongs only to its declarer: a spec mentioning
  the same basename no longer "owns" it too, and the churn note names only
  the capabilities the change updates (change 0200).
- A `**Source:**` glob written as a directory (`src/health/`) claims
  everything under it, as `src/health/**` does. It used to match only the
  literal path, so `validate` called it dead and `review` treated every file
  under it as ownerless (change 0199).

## [0.17.0] — 2026-09-24

### Upgrading from 0.16

- Run `doctrina upgrade --write`. It regenerates the AGENTS.md command
  surface and "What changed" blocks and re-stamps the index.
- If `upgrade` still exits 1 naming a slash command under
  `.claude/commands/` or `.cursor/commands/`, run the fix it prints
  (`doctrina adapter add <agent> --force`): the 0.16 `/doctrina-work` ran
  `analyze` → `change apply` before the close.
- `doctrina constitution` and `doctrina change diff` are gone (exit 2,
  naming the replacement). `analyze`, `report`, `skill sync` and
  `templates check|update` still run, with a notice on stderr naming what
  replaces them; move scripts over before a later minor removes them.
- Regenerate shell completion (`doctrina completion <shell>`).

### Added

- **`doctrina work --design`.** `work` opens its change through `change
  new` but refused `--design`, so a change that needed a design document
  had to leave the recommended door for the manual one. It now scaffolds
  the same `design.md`. (0186)

- **A change can declare that it only *mentions* a surface.**
  `Documented surface: n/a — <why>` in a proposal tells the docs gate that the
  command names in its prose are context, not a change — the same grammar as
  `Realizes: n/a — <why>`, and a bare `n/a` silences nothing. Three closes in
  one session had been forced over names that appeared only in an explanation
  or in a Scope boundaries line, and a gate that is routinely forced stops
  being a gate. (0139)
- **`validate --strict`** treats warnings as failures, the way `coverage
  --strict` and `trace --strict` already do. The default stays lenient,
  because a warning is advice; a gate wants a verdict. The CI step that
  validates the shipped examples uses it — it had reported green for weeks
  over an example defect it had no way to reprove. (0126)
- **The release gate is no longer weaker than the pull-request gate.**
  Publishing now runs `verify`, the packed-install harness and the strict
  example check, and publishes with `--provenance` — which is what the
  `id-token: write` permission it already requested was for. (0127)
- **CI runs on `develop`,** the branch feature work actually lands on. It
  triggered only on `main`, so a pull request into `develop` ran no gate at
  all. (0128)
- **`close` asks the changelog, not only the docs.** A change that alters a
  documented surface now has to record that it changed, as well as describe
  how it works — two obligations, because prose about new behaviour reads
  exactly like prose that always described it. Blocking, with `--force` and a
  ledger line like every other gate, and silent for a project that keeps no
  `CHANGELOG.md`.

### Changed

- **`validate` moved out of the `gates` spec into a new `structure`
  capability** (ADR 0028). `gates` had crossed its 400-line cap a second
  time; three split axes were measured against the tree and only this one
  resolved it, taking the spec from 427 lines to 331. The split follows a
  real seam: `validate` answers whether the tree is well-formed, asked before
  anything answers whether it is proven. (0132)
- `SECURITY.md` describes the subprocesses the CLI actually runs. It claimed
  none beyond the pre-commit hook, while eleven modules query `git` and
  `verify` runs shell commands a project declares — so it described a
  narrower trust boundary than the real one, which is the one documentation
  error with a security consequence. (0124)
- The context-degradation test measures its budget instead of hardcoding one,
  and the context-pack test reports which link broke rather than one missing
  regex. (0130, 0133)

### Deprecated

- **`doctrina analyze <id>` → `doctrina change check <id>`.** The check's
  first section was already every line analyze printed, followed by the
  ops dry-run and the archive-gate preview. One difference is stated, not
  hidden: the check answers "would the close pass?", so it exits 1 while a
  Verification box is open, where analyze exited 0; `change apply` still
  refuses what analyze refused. `next` now recommends `change check` then
  `close`, and a close stopped on its structural step names `change check`
  as the rerun. (0182)
- **`doctrina templates check` / `templates update` → `doctrina upgrade`
  / `upgrade --write`.** The upgrade's first step was already the update,
  and the check was that step without the power to fix — but the check also
  reported what no command repairs (a hub pointer that lost AGENTS.md, a
  broken playbook), and the upgrade said "nothing to upgrade" over it. The
  upgrade now lists those with their fixes and exits 1 while one is left.
  (0178)
- **`doctrina skill sync` → `doctrina index rebuild`.** The rebuild already
  registered every skill and mirrored its description; `sync` added one
  rule, that a scaffold `<...>` description never overwrites a written one.
  The rebuild now carries that rule — before, reverting a description to
  the placeholder made `index rebuild`, `validate --fix` and the pre-commit
  hook serve the placeholder to every context pack. (0177)
- **`doctrina report` → `doctrina status --view report`.** They were
  documented as the same digest and were not: `report` carried the
  window's revert and re-edit rates and `--view report` dropped them. One
  collector now feeds both, and `report --agent-changelog` is
  `status --view agent-changelog`. The old name still works, with a notice
  on stderr, until a later minor removes it. (0176)

### Removed

- **`doctrina constitution` and `doctrina change diff`**, deprecated since
  0.16.0. Use `doctrina prime --rules` and `doctrina change check <id>
  --verbose`, which print the same output. Typing a removed name exits `2`
  naming its replacement, instead of "unknown command" and a guess. (0175)

### Fixed

- **The published manifest matches the provenance.** With `--provenance`,
  npm requires `repository.url` to name the repository exactly as the
  GitHub attestation does; the manifest said `gcarin1/doctrina` and the
  publish was refused (E422). It now reads
  `git+https://github.com/GCarin1/Doctrina.git`, and `bin` no longer needs
  npm's auto-correction. (0198)
- **A change is named by its folder, never by a path.** `change archive
  ../../victim --force` moved the project's own `victim/` directory into
  the archive and wrote it into the ledger and the index: only `change new`
  validated its id. Every command that takes an existing change —
  `change apply|archive|check|tick|abandon`, `close`, `analyze`,
  `work --resume` — now refuses a path, `.`, `..` or `archive` with exit 2
  before touching the filesystem; legacy ids still resolve. (0196)
- **`tasks.md` no longer asks you to tick what the close does.** Every
  change ended with "## Closing steps" — apply, archive, update the index —
  and the archive gate required them ticked before `doctrina close`, the
  command that performs them. The scaffold no longer writes them, and a
  change that still carries them is not held to them. (0195)
- **`intake --converted` refuses while `validate` fails.** It converted
  over a tree with an error — a hand-edited spec that drifted the index —
  so the specs became the source of truth while `validate` said they were
  not well-formed. It now lists the errors and exits 1; `--force` converts
  anyway. (0194)
- **`next` puts a drifted index first.** It listed index drift last, below
  advisory nudges, though `validate` reports it as an error, the close
  blocks on it, one runnable command fixes it, and the actions below it
  read the drifted index. It now follows the runtime and intake actions.
  (0193)
- **The report's lane mix counts the history.** The index kept the lane of
  open changes only; archiving dropped it, so `status --view report` read
  "unknown" for every archived change. One constructor now builds the
  archived entry for `change archive` and `index rebuild`, lane included —
  run `doctrina index rebuild` to backfill an existing tree. (0192)
- **A derived change id keeps the prompt's numbers.** The slug shared the
  search tokenizer, which keeps only words that start with a letter, so
  `work "cortar a 0.17.0"` opened `0189-cortar`. Versions and numbers now
  stay (`cortar-0-17-0`, `migrar-node-24`). (0191)
- **A chore no longer warns about two ghost capabilities.** Every chore is
  scaffolded with `Affects specs: (none — chore)`, and `validate` read
  "none" and "chore" as capability names with no spec. It now skips a
  none/n/a header and parenthesised asides. (0190)
- **Tab completion offers the live surface.** The bash, zsh and pwsh
  scripts were generated from the whole catalog and kept offering
  `analyze`, `report`, `skill sync` and `templates check|update` beside
  their replacements. Deprecated names still run; they are no longer
  suggested. Regenerate with `doctrina completion <shell>`. (0188)
- **`upgrade` sees the slash command the last CLI left behind.** A command
  shim is copied into a project once, so a project scaffolded by 0.16 kept
  a `/doctrina-work` that ran `analyze` → `change apply`, and `upgrade`
  reported nothing to do. It now names any installed shim that teaches a
  deprecated or removed command, with `doctrina adapter add <agent>
  --force` as the fix, and exits 1 until it is repaired. `change check`
  titles its first section `structure`. (0187)
- **The documentation guard reads every page of instructions.** It read
  the READMEs and `docs/` only, so CONTRIBUTING.md, the PR template, an
  example, two skills and `product.md` kept teaching `analyze` unseen. It
  now reads those, the templates and the installed slash commands too,
  holds the contributor pages to `doctrina close`, and refuses an
  `AGENTS.md` outside the root and the examples. (0185)
- **The contributor rules describe the workflow the repository runs.**
  `CONTRIBUTING.md`, the contributing page, the PR template and the
  release skill said framework work is committed directly, without change
  folders, and that `.doctrina/changes/archive/` must stay empty — while
  the repository has used Doctrina on itself since ADR 0014. They now
  describe one loop: `prime` → `work` → `change check` → `close`, one
  commit per change. The example, the issue template, two skills and
  `product.md` stop naming `analyze`, and a test project's AGENTS.md
  committed by mistake under `packages/doctrina-cli/` is gone. (0184)
- **The CLI no longer tells you to run what it just deprecated.** `skill
  new` ended with "then run `doctrina skill sync`"; `work --help` walked
  analyze → apply → verify → archive → validate by hand, with no close; two
  `validate` warnings said "analyze/apply will refuse it". They now name
  `index rebuild`, `change check` then `close`, and `change apply`. The
  close's first step is labelled `structure`, the gate it holds, in its
  help and output. A test sweeps every live command's `--help`. (0183)
- **The `/doctrina-work` slash commands leave the lifecycle to the close.**
  The Claude Code and Cursor adapters told the agent to run `analyze` →
  `change apply` before `close` — two steps the close runs itself. They now
  preview with `change check <id>` and finish with `close <id>`. Refresh an
  installed copy with `doctrina adapter add <agent> --force`. (0181)
- **A chore closes the way every change closes.** The chore playbook, and
  the line `work --chore` prints on opening, ended with a hand-run
  `change apply`, `change archive` and `validate` — skipping the close's
  review, documentation and changelog gate, coverage, trace and ADR
  checkpoint. Both now end with `doctrina close <id>`. (0180)
- **Documentation caught up with the CLI.** The npm README's command list
  had lost `close`, `prime`, `status` and a dozen more, and kept a stale
  second copy of the `validate` checks; the docs home walked a reader
  through a manual apply/archive and called MODIFIED deltas manual, as did
  the glossary, workflow and getting-started pages, two releases after
  `ops` blocks made them mechanical; the benchmark headline ("under
  100 ms") was three months and many checks old. A test now keeps the npm
  README naming every live operation and keeps every page from teaching a
  deprecated or removed command. (0179)
- **The first run gives one instruction.** `init` said "edit AGENTS.md and
  product.md", `next` then asked for the description again as an intake,
  and AGENTS.md says the agent drives. At a terminal `init` now asks one
  question, stores the answer as the intake, and ends with "open your agent
  and have it read AGENTS.md and run `doctrina next`"; without an intake its
  closing line names the same step `next` does. (0173)
- **`doctrina --help` starts where a newcomer starts.** It printed the 61
  operations as one flat list, deprecated names mixed in. It now opens with
  `doctrina init` and `doctrina next`, groups one line per command under the
  moment it is reached for (the AGENTS.md grouping), and lists deprecated
  names last with their replacement — 70 lines instead of 77. (0174)
- **The README says how to install, and reaches every guide.** It never
  showed `npm install -g doctrina-cli`, three guides were stranded after
  the project-policy line, seven (among them exit codes and upgrading)
  were not listed, the adapters item named 8 of 12, and the Portuguese
  README described a Pages setup the workflow no longer uses. The
  `deferred` register drops its "at v0.1.0" title. (0172)
- **The context budget no longer depends on line endings.** The chars/4
  estimate counted the CR of every CRLF line, so a Windows checkout paid
  about 2% more for the same pack, and the budget gate CI runs on every OS
  could pass on Linux and fail on Windows for one tree. A line ending now
  counts as one character everywhere. (0170)
- **A malformed flag value is refused instead of reinterpreted.**
  `metrics --since` handed free text to git, which reads anything as a
  date: `abc` became *now* ("nothing to measure", exit 0) and `2026-13-45`
  another day. `report --since`, `status --view report --since` and
  `context --budget` read `7x` as 7 and `1.5` as 1, and `--budget -5` was
  parsed as a flag named `5`. Each now exits `2` naming the value;
  `metrics --since` takes a day count, a calendar date or
  `"<n> <unit>s ago"`. (0169)
- **`spec set` answers USAGE to an error in the invocation.** Every
  operation error answered `1` (GATE, "fix the work and retry"), including
  `--status banana`, `--criterion 9=verified` and a criterion the spec does
  not declare — cases no edit to the spec can make pass, and ones the
  exit-code guide already promised as `2`. The command now answers `2` when
  any error lies in the invocation and `1` only when the spec itself lacks
  what the operation needs. (0168)
- **`intent add` refuses an intent that is already anchored.** It refused
  only a colliding pinned id, so the same sentence added twice became two
  anchors for one goal: once a spec realized one, the twin stayed `dropped`
  and `trace --strict` failed on a gap no spec could close. The text is now
  compared folded (case, accents, spacing, trailing punctuation), the
  refusal names the anchor that already states it, and `validate` warns on
  a twin written by hand. (0166)
- **A superseding ADR inherits its predecessor's scope.** `decision
  supersede` built the successor from the bare template and injected only
  `Supersedes:`, so the successor had no `Scope:` — and an unscoped ADR is
  global. Refining a decision that governed one capability, then accepting the
  refinement, loaded it into every capability's context pack, including ones
  the original never governed, with nothing saying so. The successor now
  carries the predecessor's scope, and the command says when it did; a global
  predecessor still yields a global successor. (0165)

- **A vague skill trigger is vague in both languages.** `context` ranks skills
  by matching a task against the `when:` trigger, so a trigger naming nothing
  concrete can never fire — and the check for that saw English only: one
  hardcoded phrase list, plus a private stop list of English function words.
  In a Portuguese project, which this framework supports and detects per file,
  "quando fizer sentido" and "sempre que parecer útil" sailed through as
  concrete triggers, and grammar words like "quando" and "que" counted as
  distinctive, so a two-word Portuguese phrase cleared the rankability bar on
  function words alone. The phrase lists are mirrored per language and matched
  folded, and the content words are counted by the shared lexicon that already
  carried both. Change 0158 found the same split in `clarify`; this is it one
  module over. (0164)

- **A project rule that reaches no file says so.** Point a rule's `paths` at
  a directory that does not exist and it never ran: `validate` exited 0 and
  `doctor` went on counting it among the configured options, so the project
  believed a permanent constraint was enforced on every run while nothing
  enforced it. This framework had already ruled on that question twice, with
  the reasoning written into the code both times — a `**Source:**` glob
  matching no file and an RT05 selector matching no target each "read as
  coverage and provide none". The rule is the strongest of the three and was
  the one that said nothing. It now warns, at the same severity, counting its
  reach before the per-rule hit cap so a suppressed rule is never mistaken for
  a dead one. Omitting `paths` is not a dead scope. (0163)

- **The intake's Status is a control value, so it gets an owner and a gate.**
  `next` branches on it to decide whether the bootstrap is finished, and the
  playbook told an agent to flip it BY HAND — the one metadata header in this
  framework written manually, against its own standing rule, and the one
  nothing read back. Every token that was not exactly `converted` meant
  pending, silently: `convertido` typed in a Portuguese project, `done`, or an
  empty value left by a botched edit. `validate` exited 0 on all three while
  `next` went on asking for a bootstrap that had already happened. The value
  now has the enum and the error a spec's Status has always had, and
  `doctrina intake --converted` writes it. The reference also claimed exit 1
  where the command answers 3. (0162)

- **A project has one name, and every surface reads it from the same place.**
  `doctrina adapter add` substituted the WORKING DIRECTORY's name into every
  file it installed, never the name recorded at `init` — so
  `init --project-name "Minha Carteira" --agent claude` greeted the agent
  correctly while `adapter add cursor`, the command the listing tells you to
  run to add a second agent, wrote the folder's name instead. Same templates,
  same tokens, two callers, two answers; and the adapter files are an
  adopter's first contact with the framework. Four modules asked the question
  privately — one of them a function literally named `projectName` inside
  `constitution` — and they now read it from `lib/project.js`. (0161)

- **A prohibition negates its own modal.** The must-not grammar check asked
  whether "not", "no" or "never" appeared anywhere in the requirement — and
  "no" is an ordinary determiner, so a positive obligation carrying it passed
  the check for the one section whose entire job is to forbid. Two of this
  repository's own requirements were exactly that: they said what the system
  reports, filed under must-not. The check now reads the modal — `shall not`,
  `shall never`, or the object the verb negates directly (`shall do no work`)
  — with a one-word gap, because a two-word gap lets `shall report when no
  contracts are declared` back in. Both requirements now forbid what they
  always meant. (0160)

- **What a driver runs is held to its declaration, in prose too.** Change 0150
  fixed the close sequence after four copies had drifted to four lists; the
  same shape was one driver over. Eleven passages said the pre-commit hook
  runs `validate --fix` — since 0156 it runs that and `index rebuild --check
  --staged`, and the docs gate was satisfied by the unrelated page that
  shipped with it, because it asks whether docs moved, not whether the right
  one did. The `system` contract's Interfaces section, which is what an
  external consumer integrates against, named five of the composite action's
  six steps. Both now match their declaration — the shipped hook template and
  the declared CI sequence — and a test matches on the whole invocation, so a
  passage that merely says "install the hook" stays free. (0159)

- **A smell test does not change its answer with the language.** `clarify`
  carries one lexicon per language, and the Portuguese one flagged the quality
  adjectives that name no threshold — `robusto`, `escalavel`, `adequado` —
  while the English one had no counterpart at all. The same sentence,
  translated, came back with three smells on one side and none on the other,
  in a project that keeps every page in both and gates on this command. The
  categories now match on both sides, and a test holds them there; the
  divergences that are deliberate — bare `TODO` is the Portuguese pronoun,
  `may` is EARS Optional grammar — keep their reason beside them. (0158)

- **One condition, one sentence, one class.** Walked in full — every command,
  outside a project — `not a Doctrina project (no .doctrina/ in cwd)` came back
  with three different exit codes. One cause: the multi-id driver behind
  `change apply|archive|check` caught every thrown error and flattened it to 1,
  losing the class the error carries and its `hint:` line, so the same refusal
  `change new` reported as a precondition read as a failed gate one switch arm
  away — and an agent told to "fix your work and retry" retries something that
  never clears. A typed error now crosses the driver intact. `templates
  check|update` carried the last two hand-written copies of that message,
  `change.js` a seventh private copy of the shared helper, `analyze` asked for
  the reference before the project, and `hooks install` answered 1 with no hint
  where the git repository it needs did not exist. The spec's rule also named
  three exceptions where the CLI has seven. (0157)

- **The index is checked against the commit, not only against the disk.**
  `index.json` is derived from the whole tree, so it cannot describe a subset
  of one: stage part of `.doctrina/` and the index riding along names folders
  the commit does not carry. Every gate that could catch it reads the working
  tree, where those folders are still present — so `validate`, `index rebuild
  --check` and the whole close all pass, and the checkout fails with
  "index.json references missing artifact". Four consecutive commits of this
  repository shipped that way. `index rebuild --check --staged` asks the
  question of the commit, and the pre-commit hook runs it right after the step
  that stages the index. (0156)

- **The docs gate's sensitivity sentinel measures a fixed sample.** It took a
  ratio over every archived change with a fixed threshold, so it fell on its
  own as the tree grew: a proposal carrying `Documented surface: n/a — <why>`
  is silent BY DESIGN, and counting the escape hatch as lost sensitivity, plus
  the ordinary product changes that touch no documented surface, walked the
  number down to exactly the threshold. `close` could not have caught it
  either — `verify` runs six steps before `archive`, so the sample the suite
  measures never includes the change being closed. It now reads a chronological
  prefix of the archive and skips declared proposals, so only a weakened
  extractor can move it. (0155)

- **The ownership gate asks about the declaration, not about any owner.** The
  test meant to enforce ADR 0027 asked `rankCapabilitiesByDiff` whether a file
  had "an owning capability" — and that function falls back to inferences on
  purpose, so a project that has declared nothing still gets a hint. A file no
  spec named therefore came back owned, scored 5 instead of 10, and the test
  could not tell the two apart. Asked properly, two files turned out to be
  undeclared: `lib/names.js`, the name grammar behind `spec new`, `contract
  new` and `skill new`, and the packed-install harness. Both are declared now,
  and a mention no longer reads as a declaration. (0153)

- **The `insight` spec describes the CLI that exists.** Split out of `gates`
  with its requirement text carried over, it kept two sentences the CLI had
  already moved past: `search` "shall exit 0 when matches exist and 1
  otherwise", and `show` "exiting 1 for an unresolvable reference". The CLI
  exits 0 and 2, and the `cli` spec says so in its own words — so the tree held
  two specs contradicting each other about the same command with every gate
  green, because coverage asks whether a criterion cites evidence, never
  whether a requirement is true. No behaviour changed; the spec did. (0152)

- **Every declared check runs before integration, not after it.**
  `.doctrina/verify.json` declares eight checks; the release job ran all eight
  through `doctrina verify`, while every pull request ran a hand-copied subset
  that had lost `docs-shape` — so a docs defect was first measured on a
  release, after it had already been integrated. The file's own comment
  claimed the two sets matched; nothing asked. The missing step is in the
  workflow, the comment says what is true, and a test now reads the
  declaration against both workflow files. (0151)

- **The closing sequence has one author, and the surfaces render it.** It was
  typed out by hand in four places and all four had drifted to a different
  list: `close --help` named ten steps of thirteen, the flow page eleven, and
  the two adapter command files four — "verify → coverage → archive →
  validate", which is not even the order the close runs. `review`,
  `implementation`, `docs` and the index-drift check were added over three
  changes and no copy moved. The help now renders the declaration, the adapter
  files point at the command that prints it, and a test holds any prose that
  still spells the chain out to the whole of it — which is how the two
  `cli-reference` pages turned out to be stale as well. (0150)

- **The packaging chain that carries the templates is held, and 0149 is
  undone.** `packages/doctrina-cli/templates/` is not a second authored copy:
  it is gitignored, absent from a fresh checkout, and written by the `prepack`
  hook from `.doctrina/templates/` before the tarball is built. 0149 read a
  stale generated copy in a working tree as evidence that a fix had missed the
  package, "fixed" a divergence that cannot exist, and left a test reading a
  directory CI does not have. The spec now states the invariant nobody had
  written — one authored tree, one packaging step — and the test holds the
  chain that really can break in silence: drop the hook or drop `templates`
  from `files` and the published package installs with no templates at all.
  (0154, undoing 0149)

- **The handoff note is valid Markdown in both states of the tree.** With an
  open change the section ended in a blank line; with none, `- none — the tree
  is at rest` ran straight into `## Next actions`, which a parser then reads as
  more list text rather than a heading. A note written on a tree at rest is
  exactly the note nobody proofreads before pasting it into the next session.
  The shape is now checked over the whole document — every heading of every
  Markdown view, with work open and with none. (0148)

- **A skill name folds the accent instead of deleting the letter.** The
  skills module named its files by stripping everything outside `[a-z0-9-]`
  from raw text — a class that does not normalise but destroys: capitals
  vanish and each accented letter becomes a hyphen, so "Corrigir A Validação"
  came out `orrigir-alida-o`. Its own noise list gave it away, listing `nao`,
  a token the pipeline could not produce. Slug, seed tokens and keyword
  extraction now go through the one shared fold, and the generated slug
  finally matches the `[a-z][a-z0-9-]*` shape the skills spec has always
  required — the change id's digits name the change, not the lesson. (0147)

- **The document model never reads a header out of a comment.** It owns that
  rule for the whole tree and did not apply it to its own readers, so an
  EXAMPLE header in a template's guidance counted as one the author wrote —
  and the two readers disagreed about it, because one scans the document and
  the other the preamble. A round-trip test over the real tree caught it the
  moment the proposal template gained such an example. `setHeader` now writes
  by offset, so it can never overwrite the example instead of the header.
  (0146)
- **The playbooks name the gates that ask you to write something.** `close`
  has required a changelog entry since 0135 and offered the mention
  declaration since 0139, and neither appeared in the work playbook an agent
  executes, nor in the `add-cli-command` skill — so the rule existed only at
  the moment of refusal. The same step also restated the closing sequence
  from a copy that had gone stale by four steps; it now points at the command
  that prints the declared one. (0145)
- **The mention declaration is named where it is needed, and ignored where it
  is not.** `Documented surface: n/a — <why>` existed in the code and the CLI
  reference and nowhere an author would look: not in the proposal template,
  and not in the refusal itself, which offered only `--force` — the worse of
  the two exits. Both now name it. It is also read from authored text only: a
  declaration inside an HTML comment counted, so the template's own example
  would have disarmed the gate for every change scaffolded from it. (0144)
- **`close` checks the index it just wrote.** The drift check ran inside
  `verify`, five steps before `archive` — and `archive` is the last step that
  rewrites the index, so the close certified something that had not been
  written yet. A gate placed before the step it guards cannot guard it; the
  check now runs after the archive, where `validate` cannot stand in for it.
  (0143)
- **The index is written the same way twice.** Commands that create an
  artifact appended it to `index.json`, while `index rebuild` writes what the
  directory walk finds, in sorted order — so the two disagreed whenever a new
  entry did not sort last. `doctrina spec new alpha` after `spec new zebra` was
  enough, and so was closing change 0138 after 0139: that one shipped, and all
  six test legs of CI went red on a tree whose own `close` had just reported
  green. `validate` cannot see this class of drift, which is why it stayed
  invisible from the inside. (0142)
- **The CLI no longer exits before it has finished printing.** The entrypoint
  ended in `process.exit()`, which discards whatever stdout has not yet handed
  to the operating system — so any consumer reading through a pipe could get a
  truncated answer with a `0` beside it. Pipe buffers differ per platform,
  which is how this stayed invisible everywhere except macOS on Node 20.12,
  where four `--concat` tests had been red for five weeks. (0134)
- **`replace-requirement` replaces the whole requirement.** It wrote only the
  bullet's first line, leaving the previous version's wrapped prose underneath
  the new one — so a spec stated a contract and contradicted it two lines
  down. Four requirements in this repository's own tree had rotted that way:
  a closing sequence missing its review and runtime steps, a doctor set
  missing its runtime row, a manual verify gate missing its commit record, and
  a `prime --rules` in an older shape. All four are corrected. (0131)
- **`coverage` reads a criterion's citation, not its prose.** Any backticked
  path counted as a claim of evidence, so a criterion that names bad input by
  name — "a loose `specs/legacy.md` draws one warning" — was reported as
  citing proof that does not resolve, on every run forever. Only paths after
  the citation marker are claims now. (0129)
- **The packed-install harness stops at the first failure**, and discovers the
  change id instead of hardcoding it. A hardcoded `0001-add-refunds` went
  stale when slug derivation learned to drop stopwords, and the soft assertion
  let execution run on until an unrelated `ENOENT` buried the real message.
  (0122, 0123)
- The shipped examples validate cleanly again: both index stamps were two
  releases behind, and the retrofit example carried the exact EARS mistake it
  exists to teach against. (0125)
- `package-lock.json` records the CLI at its real version, so `npm install`
  no longer dirties the tree and `review` no longer reports nine false
  breaks. (0121)

## [0.16.0] — 2026-09-09

### Fixed

- **`doctrina change new` validates its id, and nothing is written outside
  the project.** It was the only authoring command with no grammar for its
  argument: it joined whatever string it was given onto a path, so
  `change new ../../../elsewhere/evil` scaffolded the change folder outside
  the project — against the `authoring` spec's own "shall not write outside
  the project working directory" — and `0003-with space` was accepted here
  and then carried by `validate`, `index rebuild` and `next` as a legitimate
  id, producing a remediation line nobody could run. The id now obeys the
  shape `work` derives (lowercase letters, digits, hyphens, opening on a
  letter or a digit), refused with the usage class and no writes; and the
  change directory is resolved through a containment check that refuses any
  path leaving the project, so a future caller that forgets to ask is still
  held. Deliberately NOT unified with the capability grammar, which requires
  a leading letter: two rules that look alike are not one rule.

- **The pre-flight runs the ops it is a pre-flight for.** `doctrina analyze`
  reported "ready to apply" for a delta whose `ops` block `change apply`
  then refused — it inspected the delta's header, its target and its shape,
  and never the one part that does the work. `change check` already ran the
  dry-run, so the answer existed; the gate `apply` and `close` consult was
  simply not the one asking. The dry-run moved into `collectAnalysis`, which
  is what the gate map reads, so all three now refuse identically. Scoped
  pre-apply: after a successful apply the target holds what those ops wrote,
  so re-running them is a question with no meaning, and `archive` still goes
  through.

- **The ledger records what happened, not what was attempted.** A forced
  gap was written the moment `--force` overrode a gate — before the
  transition ran, and often for one that never occurred. `change apply
  --force` on a change whose ops block cannot apply logged "forced apply
  past 3 blockers" while it wrote nothing, left the target spec
  byte-identical and left the proposal `proposed`. The gap is now recorded
  once the transition has taken effect. `--force` still waives the
  precondition and not the operation: a forced apply still fails on the same
  malformed delta.

- **A fenced example is not an acceptance criterion — and there is now one
  parser saying so.** A spec that documents the criterion format writes a
  sample inside a code fence; the parser walked lines and never tracked
  fences, so a `[verified]` example citing `pkg/x.js` inflated the coverage
  denominator and answered `show <cap>-C2`. Underneath it: `lib/criteria.js`
  opens by claiming to be the single parser every surface reads criteria
  through, and `coverage-model.js` carried a second implementation. Fixing
  the fence in one of them proved the claim false — `show` counted one
  criterion and `coverage` counted three. The duplicate is gone.

- **A byte-order mark no longer erases a spec's title.** A file saved by a
  Windows editor opens `﻿# Spec — …`, and `validate` refused it for
  "carrying no title" while `show`, `spec list` and `coverage` read the same
  file without complaint — the surfaces disagreed about a file none of them
  had a real problem with, and the one that refused named a cause that was
  not the cause. The mark is now removed once, at the single door every
  module reads through. It matters beyond Markdown: `JSON.parse` throws on a
  leading mark, so an `index.json` written by the wrong editor failed with an
  error naming neither the cause nor the file.

- **The `--json` envelope names the operation, and answers when it refuses.**
  `command` ran the operation and its arguments together, so
  `doctrina why carteira --json` reported `"command": "why carteira"` and the
  field a consumer branches on took a different value for every capability —
  while `next --json` documents `command`/`args` as the contract. Arguments
  now land in `args`; a sub-operation like `spec list` stays whole, because
  the catalog is what tells a sub-operation from an argument. And an
  undeclared flag with `--json` now emits the envelope reporting the refusal
  instead of exiting 2 with an empty stdout and handing the consumer a parse
  error.

- **`doctrina search` folds accents, like the rest of the retrieval path.**
  It compared raw substrings, so an accent decided the answer: `search
  patrimonio` found nothing in a spec that says "patrimônio". Typing without
  the accent is the common case, and it was the one that failed. `search` was
  the last retrieval surface still deciding equality on its own terms
  (ADR 0040).

- **`doctrina clarify` answers a missing path with the usage class.** It
  returned the gate class for a path that does not exist, so an agent
  branching on the exit code read "the work is not ready" and had every
  reason to retry an invocation that cannot succeed unchanged (ADR 0018).
  It was the last straggler: `intake --file`, `init --intake-file` and
  `templates check --path` already answered `2`.

- **The test suite runs on a CRLF checkout.** This repository declares no
  line-ending policy, so a Windows checkout stores 519 of its 730 versioned
  files as CRLF — harmless to the CLI, which splits on `/\r?\n/` throughout,
  and fatal to nine test files that assumed LF. The local gate therefore did
  not run on the machine the work was being done on. No product code
  changed. The sharper half: three of those files performed a fixture edit
  with a `\n`-anchored pattern that matched nothing and then asserted
  against the result — green about a setup that had silently not happened.
  A fixture that transforms something is now held to having transformed it.
  The root cause is registered in `docs/*/deferred.md` with the narrower
  approach preferred over renormalising 519 files.

- **The shared name grammar has an owning capability.** `lib/names.js`
  arrived with no spec naming it, so `code-has-an-owner` refused the tree.
  The requirement that describes the rule now names the module, as the `cli`
  spec already does for `lib/commands.js`. The criterion still cites its
  test: ownership and proof are different questions.

- **One exit class for a reference that does not resolve, everywhere.**
  ADR 0018 declares five classes, and two of them tell a consumer different
  things: `1` is GATE ("fix the work, retry"), `2` is USAGE ("correct the
  invocation"). Measured over a name that does not exist, nine commands gave
  three answers — `1` in six, `0` in two, `2` in one. Typing a name wrong
  asks nobody to fix the work, and `decision scope 9999` exiting `0` was the
  worst of the three: it approved. `show`, `why`, `change check`, `spec set`,
  `decision accept`, `decision scope`, `analyze` and `context` now all answer
  `2`, joining `coverage --only`. `doctrina context <cap>` no longer prints a
  global pack under a scoped heading when the capability does not exist — it
  names the near miss and refuses, while a capability an open change is
  staging a delta for still counts as known, because writing that spec is
  exactly when the read is needed.

- **A view that finds nothing no longer refuses.** Of the CLI's listings,
  only `search` exited `1` when it found no match, following `grep`'s
  convention rather than Doctrina's own five-class contract. The `insight`
  spec says of this family that a view assembles what is there and never
  refuses anything: not finding is the answer, not a failure. `search` now
  says it found nothing and exits `0`, like the six listings beside it.

- **`doctrina review --diff` refuses a ref that resolves to nothing.** On a
  tree where `--diff HEAD` reported two breaks, `--diff nao-existe --strict`
  reported "no changes" and exited 0. The root cause is one message doing two
  jobs: git says "unknown revision or path not in the working tree" both for a
  repository with no commits and for a missing ref, so the failed diff was
  classified as an empty one. A CI job running `doctrina review --diff main
  --strict` therefore passed forever on a shallow clone with no local `main` —
  and review is the conformance gate that runs inside every close. A new
  `refExists` asks the question directly; outside a repository the gate still
  stays silent rather than accusing.

- **An active spec with no acceptance criteria no longer passes `validate`.**
  On one such tree `clarify` failed, `doctor` warned and `status` showed
  `0/0`, while `validate` said "ok all validation checks passed" and
  `coverage --strict` exited 0 — three surfaces knew, and the two a pipeline
  runs approved. The information was already in the tree; the gate that
  decides was the one not using it. Scoped to **active**, symmetrically with
  the two-axis status check: `Status: draft`, what `spec new` scaffolds into,
  stays the state for a capability still being drawn.

- **`doctrina coverage --only` refuses a filter that matches nothing.** On
  this repository, which declares over two hundred criteria, `--only
  naoexiste --strict` printed "no acceptance criteria found under
  `.doctrina/specs/`" and exited **0**. The sentence was false and the CI
  gate approved a measurement that measured nothing, so a job running
  `coverage --only billing --strict` stayed green forever once that
  capability was renamed or split. It is now a usage error (exit 2) naming
  the value and the capabilities that exist — the rule RT05 already applies
  to a contract selector matching zero targets. A tree with no criteria and a
  filtered capability with none of its own no longer share one sentence.

- **`doctrina close` claims only the gates it ran.** The closing line was a
  fixed string — "verified, archived, and validated" — printed on a close
  whose own step 7 had just said `skip   no .doctrina/verify.json`. The run
  announced that the build gate had not executed and then reported the change
  as verified, in the one sentence a human reads before approving. Each word
  now maps to a step and a skipped step loses its word and is named instead.
  Two steps made the same shape of claim over nothing — "every touched spec's
  Implementation header matches its coverage" with zero specs, and "no
  accepted ADR cites the touched capabilities" with no ADR on disk — and now
  report the absence, or say how much they checked.

- **The docs gate stops counting a citation as a change.** It reads what the
  author wrote — correctly, and for the same reason change 0058 subtracted
  the template's boilerplate — but could not tell "this command is the
  SUBJECT" from "this command CHANGES". A change that only reorganised
  headings in AGENTS.md was refused for `commands: close, templates`: the two
  its own proposal cited to describe the finding. It closed with `--force`.
  Two structural exclusions now: a **chore** produces no surface signal (the
  lane is the author's recorded statement that nothing behavioural moves, and
  `analyze` already reads it that way), and the proposal's `## Verification`
  section is skipped (it names the commands you will RUN). Every archived
  product change keeps its signals — a test pins that ratio.

- **An empty artifact no longer passes `doctrina validate`.** The existence
  check asks whether an indexed file is there, and a zero-byte file is there.
  Emptied to zero bytes, a spec, a proposal, a contract, a skill and
  `product.md` each reported `ok, 0 errors` — only an ADR was caught, because
  the header-vs-index comparison runs on the headers it FINDS, so a file with
  none is compared against nothing and agrees. Every artifact the framework
  owns must now carry content and open with a title. Third appearance of one
  pattern — absence is not approval — after `coverage` and `trace`.

- **The `--json` envelope tells the truth about the verdict.** `emitJson`
  defaulted to `ok = true, exitCode = 0`, and nine of its ten call sites
  passed neither — a command that builds its own payload emits *before* it
  returns, so the call site could not know the code. `doctrina coverage
  --strict` exited 1 while its payload said `"ok": true, "exit_code": 0`,
  and `exit_code` was 0 in **every** native payload the CLI had ever
  emitted. `ok` was right only in `validate`, and by accident: it passed
  `ok` inside `data`, where the spread overwrote the envelope's field. The
  entrypoint — the one place that knows the code, and why the captured path
  was always correct — now holds the payload and writes the envelope after
  the run. The docs say "Branch on those"; now you can.

- **Brace expansion in a glob says what it means.** Two defects in the
  dialect added for `**Source:**` declarations, found by auditing that
  change's own code. `globToRegExp` computed the expansion and used it only
  when it produced more than one alternative, so `src/{a}.js` compiled with
  its braces as literal characters and matched nothing. And the expansion
  closed on the first `}` rather than the matching one, so
  `src/{a,{b,c}}.js` became `["a}", "b", "c}"]` — matching `b`, missing `a`
  and `c`, inventing `a}`, and staying **silent** because something matched,
  so the dead-pattern check never fired over a declaration covering a third
  of what it claimed. Both fixed; an unmatched brace now matches nothing, so
  a malformed pattern is reported instead of quietly covering less.

- **`doctrina trace` no longer approves an empty tree.** `spec new` scaffolds
  the `Realizes:` header with a placeholder that cites no anchor, and the
  never-opted-in guard tested for the HEADER rather than for a cited anchor —
  so one scaffolded spec was enough to land in the normal report, where zero
  anchors rendered as `ok 0 of 0 intent anchors realized` and exited 0,
  `--strict` included. A green verdict over nothing, on the first read a new
  project gets about itself, while `doctor` read the same collection and
  warned. Participation now means citing an anchor id, and a report reached
  with no anchors is never clean. The bootstrap is still not nagged: a
  project that declared no provenance at all keeps its quiet exit.

- **An unknown flag is refused, never ignored.** Declaring each command's
  flags stopped the parser swallowing a positional; nothing ever CHECKED the
  declaration, so an unrecognised flag was simply dropped. On one tree,
  `doctrina coverage --strict` exited 1 and `doctrina coverage --stricts`
  exited **0** — the gate the operator asked for never ran, and the run was
  indistinguishable from success. A CI job with a typo in `--strict` stayed
  green forever over a tree the gate would reject. The CLI now exits 2
  (USAGE), names the flag and suggests the declared one on a near miss;
  `--help` still prints alongside a typo, and every flag every command
  declares is still accepted.

- **A change no longer carries an empty `specs/` directory.** It was created
  unconditionally as somewhere "ready" for deltas, and when the CLI could not
  name a capability nothing was ever written into it. `analyze` read that
  correctly as a metadata-only change, so nothing broke — the directory simply
  asserted that spec deltas lived there. Same principle as the adapter fix:
  an empty directory is not an absence. The delta writer creates its own path
  when there is a delta to put in it.

- **`doctrina report` names the cause that actually holds.** In a freshly
  `git init`ed repository it said "no git history available (not a
  repository, or git not installed)" — both causes false, sending the reader
  after an installation problem that was not there. It simply had no commits
  yet, which is what `metrics` said, reading the same state through the same
  `lib/git.js` door. `report` and `status --view report` now take the reason
  from that door too, so the three cannot disagree about one repository.

### Changed

- **`doctrina clarify` no longer mistakes a question for vagueness.** The
  vague rule matched the quantifier inside the interrogative "how many" —
  and a requirement that says "shall report how many contracts declared no
  rows" names exactly the number the command must print. Five of this
  repository's seventeen smells were that phrase, and the noise is what hid
  the one real finding among them: a requirement that said "name some of
  them" without saying how many (it now says eight, and `doctor` reads that
  number from a named constant). A rule also reads the tail of the previous
  line as context now, reporting only matches that begin on the line being
  scanned: prose wraps, and the same sentence used to get two verdicts
  depending on where the paragraph folded. `clarify --all` over this
  repository: 17 smells before, **0** after — every one of them fixed in the
  text rather than silenced with an annotation.

- **A `templates check` recommendation now states what it costs.** It
  recommended two AGENTS.md sections whose remedy worked — and on this very
  repository took the file from 147 to 155 lines, past a ceiling `analyze`
  refuses to raise because `agents-md-lines` is declared OUTPUT. One advisory
  gate resolved its own finding by walking into another gate's refusal, and
  neither mentioned the other. The finding now names the price and the cut to
  make first, and `templates update --write` **holds** that item rather than
  appending past the ceiling: it prints what it declined and why, leaves the
  file untouched, and applies its other updates. Making the room it asks for
  clears the hold, so the advice stays followable.

- **`doctrina review` can see the code it reviews (ADR 0027).** Which
  capability owns a changed file was inferred from three signals — the
  capability name as a path segment, the spec citing the path, the spec citing
  the basename — and measured over this repository, **80 of 92 source files
  matched none of them**: `commands/adapter.js`, `commands/work.js`,
  `lib/gates.js` among them. `review` runs inside every `close` and asks
  whether the spec kept up with the code; it was blind for 87% of it. Worse,
  the "this code belongs to nobody" note fired only when the WHOLE diff missed,
  so one incidental match under `docs/` silenced it for everything else — the
  review of an adapter change reported "Capabilities touched: docs".
  A capability spec now DECLARES its code in an optional `**Source:**` header
  of comma-separated globs (`*`, `**`, and `{a,b}` alternation, the dialect
  the contract's Selectors already used). A declaration outranks every
  inference; the heuristics stay as the fallback, so a spec without the header
  behaves exactly as before. `validate` warns when a pattern matches no file,
  and `review` names unclaimed files one by one. Coverage of this tree's map:
  12 of 92 before, every tracked file after — and it is a test now, not an
  impression.

- **`doctrina work` no longer leaves the tree failing `validate`.** It
  assembled the change's index entry by hand while `index rebuild` derived it
  from the proposal, so the `lane` field — added to the deriver and not to the
  writer — made every freshly opened change drift on the very next command.
  The ordering made it unfixable in place: `work` indexed the change *before*
  stamping the lane it had just classified, so at write time there was no lane
  to read. Now one constructor (`changeEntry`, in `scan.js`) builds the record
  for both, and `work` registers the change after the proposal is finished.
  `addChange` — the second constructor — is gone.

- **A no-op ternary in `scripts/check-docs.js` is gone.** Both branches of
  `path.relative(dir, full) === entry.name ? full : full` were the same
  expression, left behind by change 0059. It changed nothing and read as if
  something differed between the cases, which is the actual cost: the next
  reader spends attention looking for a distinction that was never there.
  Both implementations were run side by side over `docs/`, `docs/en/`,
  `docs/pt/` and the repository root — identical lists, in order.

- **`doctrina adapter remove` no longer leaves a configuration root behind.**
  It deleted the six files the `claude` adapter installs and left `.claude/`
  and `.claude/commands/` standing — zero files, two directories. `add` calls
  mkdirp on the way in, so `remove` now unmakes what it made on the way out:
  a directory it emptied is pruned, walking up and stopping at the first one
  that still holds anything, so a kept (edited) file or anything of yours
  keeps its whole chain alive. The spec's round-trip criterion had claimed
  this since before the fix, proven against `gemini` — a one-file adapter
  with no directory at all; the claim was wider than its evidence, and the
  only adapter that creates directories had never been through it.

- **`doctrina doctor` reports the two size budgets that are coupled.** The
  generated command-surface block is written INTO AGENTS.md, so one command
  added to the catalog spends a line of `agents-md-lines` AND a line of the
  block's own ceiling. Both are OUTPUT budgets, so `analyze` refuses — by
  design — the raise-the-ceiling fix, which leaves exactly one remedy: send
  less. That is a choice while there is slack and a scramble once there is
  none, and nothing added the two numbers up to say how much was left. The new
  `budgets` row prints the smaller of the two slacks, names what the next
  command will cost, and keeps the overflow warning for whoever goes past it.
  `surface-block-lines` is now declared in the system contract alongside
  `agents-md-lines`, and both are read through one resolver, so a ceiling is
  never a literal in one place and a row in another. The AGENTS.md template
  was cut from 149 rendered lines to 142: a freshly scaffolded project had one
  line of slack before its owner wrote anything, so the very sections the
  template tells them to fill did not fit.

- **This repository's context ceiling is 50000 tokens**, declared in
  `.doctrina/config.json` and in the system contract's Budgets table. The tree
  needs ~29000 with a full change backlog open, and at 15000 the `authoring`
  and `gates` packs were dropping eleven ADRs each to protect the number —
  paying for the ceiling with the content. `context-pack` is an INPUT budget
  precisely so this is allowed: `analyze` refuses a raise of an OUTPUT ceiling
  and deliberately does not refuse this one. The shipped default for a project
  that declares nothing is unchanged at 15000, and a test now binds the two
  homes together so the number cannot drift between them.

- **`doctrina decision accept` now requires the ADR to say something.** It
  accepted a record whose `Context`, `Decision` and `Consequences` were 100%
  template comment — and an accepted ADR is immutable, becomes a standing rule
  in `prime --rules`, and loads into every context pack it governs. `validate`
  warned afterwards, but only about missing `Evidence`, never about a body
  nobody had written. `analyze` has had exactly this guard over a change
  proposal from the start; the more consequential document was the one without
  it. A single line of real prose per section clears it — the check is for the
  mould, not for length.
- Accepting now re-derives the whole index entry from the file rather than only
  the status: the author writes the body between `new` and `accept`, and the
  indexed summary and scope come from that body.

### Fixed

- **`doctrina intake "<description>"` works.** The surface block describes the
  command as "store the intent", and passing the intent produced `error:
  description file not found:` followed by the author's whole sentence echoed
  back as a filename, with no mention of `--text` — the CLI blaming the reader
  for reading it. A value that cannot be a path is now read as the description,
  with one note on stderr naming the explicit form. The rule is deliberately
  conservative: anything that could be a path is treated as one, so a real file
  is never mistaken for prose, and a path that does not exist is still an error
  — one that now names the form that would have worked.
- `doctrina init --intake` follows the same rule, so the two commands answer
  the same input shape the same way: an agent that learned one is no longer
  surprised by the other.

- **A change no longer starts out with its title doubled.** Change 0052 fixed
  the PARSE; the generation still duplicated. Without `--title` the id's slug
  and the H1's title half were both the whole prompt, so a change opened on the
  default path said the same sentence twice and every read surface printed both
  — 133 characters of one `prime` line, the command whose entire value is
  density. The id is what a person types and what sorts a backlog, so it is now
  the prompt's first content words; the title is what a person reads, so it
  stays whole. Capping the slug rather than truncating the title is exactly
  what `--title` did by hand, and the reduction is deterministic — the shipped
  stopword list, no interpretation (ADR 0005).
- The CLI cannot write a good short name and does not try; it says once, on
  stderr, that `--title` gives one.

- **A non-goal written as prose is now read as one.** `product.md` carried a
  filled `## Non-goals` section, and `prime --rules` reported "none declared —
  add a `## Non-goals` section to product.md": it counted only bullets, while
  the section's own template comment — "Explicit things this project will NOT
  try to be." — asks for no bullets and invites prose. Rule C2, which this
  repository has a whole suite for: a finding may only name a remedy that
  resolves it, and this one named an act the author had already done. A
  paragraph is now one item, a blank line separates them, the template's own
  comment is never counted, and an empty section is told to be filled rather
  than created.

- **`contract check --json` stopped approving what its own payload called
  unchecked.** Change 0056 took the word *consistent* out of the human summary
  for an undeclared runtime surface; the envelope kept saying `ok: true`,
  because the only machine signal was the exit code — and that code is 0 by the
  deliberate decision of change 0029, an undeclared surface being reported
  rather than failed. Right for the status, wrong as the only signal: a
  consumer reading the envelope alone stood exactly where the human reader
  stood before 0056. The command now builds a payload — `contracts`, `checked`,
  `unchecked`, `declared_rows`, `findings`, and a `verdict` of `consistent` /
  `unchecked` / `failed` — the same shape change 0061 gave deprecation. Exit
  codes are unchanged, and the prose no longer prints ahead of the payload it
  describes.
- `jsonNative` may now be a predicate over a subcommand's arguments, so a
  module can be native for `check` and keep the captured envelope for `new`.
- The human summary agrees in number: "1 contract **declares** no
  Wiring/Selectors rows".

- **One box count, everywhere.** The same boxes, the same tree, the same
  instant, counted three ways: `prime` said "tasks 0/3", `next` said "6 open
  tasks", `change tick` listed eight. The cause was not "some count the closing
  steps" — `snapshot.js` required TEXT after the box, so the three empty
  placeholders `work` scaffolds were invisible to it, and the three it counted
  were the CLOSING STEPS rather than the work. An agent reading `prime` saw
  "0/3" and believed there were three written tasks.
- Six regexes for one grammar lived in six files. The box grammar now has one
  owner in the document model (ADR 0021 again), every surface reads it, and a
  placeholder counts as what it is: a task nobody wrote is a task nobody
  finished. A test refuses any new box regex outside that module.

- **The bootstrap door is visible at the moment it is needed.** The AGENTS.md
  `init` installs told the agent the trigger was "`.doctrina/intake.md` is
  `Status: pending`" — and `init` never writes that file, so the documented
  trigger could not fire on a freshly initialised project. `prime`, `next` and
  `doctor` named `doctrina intake` nowhere, and `next` offered instead the two
  hand-authoring commands the same hub says not to use.
- The fix is not for `init` to write an empty pending intake: that would be a
  mould passing for content, which change 0065 just made refusable. The
  condition is read from what IS on disk — no capability in
  `.doctrina/specs/` — as an action symmetric with the pending-intake one, so
  it renders wherever actions render. The hub now states that trigger, and
  names `work --from-diff` for a project adopting existing code (ADR 0010).
- **`verify --init` is no longer marked runnable.** Change 0064 marked it so;
  `next --run` then picked it, found no runner registered for `verify`, and
  errored where it should have said the next step needs a person. It writes a
  fail-closed placeholder somebody must replace with the project's real
  commands, so running it unattended was never the whole of what the action
  asks. A test now pins that every runnable action names a command `--run` can
  actually execute.

- **The scaffold stopped passing for content.** A spec that was entirely the
  mould passed `validate` and `clarify`; the machinery to tell them apart
  (`isUntouchedScaffold`) existed and was used in exactly one narrow place. The
  placeholder criterion `spec new` ships — `[unverified] <observable signal> —
  verified by \`path/to/test\`` — survived into an ACTIVE spec and surfaced
  days later as a coverage failure in the close of an unrelated change, because
  it resolves nowhere. `validate` now reports it, and says why it matters. The
  ruler change 0057 applied to headers is now a document-model function
  (`isUnwrittenSection`) that every reader of the mould shares.

- **`next` stopped answering "no open work" over a tree with five findings.**
  Same project, same instant: `doctor` reported five, each with a named remedy,
  and the command whose entire job is to answer "what now?" said there was
  nothing to do. It knew the change / ADR / index / intake / runtime / skill
  lifecycle and nothing about whether the gates were satisfied. Change 0037
  unified the views so they could not disagree; this is that unification
  reaching `next` — the same collection, with a view reporting and an action
  recommending.
- The practical cost was larger than the tidiness one: an adopting project that
  never ran `verify --init` closed changes forever with step 7 of the close on
  `skip`, its real build gate never executing, and nothing said so.
- The gate signals measure capabilities, so they stay quiet until one exists —
  a freshly initialised project is pointed at `intake` rather than asked to
  write acceptance criteria for capabilities it has not named. And the empty
  state now offers `intake` / `work`, not `change new` / `spec new`: the two
  hand-authoring commands AGENTS.md tells an agent not to use.

- **The docs gate stopped being inert for adopting projects.** It is blocking
  in `close` and exists for one thing — a change that alters documented surface
  only closes with the documentation for it — but it recognised a command by
  comparing against `COMMAND_NAMES`, *Doctrina's own* catalog. Measured against
  an adopting project, four of five surface changes produced zero signals: a new
  CLI command, a public HTTP endpoint, a renamed environment variable, a changed
  config key. Each closed with no documentation and no complaint, while inside
  this repository the same gate fired on nearly everything.
- The gate now reads the names the checked project declares in its own
  contracts — Ports, Environment, Wiring, Selectors, Interfaces — the same
  principle ADR 0023 set for the runtime: declared, never inferred. Surface a
  change is *adding* is not in the contract yet, so that is matched by shape
  instead (a route, an HTTP method in front of one, an environment-variable
  identifier). A project with no contract keeps Doctrina's catalog as the last
  resort and behaves exactly as it did.
- The remedy is quieter too: only a directory that actually holds prose is
  offered as a place to write prose, so `docs/assets/` — an SVG and nothing
  else — no longer turns up in the hint.

- **An ADR now follows the capability it governs.** Splitting a spec leaves the
  ADRs behind: change 0054 made `authoring` out of `cli` and all seven ADRs the
  new spec cites kept pointing at `cli`; `insight` and `scaffolding` had the
  same drift from earlier splits — thirteen citations in all, none reported.
- The cost was invisible because `Scope:` decided **membership** and then said
  nothing about **order**. An ADR reaching a capability through a dependency
  ranked exactly as high as one naming it, so with no `--for` query — every
  relevance term zero — the ADR *number* was the only tie-break, and worst-first
  dropped the oldest decisions. `authoring` lost ADR 0005 (the playbooks for
  `intake` and `work`) and ADR 0007 (the `ops` verbs it applies) out of its own
  context pack, while keeping ADRs that only reached it through `cli`.
- Named now outranks inherited, which outranks global; the thirteen scopes are
  corrected; and `validate` reports a spec citing an ADR whose scope does not
  name it, so the next spec split says so instead of quietly costing a pack its
  own decisions. ADR 0001 stays deliberately global — it adopts the AGENTS.md
  standard for the whole product, not for a capability.

- **The text caught up with the code.** Change 0047 moved the declared home
  of the context budget to `.doctrina/config.json`, and four places still
  pointed at `index.json`: the system contract — the artifact whose whole job
  is to declare the wiring — the `insight` spec's first requirement, and the
  precedence table in both `context-engineering.md` pages. `contract check`
  could not see it because it is prose inside a comment, and it is exactly
  the part that explains *why* that the next reader uses to decide.
- **AGENTS.md is back under the budget it declares.** 165 lines against its
  own 150-line OUTPUT limit. The generated blocks were within theirs (surface
  39 of 40); the hand-written half was the overflow — the half no gate
  measures. The contract's own words settle which way to resolve it ("exactly
  one honest response: send less"), so the prose was cut, not the ceiling
  raised: three template sections left empty in Doctrina's own hub became one
  filled section that states the stack, the layout and the commands that
  matter, and the repo description folded into the opening paragraph. 149
  lines.

- **A deprecation now reaches the machine.** Change 0049 announced a
  superseded command name on the real stderr, before capture — right for a
  piped stdout, which stays exactly what it was, but it meant the `--json`
  envelope's `stderr` array came back empty and a consumer reading only the
  envelope never learned the name it invoked is on its way out. Deprecation
  exists so consumers migrate, and this CLI's primary consumer is an agent
  reading JSON. The envelope now carries `deprecated: { use, since, why }`,
  present only when the invoked name is superseded, so a consumer branches on
  the key rather than on a string. The prose line on stderr stays for the
  reader at a terminal, and no command's stdout changes.

- **One answer per question, in both drivers.** A step declared in a gate
  sequence with no runner in the driver had two: `doctor` reported it
  UNCHECKED and named the command that answers it, while `close` started a
  second process running this same binary — the integration style change 0045
  had removed from `doctor` — down a path no declared step could reach, since
  every step has a runner and a test keeps it that way. `close` now reports
  the gap the way `doctor` does; `spawnStep` and the self-referential entry
  point are gone.
- **An export with no consumer is now drift, and drift is caught.** Eight
  exports under `src/lib/` were referenced by nothing at all — not by their
  own module, not by another, not by a test — and two of them were born in
  changes 0046 and 0050. Each extraction leaves a little public surface with
  no consumer and nothing noticed. Six were deleted, two path constants got
  the consumer they should always have had (the module that owns the path),
  and a drift test now holds the invariant, distinguishing a seam a test
  reaches for from surface nobody reaches at all.

- **The size of the command surface has one owner again.** The catalog is
  generated and owns how many commands and operations exist; the count was
  written by hand in four places, and all four disagreed with the catalog and
  with each other — `README.md` said 59 operations against 61 and dated the
  ADR set at 0001–0025 with 0026 on disk, `docs/en/README.md` and its
  Portuguese twin said 33 commands and 50 operations, and two source comments
  carried a count of their own. `scripts/check-docs.js` already had a check
  for this, but it looked only at the two root READMEs and only at the claim
  form "with N commands", so the drift happened underneath it.
- The check now covers operations as well as commands, both languages, every
  Markdown file under `docs/` as well as the root READMEs, and the documented
  ADR range against the highest decision on disk. The counts themselves stay
  in the prose — "38 commands, 61 operations, zero dependencies" is what a
  reader wants on the first screen — because what was wrong was not stating
  the number, it was stating it with nothing checking. Where the number was
  decoration rather than documentation (the `usage.js` and `metrics.js`
  comments) it is gone, replaced by a pointer to the catalog.

- **The docs gate's remediation now comes out of the project being checked.**
  The gate is portable — it accepts anything under `docs/` or a README — but
  the instruction it printed on refusal was not: it named `docs/en/` AND
  `docs/pt/` and the `keep-docs-en-pt-parity` skill, which exists only in
  Doctrina's own repository. An adopting project with no `docs/` and no
  Portuguese read that it had to translate its documentation. The hint now
  names the documentation homes the checked project actually has, and says "a
  README" for a project that documents nowhere yet; the close's rerun line no
  longer says "EN + PT" either. In this repository it still names both
  languages, because here they exist.

- **Coverage over zero criteria is no longer 100%.** The projection read
  `totalCriteria === 0 ? 100 : …`, so the first number a fresh project saw
  about itself — in `prime`, `status`, `report` and `handoff` — was a perfect
  score over nothing, while `doctor`, reading the very same collection,
  warned. Change 0037 unified the views so they could not disagree; this was
  the one number that still did. Absence is now `null`, every view renders it
  as "no criteria declared" the way `trace` has always said "no anchors
  declared", and `coverage --json` reports `pct: null`.
- **The `Realizes:` warning stopped arriving pre-armed.** The check fired
  only when the header was ABSENT, and the spec scaffold never leaves it
  absent — it writes a placeholder, and any value silenced the check. So in
  the normal flow the check was dead code, and the cost landed on `trace`,
  which reported the intent as dropped far from the cause. A header value
  that is still the shipped template's placeholder now counts as absent
  (`isPlaceholderHeaderValue`, in the document model). The deliberate escape
  hatch is unchanged: `n/a — <why>`, written by a person, still silences it.

- **The `contract check` summary stopped approving what it had just called
  unchecked.** Change 0029 established that a contract declaring no `Wiring`
  and no `Selectors` rows is reported as UNCHECKED, never as passing. The
  per-contract line obeyed. The summary — the line a CI log keeps and the
  close prints — still read `ok N contracts consistent` over exactly that
  state, while `doctor` called it "unchecked" and `triage` called it
  "UNCHECKED, not verified". Of the three surfaces reading the same
  collection, the one that lied was the one that runs as a gate.
- The summary now counts the unchecked contracts and names them, the word
  *consistent* appears only when something was actually checked, and a
  passing run reports the declared rows that hold. It stays exit 0: an
  undeclared surface is reported, not failed.

- **A comment is annotation, not content.** Three readers of the same
  on-disk grammar disagreed about HTML comments, and two of them were wrong.
  The docs gate read the `RANKED GUESS` note that a guessed spec delta
  carries — it names `doctrina work`, it is not template text, so the
  boilerplate subtraction never reached it — and every change opened on the
  default path arrived at the close's documentation step carrying a phantom
  `commands: work` signal and was refused. And `doctrina show <cap>-RN`
  counted the five-line EARS legend the spec scaffold writes inside a
  comment, so on any spec `spec new` had created, `R1..R5` returned the
  syntax legend and the capability's first real requirement was `R6`. Only
  `extractOps` had it right, and it stayed right because its rule was
  written down where nobody else could see it.
- The document model now owns that rule (`commentRanges`, `isInsideComment`,
  `maskComments`), and the three readers share it. Masking blanks a comment
  in place — same length, same line count, every surviving character at the
  same offset — so it is a positional skip, not a rewrite: an op value that
  legitimately contains `<!-- illustrative -->` still applies verbatim.
- `doctrina show --help` now states how its positional `R` numbering relates
  to the per-section numbering a delta's `replace-requirement` uses, since
  the two count different things on purpose.

- **The change title stopped coming out doubled.** A proposal's H1 is
  `# Change <id> — <title>` and the id itself contains hyphens, so the parser
  that read the id as `[^—-]*` stopped at the id's FIRST hyphen: every
  multi-word id — the norm `work` generates — printed the slug glued in front
  of the title in `prime`, `handoff` and `report`. Four copies of that parse
  existed and two of them were wrong, in two different ways: the other broken
  variant accepted a bare hyphen with no spaces, so a heading with no
  separator had the id's last segment read as its title.
- One parser owns the grammar now (`parseChangeTitle`, in the document model
  ADR 0021 names), and all four callers read it from there. The separator is
  a dash WITH whitespace on both sides — an id's hyphens never have that,
  which is the whole ambiguity — so a hand-written `-` still reads correctly
  and requiring an em dash would have cost compatibility for nothing.

### Added

- **`doctrina init` takes the intake inline.** `--intake-text "<text>"` is
  the file-less form of `--intake <file>`: one command scaffolds the tree,
  stores the description verbatim and prints the bootstrap playbook. Both
  commands stay — `intake` is still the door for a project that already
  exists — but onboarding is one moment, and the reason it was two commands
  is architectural (`init` refuses to read language, ADR 0005), which is not
  a reason to charge the user two steps for it.
- Either intake flag written without a value is a usage error that scaffolds
  nothing, rather than a project quietly created without the intake its
  operator asked for; passing both is a usage error naming them as
  alternatives.
- One documented difference between the merged path and the sequence, and it
  is the point: `init` fills AGENTS.md's one-line description from the
  intake, which it can only do while holding the intake at scaffold time. Run
  as a sequence, `intake` arrives after AGENTS.md is authored and does not
  rewrite it.

- **The two instruments the project already runs start reaching a reader.**
  The metrics snapshots are a time series versioned in the repository, and
  the only thing that ever read them was a delta against the most recent one
  — a year of measurement answering "better than last time?". `doctrina
  metrics --trend` now reads the whole series: every snapshot in date order,
  then the movement from the first to the last, so a rate that drifted up for
  months and dipped once reads as what it is.
- `doctrina report` carries the period's revert rate and re-edit rate, from
  the same snapshot `metrics` renders for that window — `lib/metrics-model.js`
  is now the one definition, so the two surfaces cannot state different
  numbers for the same period.
- `doctrina doctor` reports how many catalog operations were never invoked,
  and names some — but only when the usage log exists. The log stays opt-in,
  local, argument-free and network-free; `doctor` reads it and never creates
  it, and a project without one behaves exactly as before.
- No gate on any of it. Every gate in the framework can say what is wrong and
  which command fixes it (ADR 0008); "the revert rate rose 3 points" names
  neither, and both rates move with team size, cadence and how the window was
  drawn — this repository's own re-edit proxy sits at 95.8% during a run of
  small changes to the same files. The output says it is a direction, not a
  verdict, and `docs/*/validation.md` stays the place where a person turns
  the numbers into a decision.

- **The command surface starts shrinking, by merging rather than guessing.**
  The generated block carries a hard 40-line budget so that adding a command
  forces the question "what comes off?" — and for two releases the answer was
  "nothing", while the budget was met by compressing a whole moment onto one
  line. Two commands are now deprecated, and both are merges into a survivor
  that already does everything they did:
  - `doctrina constitution` → `doctrina prime --rules`. The standing rules
    are a view of the shared collection; both names render it, so the outputs
    are byte-identical by construction.
  - `doctrina change diff <id>` → `doctrina change check <id> --verbose`.
    `check` already executed every ops block against the target spec; it now
    prints the same per-delta preview as well.
- A deprecated name keeps working and warns once, on **stderr** — a warning
  that corrupted the output it warns about would be a breaking change wearing
  a deprecation's clothes. It leaves the surface block, because that block is
  the list of commands to reach for, and `validate` no longer reports its
  absence as documentation drift.
- **ADR 0026 sets the bar for retiring a command: demonstrated redundancy, not
  a usage count.** `clarify` was the third candidate and it stays: the
  bootstrap playbook invokes it on every project, and it makes no claim to
  detect ambiguity — it runs a fixed checklist, which is the cheap half of the
  job. Usage counts can show a command is unloved; only redundancy can show it
  is unnecessary.

- **`doctrina report --agent-changelog` drafts the AGENTS.md "What changed"
  block.** That block is at most five bullets telling an arriving agent what
  it must now DO, and it was an object literal somebody edited by hand at
  every release, in parallel with a 57 KB prose CHANGELOG describing the same
  changes for people — the comment above it already admitted the approach
  "worked once and does not scale". The draft proposes one candidate per
  archived change that touched a documented surface (a command, a flag, an
  exit code — the signals the docs gate already extracts), newest first,
  capped at the block's five bullets, windowed since the last tag and stating
  which window it used.
- It proposes; a person cuts and rewrites. The draft knows which surface a
  change touched, not what an agent must do about it, and that judgement is
  not one the CLI makes (ADR 0005). A change that touched no documented
  surface proposes nothing, and candidates over the cap are listed rather
  than dropped — the cap is AGENTS.md's line budget, so the answer is to
  choose, not to raise it.

- **One configuration surface, and a readout of it.** Five files configured a
  project and only one had an `--init`. Two of them — `config.json` (the
  language) and `rules.json` (the project rules) — were created by nothing,
  named in no surface block and reported by no command: they existed only for
  someone who had read the CLI's source. The symptom that found it was a
  pt-BR project sitting permanently red under `clarify` with no way to learn
  why. `.doctrina/config.json` is now the declared home for the language, the
  context budget and the project rules; `lib/config.js` is the one reader,
  and it resolves each option from the declared home, then the legacy one,
  then the built-in default — reporting which of the three it used.
- Nothing has to move: `context_budget` is still read from `index.json`'s
  `config` block and rules from `.doctrina/rules.json`, and the declared home
  wins per OPTION, so a project can migrate one at a time. Removal will be
  announced before it happens.
- `doctrina init` scaffolds the file, and it declares nothing — it documents
  the options and their defaults. A scaffold that restated the defaults would
  make the file lie twice: `doctor` could no longer tell a choice from a
  default, and a written default would silently outrank a legacy declaration
  in a file the project never edited.
- `doctrina doctor` gained a `config` row: one line per option with its
  effective value and the file it came from. Advisory — a default is not a
  fault. `verify.json` deliberately stays separate: it declares executable
  checks, not preferences.

- **The archive ledger becomes a source you can read.** `LEDGER.md` records,
  per line, the date, the change id, the title and the capabilities that
  change touched with the operation on each — the only record in the tree
  written in capabilities rather than files. Two things read it: an id set in
  `decision scope` and a cross-check in `validate`, each with its own regex,
  while `metrics` derived everything from git, which knows about files and
  nothing about capabilities. `lib/ledger.js` now owns the grammar for both
  directions: the three writers (archive, abandon, a waived gate) append
  through it, and the parse is deliberately tolerant, because the file's own
  header invites humans to edit it — a line outside the grammar is read as a
  note and skipped, never rewritten and never fatal.
- Three surfaces now read it, all advisory: `report` lists capability churn
  for the period, `review` notes a touched capability that has landed several
  changes in the last 60 days, and `close` names the capabilities that declare
  a dependency on the ones the change touched, with their coverage. The churn
  number carries no verdict — a capability that moves often may be badly drawn
  or may simply be where the work is, and nothing here can tell those apart
  (ADR 0005). The dependents stay outside the gate: the close scopes coverage
  to what the change touched precisely so a deferred spec elsewhere cannot
  block it, and widening that scope would hand the problem back.
- A docs gap closed with `--force` is now written in the ledger's own entry
  grammar instead of as loose prose: a waived gate no reader can find is the
  same as an unrecorded one.

- **`doctor` stops spawning itself.** It called two collectors in process and
  answered three of its rows by running this same binary again — `validate
  --json`, `index rebuild --check`, `verify --clean` — and parsing its own
  output back: two integration styles inside one command, three extra Node
  processes per run, and a failure path ("did not produce a report") that
  existed only because of the choice. The checks those rows wanted are now
  collections in `lib/`: `collectValidation` (the structural gate),
  `collectIndexDrift` (index ↔ tree), and `collectReproducibility` (the
  clean-checkout lint). `validate`, `index rebuild` and `verify --clean`
  render them; `doctor` reports them. One process per run, proved by the
  project's own usage log — four samples before, one now — and the
  diagnostic and the gate can no longer answer the same question
  differently, because there is only one answer.
- `collectValidation` takes `fix` as an option and RETURNS what it repaired
  instead of printing it, so the caller decides. `doctor` never passes it: a
  diagnostic that repaired the tree while reporting on it could not be run to
  find out what is wrong.

- **The `cli` spec split into `cli` and `authoring`.** Its third split, and
  the same seam each time: the surface on one side, a kind of work on the
  other. At 475 lines against a 400-line cap it took 8,636 of its own pack's
  15,000 tokens, and once the change in focus was added the irreducible core
  reached 13,295 — `context` began omitting the global ADRs that are supposed
  to appear in every pack. `cli` keeps the surface and the conventions every
  command shares (the executable, help and version, flag declaration and
  parsing, the five exit classes, the JSON envelope, the git door, the
  lexicon, the usage log); the new `authoring` spec takes the commands that
  write the tree — `intake`, `work`, `spec`, `change`, `decision`,
  `contract`, `skill`, `intent` and `triage`. Every requirement and criterion
  moved verbatim — 67 event-driven requirements became 21 + 46, 38 criteria
  became 28 + 10, nothing reworded and nothing dropped — per the repository's
  own `split-an-oversized-spec` skill. `cli` is 249 lines, `authoring` 317,
  and the `cli` pack is back to 95% of budget with no artifact omitted.

- **The spec delta is scaffolded on the default path too.** `work` prefilled
  `**Operation:**` only under `--capability`, so on the ordinary path the
  agent still hand-wrote the one file whose missing header used to surface
  days later at the closing `analyze`. The delta is now scaffolded whenever
  the CLI can name the capability — pinned, or ranked first by term overlap
  with a margin over the runner-up — and the ranked case says in the file
  that it is a guess, naming the score it won on, the capability it beat,
  and the one command that removes it. The playbook's spec-delta step says
  the same, on `--resume` as well, where the mark is read back from the file.
- The margin is a whole matched term (`CONFIDENT_MARGIN`, in `lib/lexicon.js`
  beside the density cap it derives from): the smallest gap the ranking's
  length tie-breaker cannot produce on its own. Below it nothing is written —
  a coin toss placed in a folder is worse than no file. A ranked delta is
  always `MODIFIED`, because the ranker only ever sees specs that exist, and
  `--chore` and `--from-diff` scaffold nothing.

- **The runtime gate runs in the close and in CI.** `lib/runtime.js` held
  RT01-RT05 and no default driver executed them: `close` did not run them,
  `validate` only under `--runtime`, and the published action not at all —
  so the one class of break every structural gate is blind to (a contract
  whose declared wiring, enum or selector no longer matches the running
  system) reached a green pipeline. `doctrina close` now runs a `runtime`
  step after `apply`, and `action.yml` runs `doctrina contract check`
  alongside the other gates. No new check and no second implementation:
  the same findings `contract check`, `validate --runtime`, `triage` and
  `doctor` already render.
- Severity decides the level in the close: an `error` blocks, a `warn` is
  reported and the close continues. A project with no contracts prints one
  line and passes; contracts declaring no `Wiring`/`Selectors` rows are
  reported UNCHECKED rather than passing, because silence is the absence of
  a declaration, not proof that the wiring holds.
- `.doctrina/verify.json` gained the matching `contract-check` entry, so the
  local verify set stays equal to what CI runs.
- **One gate map, for sequences as well as transitions.** ADR 0017 promised a
  single declaration of which gates guard what; `lib/gates.js` delivered it
  for `apply`/`archive` and stopped there, while `close` carried an array of
  ten steps, `doctor` eight hand-written rows and `action.yml` its own YAML.
  `SEQUENCES` in `lib/gates.js` now declares all three, naming each step, its
  level (blocking / advisory / forceable) and the command that re-runs it;
  `close` and `doctor` render that declaration instead of their own lists, and
  a step declared with no bound handler still runs, via the command the
  declaration names.
- **The `Implementation:` header is derived, not remembered.** `coverage`
  already computed, per spec, how many acceptance criteria cite proof that
  resolves — the definition of `verified` — while the `work` playbook asked the
  agent twice to advance the field from memory. One derivation now feeds three
  surfaces: `validate` warns when the written header disagrees with the
  arithmetic, `close` prints the `set-header Implementation:` op for the
  capabilities the change touched, and `doctrina spec set <cap>
  --implementation auto` applies it. No gate rewrites the header itself.
  Silenced by a note after the state word (the existing declared-deferral
  escape hatch) and by `implemented` where the count supports `verified` — the
  rung that means "the code is there; I have not certified it".

- **One collector, four views.** `status`, `prime`, `handoff` and `report`
  answer the same question in different shapes, and each collected the tree
  for itself — reaching into the others' command modules for the parts it did
  not collect (`prime` -> `status`, `handoff`/`report` -> `prime`, all three ->
  `coverage`/`trace`). Twenty such edges across fourteen modules, and two of
  them ran backwards: `lib/scan.js` and `lib/gates.js` imported from command
  modules, one edge short of a cycle. State is now collected once by
  `lib/snapshot.js` and rendered by pure functions in `lib/views.js`; the four
  commands are formatters over it, and each is equally reachable as
  `doctrina status --view <name>` with byte-identical output.
- Nine libraries were carved out of command modules (coverage, trace,
  constitution, analysis, templates, work, triage, intake, change), and two
  tests now enforce the direction: no command module may import a binding from
  a sibling, and no library may depend on a command. Driving another command
  through a namespace import stays — that is `close`/`watch`/`upgrade`
  sequencing whole commands, not reaching into their internals. Recorded as
  ADR 0025.

- **Playbooks are templates.** `printPlaybook()` was ~100 lines of literal
  `console.log` — including the documentation of the ops grammar — and the same
  procedure was written out again in AGENTS.md and twice in the workflow docs.
  Four homes for one fact, and no way for an adopting team to say "our close
  has an extra review step". The work, chore and bootstrap playbooks now live
  in `.doctrina/templates/playbooks/` and resolve project-over-bundled per file
  like every other scaffold (ADR 0019); `templates check` verifies each still
  resolves and is well-formed.
- The migration is faithful, and proved so: goldens captured from the previous
  implementation before a line of it moved, and every variant — work, chore,
  pinned capability, thin prompt, bootstrap — asserted byte for byte against
  them, ANSI colour codes included. Colour is inline markup expanded *before*
  substitution, so a prompt can never inject it; every variable part is
  pre-rendered into a plain token, so a template stays a document rather than a
  language with conditionals in it.

- **A manual sign-off expires.** `verify --signoff` recorded `{date, note}`,
  nothing but `verify` ever read the file, and the signature held forever — so
  the one deliberate escape hatch from the build gate was also the one place a
  green gate could lie indefinitely: sign off "the error copy reads well",
  rewrite every message the next morning, and the gate still said yes. That is
  ADR 0008 turned on the escape hatch itself.
  A record now carries the commit it was made at and the `paths` the check
  declares it covers (declared, never inferred). `verify` reports four states —
  **fresh** (passes), **expired**, **unverifiable**, **pending** — where only
  fresh passes and the other three warn by default and fail `--strict`, which
  is the rule `pending` already followed. Uncommitted edits count too; a change
  outside the declared paths does not.
- A signature made before this existed carries no commit, so it reads as
  **unverifiable**: not trusted, and not accused of being stale either, since
  nobody can know that it is. One re-signature clears it, and `--signoff` warns
  at signing time when a check declares no `paths`.
- `status`, `prime`, `handoff`, `report` and `doctor` now separate executed
  proof from signed proof, so a green total cannot hide how much of it was a
  person's word.

- **The `gates` spec split into `gates` and `insight`.** It had reached 424
  lines against its own 400-line cap and occupied two thirds of every context
  pack it appeared in, pushing those packs to the 15,000-token ceiling until
  `context` began omitting ADRs — and the three changes before this one each
  had to shrink their own delta to fit, which treats the symptom. The seam is
  the one the spec's Purpose always described: a GATE reads the tree in order
  to refuse; a VIEW assembles what is there and refuses nothing. `gates` keeps
  the checks and their drivers; the new `insight` spec takes context assembly
  and the read-only commands (`context`, `search`, `show`, `status`, `prime`,
  `handoff`, `report`, `why`, `constitution`). Every requirement moved
  verbatim — nothing reworded, nothing dropped — per the repository's own
  `split-an-oversized-spec` skill. `gates` is 333 lines, `insight` 149, and no
  pack omits an artifact any more.

- **One door to git, one lexicon.** Two abstractions had been built and then
  not adopted. `lib/git.js` was written to be the single door, and two modules
  used it while four carried their own "which files changed" — each reading a
  non-zero exit as an empty list rather than a refusal, so "not a repository"
  and "clean tree" looked identical to all of them. `changedFiles(root, opts)`
  is now that answer, with the semantics that genuinely differ between callers
  as options (compare against a ref, count untracked files, include a branch's
  earlier commits via the merge-base) rather than as four implementations.
- `lib/lexicon.js` holds the whole vocabulary the CLI reads natural language
  with: the fold, the EN+PT stop words, the relevance tuple, and the
  fix-shaped patterns that had been living byte for byte in two modules.
  `work` ranked a prompt with one stop list while `context --for` used
  another — in a flow whose own playbook runs them back to back. They now
  agree by construction, and the score `work` prints is a projection of the
  tuple `context` orders by, not a second calculation. Two structural tests
  fail on a fifth private git call or a second stop list.
- Ranking therefore changed, deliberately: retrieval drops the verbs every
  prompt carries ("add", "new", "create", "implementar") alongside the
  grammar, since neither says anything about which capability a prompt is
  about.

- **The close reviews itself.** `doctrina review` is the richest conformance
  analysis the project has — capabilities whose code moved while their spec
  stood still, dependants a change affects, coverage gone dangling — and no
  driver invoked it, so it only ever ran when somebody typed the command. It
  now runs inside `doctrina close`, **before the apply**, where a finding can
  still change what gets written into a spec.
  Advisory for now, and enforced as such: its exit code is discarded, because
  an advisory step that could still move the close's result would be advisory
  in name only. `review` raises a break for every capability with touched code
  and an unchanged spec, and some of those are legitimate — a refactor that
  changes no behaviour should not have to edit a spec to prove it. That noise
  gets measured before it is allowed to refuse anything; `review --strict`
  remains the door for a project that wants CI to block today.

- **The lane a change was born in is recorded.** `doctrina work` classified
  every prompt, decided whether to hold it, printed the signals that matched —
  and threw the verdict away. So an archived proposal never said which lane the
  change came from: no report could describe what kind of work a team does, and
  the classifier had no set of right and wrong answers to be calibrated
  against. Proposals now carry
  `- **Lane:** product (confident; signals: add, export)`, the index records
  it, and `doctrina report` aggregates the mix for a period.
- **Disagreements are recorded too** — `— opened anyway (--force)` when the
  operator overrode a hold, `— opened as chore` when they chose another lane.
  Recording only the agreements would build a calibration set made entirely of
  the cases that need no calibrating. A change with no recorded lane counts as
  *unknown*, never folded into one it might not belong to.
- The field is history, and enforced as such: no gate reads it, and a proposal
  carrying a nonsense lane behaves exactly like one carrying none.

- **The on-disk grammar has one owner.** ADR 0021 declared a single document
  model that owns how a Doctrina artifact is read off disk, and three parsers
  lived outside it — skill frontmatter in `commands/skill.js`, the two delta
  parsers in `commands/change.js` — which `lib/scan.js` then imported FROM,
  inverting the layering. The edge went away with the collector work; the
  parsers now live in `lib/doc-model.js` itself, and the structural test pins
  both halves: no library may depend on a command, and no second module may
  define a parser the model owns.

- **`doctrina ci --emit github`** writes the composite action from the same
  declaration. The action stays versioned — a project writing
  `uses: <owner>/<repo>@v1` has no CLI to generate it with — and a drift test
  compares the committed `action.yml` to the emitter byte for byte, so a stale
  pipeline fails the suite instead of shipping.

## [0.15.1] — 2026-09-04

Defects that dogfooding 0.15.0 on this repository surfaced within hours of
shipping it — first in the runtime surface itself, then in the machinery
around it once the surface was in use. No new capability: every item is
something 0.15.0 (or an older release) claimed and did not deliver.

### Fixed

- **RT02 advised a remedy the artifact could not express.** This
  repository's release workflow exports `NODE_AUTH_TOKEN` from
  `secrets.NPM_TOKEN` — a deliberate rename, because the name is npm's.
  `contract check` correctly flagged the risk and then said "record the
  intentional rename in the Wiring row", which was impossible: `Origin`
  was compared exactly against `vars`/`secrets`, so writing
  `secrets:NPM_TOKEN` dropped the row out of the check entirely and took
  RT01 with it. The result was a permanent, unclearable warning — which
  teaches readers to ignore warnings, the opposite of the point.

  `Origin` now accepts `<origin>[:<source>]`. RT02 stays silent while the
  workflow reads the declared source and warns the moment either side
  moves; RT01's remedy quotes the declared source, so the `env:` line it
  tells you to paste is the one that works. A bare origin behaves exactly
  as before, and an **origin** mismatch remains an error either way —
  that one is never intentional.

- **An `expect` guard silenced the check it guarded.** A check declaring
  an output expectation ran with its output captured and echoed only once
  it finished — about forty seconds of blank terminal on this project's
  own suite, and worse on anything slower. Reading a check's output and
  showing it are independent concerns: the run is now teed, streaming to
  the terminal as it arrives while a copy accumulates for the match.
  Checks without an expectation are untouched.

- **Declaring a source no longer disables the empty-vs-unset check.** The
  first cut of the fix read the `Origin` cell raw in `checkEmptySemantics`,
  which would have made `secrets:NPM_TOKEN` fall out of the injectable set
  and silently switch RT03 off for that row — the same defect wearing a
  different hat. Caught by a test written for exactly that.

- **A patch erased its minor's agent-facing summary.** The
  `doctrina:changed` block in AGENTS.md *replaces* its predecessor rather
  than accumulating, and it rendered only the current version's own entry
  — while a test required every shipped version to have one. So any patch
  was forced to write an entry, and writing one wiped the release that
  introduced the commands: an agent upgrading 0.14.0 → 0.15.1 would read
  one bug fix and never learn `triage` exists. The block now renders the
  current **minor series**, newest first, capped at the five bullets the
  150-line AGENTS.md budget allows; a patch lists only its own delta and
  the series carries the rest. Truncation drops the oldest by rule instead
  of by an author quietly cutting a line to fit.

- **`change archive` accepted what `change apply` had just refused.** The
  gate map excluded the whole `structure` gate from `archive`, for a
  correct reason: one of its checks ("an ADDED delta's target must not
  already hold real content") is proof of a problem before an apply and
  proof the apply *worked* after one. But excluding the gate wholesale
  also dropped the hollow-proposal check, which has no such problem — so a
  change refused by `apply` for an unwritten `## What` could be archived
  anyway, and stamped `Status: applied`. Observed on change 0030 of this
  repository, one release after its own history recorded six hollow
  proposals reaching the archive. Structural findings now carry a scope,
  and `archive` requires a new `integrity` gate: every structural question
  except the three that only mean something before an apply.

- **The lane classifier read work *on* the machinery as an incident *in*
  it.** Both misreads came from matching domain nouns as if they were the
  act: "declare the release workflow wiring in a contract" scored RUNTIME
  on *workflow* and *wiring*, and "so an intentional rename stops warning"
  scored CHORE on *rename* — a noun. Authoring verbs (declare, document,
  record, specify, define) now weigh toward the ceremony lane whatever
  nouns surround them. Both real prompts classify correctly, and an actual
  "rename the helper file" is still a chore.

- **Cosmetic:** the runtime row read "1 declared row hold".


## [0.15.0] — 2026-09-03

Field review of 2026-09-03, written by an agent operating Doctrina on a
downstream Behave + GitHub Actions + dotenv repository. Its verdict:
Doctrina is strong as product memory and a scope brake, and weak as
**runtime** guidance. The index assumes truth lives in versioned
Markdown; the operational half never did. It lives in a job's `env:`
block, in an absent `${{ vars.X }}` collapsing to the empty string so a
`getenv(NAME, default)` default silently never applies, in an enum the
contract declares and no code validates, in hook ordering, and in a test
selector that matches zero cases and exits 0. None of that is EARS, so no
gate could see any of it — and `work` was the answer to every request, so
each of those incidents became a change with a proposal, tasks and a spec
delta before anyone read the YAML.

Two decisions frame the release: the runtime surface is **declared, never
inferred** (ADR 0023 — Doctrina learns no CI system, test runner or
language; every check reads a glob, pattern or origin the contract
declares, so SC1's zero-dependency promise and the "not a CI/CD system"
non-goal both hold), and a request is **classified into a lane before it
is scaffolded** (ADR 0024).

### Added

- **`doctrina triage ["<prompt>"]`** — classifies a request as PRODUCT,
  RUNTIME or CHORE before anything is scaffolded, and runs the runtime
  checks with or without a prompt. Deterministic term matching that
  prints the signals it matched: a hint, never a refusal (ADR 0005).
  PRODUCT is the default and must be *beaten*, so an ordinary feature
  request that mentions a "job" is never diverted into a diagnosis.
- **Runtime contract declarations** — the contract artifact gains
  **Wiring** (variable → origin → workflow → job/step → consumer),
  **Selectors** (selector → source glob → pattern → used by) and
  **Budgets** (limit → direction → value) tables, plus a `Values` column
  on Environment. Every section is optional, so contracts written before
  this parse to empty declarations and check exactly as they did.
- **Runtime checks in `contract check`** (also surfaced by `triage`,
  `validate --runtime` and `doctor`, all from one module so they cannot
  disagree):
  - `RT01`/`RT02` — a variable declared with origin `vars`/`secrets` that
    no `env:` block in the named workflow exports, or that the workflow
    reads from a different origin or name. The "I set the secret in
    GitHub and nothing happened" class.
  - `RT03` — a consumer default that only applies when the variable is
    *absent*: CI injects the empty **string**, which is present, so the
    documented default never fires. A textual lint, and the finding says
    so (`getenv(X, d)`, `environ.get(X, d)`, `process.env.X ?? d` — never
    `||`, which is already empty-safe).
  - `RT04` — a declared `Values` enum an `.env.example` violates (error),
    or that the consumer never mentions (warning: an enum nothing
    validates).
  - `RT05` — a declared selector matching zero targets, which makes a
    dispatched run execute 0 cases and still exit 0. Names the near-miss
    when only the separator differs (`smoke-test` vs `smoke_test`).
- **Output expectations in `verify`** — a check may declare
  `"expect": { "fail_if_output_matches": ..., "require_output_matches": ... }`,
  so a run that exits 0 having executed **nothing** fails the gate. The
  project declares the line that proves its run was real; Doctrina
  supplies no patterns and knows no runner. An uncompilable pattern fails
  at config time with exit 2, never silently.
- **Ordered pipeline requirements** — a spec may declare a
  `### Pipeline` block of numbered steps and the artifact each hands on.
  EARS states every event-driven requirement independently and says
  nothing about sequence, so a consumer and its producer both pass while
  the consumer reads the previous run's file. `validate` enforces the
  invariant a numbered list cannot: a step may only require what an
  *earlier* step produced (`PL01`–`PL03`; `(external)` declares an input
  from outside).
- **Orchestration acceptance criteria** — a criterion marked
  `[orchestration]` is proven by a fail-closed **verify check**
  (`` `verify:<name>` ``), not by a resolving citation. A cited check with
  no `expect` guard is reported **unguarded** and fails
  `coverage --strict`: citation is the right proof for "this function
  behaves" and the wrong one for "the pipeline ran at all".
- **`doctrina skill suggest --from-error <text|file>`** — drafts one
  skill from the failure on screen *now*, filling the `when:` trigger
  from the error's own paths, identifiers and distinctive terms. The
  procedure stays the author's to write.
- **`doctor --env` / `triage --env`** — the local `.env` against the
  declared names and enums, reporting membership only. A rejected value
  is **never printed**, so the output is safe to paste.
- **Budget discipline in `analyze`** — a change that resolves an overflow
  by raising a declared **output** ceiling is refused: that buys headroom
  by truncating what mattered. Raising an *input* ceiling stays an
  ordinary trade-off.

### Changed

- **`work` holds a runtime-shaped prompt** before scaffolding anything,
  with exit 3 (a precondition — the work may be fine, it has simply not
  been diagnosed) and points at `triage`. `--force` opens the change
  anyway; `--chore` is the lane for wiring the spec already covers.
- **`next` ranks a broken runtime declaration above every artifact
  chore** — after a job goes green having run nothing, "open a change on
  the observability capability" sent the agent to polish an empty-state
  message while the cause sat in a file no action named.
- **`context --for` ranks on-demand skills** by the task's match against
  their trigger and marks the ones that match. Alphabetical order is the
  wrong order for a list whose job is "fire the right one".
- **`validate`** warns on a skill whose `when:` names nothing concrete —
  a trigger written as prose can never be matched, so the skill is loaded
  only by someone who already knew it existed. `--runtime` folds the
  runtime gate into the structural one.
- **`contract check`** reports a contract with no Wiring or Selectors
  rows as **unchecked**, never as passing: silence is not proof.
- **Table cells now honour escaped pipes** (`\|`), so a declared enum
  like `none\|critical\|serious` survives parsing.


## [0.13.0] — 2026-07-19

Operator-review follow-ups (external agent review of 2026-07-19, written
from ~35 changes of end-to-end operation on a 0.12-era project) plus the
upgrade-fidelity gap. Two structural themes: (1) the MODIFIED delta merge
was still manual for the dominant case — inserting EARS bullets — which
desiccated `close` into a hand-stepped sequence; (2) for an agent,
AGENTS.md **is** the discovery interface, and ~15 commands (`prime`,
`handoff`, `doctor`, `show`, `intent add`, `report`, ...) stayed
invisible for 35 changes because the hub never named them and `upgrade`
never refreshed it (ADR 0015).

### Added

- **EARS requirement ops** — `append-requirement <section>: <text>` and
  `replace-requirement <section> <n>: <text>` in the delta ` ```ops `
  block (sections `ubiquitous|event|state|unwanted|optional`). The verbs
  now cover headers, criteria, and the requirement bullets, so a typical
  MODIFIED delta applies mechanically end to end; `append-*` resolves
  numbering at apply time, so concurrent changes appending to one spec
  cannot collide (review §3.1/§3.6, suggestion #1).
- **CLI-owned AGENTS.md surface block** (ADR 0015) — the command-surface
  section is now a marker-delimited block
  (`<!-- doctrina:surface:begin/end -->`) **generated from the command
  catalog**: `init` writes it fresh, `templates check` flags it stale,
  and `templates update --write` / `doctrina upgrade --write` regenerate
  exactly that span (a legacy hand-written surface section is replaced;
  everything outside the markers keeps the additive-only guarantee).
  Closes the user-reported gap: `upgrade` bumped the stamp but never
  rebuilt AGENTS.md, so agents never discovered new commands.
- `doctrina change check <id...>` — read-only pre-close dry-run: analyze's
  structural checks + every ops block executed in memory against its
  target + the archive-gate preview + an advisory list of accepted ADRs
  citing the touched capabilities (suggestion #4).
- `doctrina change tick <id> [n... | --all]` — list/tick the unchecked
  boxes of tasks.md + the proposal's `## Verification` in one ordinal
  space; the missing checkbox command (suggestion #5).
- **Batch ids** — `close`, `change apply`, `change archive`, and
  `change check` accept multiple ids; each runs independently and the
  worst exit code wins (suggestion #5).
- **ADR checkpoint in `close`** (advisory step after analyze) — names the
  accepted ADRs whose text cites the change's touched capabilities and
  the amend commands; the playbook's "record an ADR" step is no longer
  skippable in silence (suggestion #6).
- **`skill suggest` at the end of `close`** (advisory) — fix-shaped
  lessons not yet captured are surfaced at the moment of closing
  (suggestion #7).
- `doctrina work --capability <cap>` now **scaffolds the delta**
  (`specs/<cap>/delta.md`) with `**Operation:**` prefilled — MODIFIED
  when the spec exists, ADDED when not — killing the
  missing-header-explodes-at-analyze class at the source (§3.2,
  suggestion #2).
- `doctrina work --quiet` — register a backlog change with a one-line
  confirmation instead of the full playbook (§3.7, suggestion #10).
- `doctrina clarify --lang pt|en` — force the lexicon over the config
  and the per-file heuristic (matters on mixed-language files; §3.4,
  suggestion #8).
- `validate` warns on an open change's delta with a missing or malformed
  `**Operation:**` header — the error now appears near the cause, not
  days later at the closing analyze (§3.2).
- **Hollow-change teeth** (user report: the agent runs `work`, leaves the
  scaffolded artifacts empty, and starts implementing with no plan) — an
  empty `- [ ]` scaffold placeholder in tasks.md (checked or not) is now
  a hard `analyze` failure (so `change check` and `close` refuse), a
  `validate` warning on every run ("opened but never planned"), and
  `change tick` refuses to tick a textless box — the gate cannot be
  gamed by ticking placeholders. The work playbook states the order
  explicitly: plan the tasks/proposal BEFORE implementing.
- `templates check` verifies every **installed agent adapter** (CLAUDE.md,
  GEMINI.md, `.cursor/rules/…`, …) still references AGENTS.md. Adapters
  are thin pointers at the hub — that is why a single
  `doctrina upgrade --write` surface refresh reaches every installed
  agent; a broken pointer is now a named finding.

### Changed

- The shipped `AGENTS.md` template's day-to-day guidance now names the
  session bookends (`prime` at session start, `handoff` before
  compaction/handover) and `change check` before `close` (review
  meta-conclusion, suggestion #3).
- `extractOps` ignores ops fences inside HTML comments — the scaffolded
  delta template carries an *example* block in its instructional comment,
  which apply must never execute.
- The work playbook documents the requirement verbs, the
  apply-time-numbering rule for concurrent changes, and a contract nudge
  (ports/env/endpoints → `contract new` / `contract check`).

### Fixed

- `doctrina upgrade --write` now actually brings AGENTS.md up to the
  installed CLI (via the regenerated surface block) instead of only
  migrating the `framework_version` stamp and printing a hint.

## [0.12.0] — 2026-07-12

Field-review follow-ups (external 0.11.0 review, project session of
2026-07-12: 9 changes, 6 new capabilities) plus the project-upgrade gap.
Theme: the core held — no artifact desynced, the gates caught real
problems — and the cost was at the edges: the delta merge was manual in
practice, the one-pass close was blocked by a mis-scoped global gate, the
ambiguity linter didn't speak the project's language, and intent
provenance froze at the intake. All fixed deterministically (ADR 0014).

### Added

- `doctrina intent add "<text>"` / `intent list` — post-intake intent
  evolution: append a new `[SC]` anchor to product.md (next number
  auto-allocated, or pin with `"SC15: <text>"`), so capabilities born
  after the intake get something to `Realizes:` instead of landing at
  `n/a` and leaving `trace` blind to the newest surface.
- `doctrina upgrade [--write]` — bring an existing project up to the
  installed CLI after an npm update (user-reported gap: the project keeps
  the scaffold of the version that init-ed it). Orchestrates
  `templates update` (additive-only) → index rebuild + stamp migration →
  `validate --fix`. Preview by default.
- `**Depends on:**` spec header — machine-readable capability links
  (specs cited each other only in prose). Parsed into the index, shown by
  `why` (both directions), pulled into `context <cap>` (dependencies join
  the read pack), and used by `review` (dependents of a touched capability
  are flagged).
- Project rules: `.doctrina/rules.json` — permanent lintable constraints
  (forbid-regex over glob paths, each with its own message), enforced as
  errors by `validate`. The home for instructions like "white-label:
  never name company X" that previously lived only in agent memory.
- `doctrina coverage --run` — execute the cited evidence via a
  project-declared `"evidence_runner"` command template in
  `.doctrina/verify.json` (`{file}` placeholder), promoting "the file
  exists" to "the proof passes". The CLI never guesses a test runner.
- `doctrina coverage --only <cap,cap>` — scope the report/gate to
  specific capabilities.
- `doctrina work --title "<short>"` — short display title drives the slug
  and proposal H1; the full prompt still lands under `## Why`.
- `doctrina spec set --version X.Y.Z` — set the spec version explicitly;
  the output now echoes the SPEC's resulting version.

### Changed

- **The mechanical-delta gap is closed** (review item #1): `change apply`
  treats an ADDED delta onto a target that is still the untouched
  `spec new` scaffold as a whole-file replacement — the canonical
  new-capability flow no longer collides with its own validator. The
  ` ```ops ` block syntax is now shown in the work playbook (step 3) and
  the `change apply` help, not only the delta template.
- **`doctrina close` gates coverage on the change's touched capabilities**
  (via `--only`), so one deliberately deferred spec elsewhere cannot block
  every unrelated close. A change with no deltas still gates on the whole
  tree.
- **`coverage` honours declared deferrals**: criteria in a spec with
  `Implementation: planned — <note>` (the same escape hatch `validate`
  honours) are reported as `deferred` — visible, never a `--strict`
  failure. Declared debt and hidden debt stop being punished identically.
- **`clarify` is language-aware** (review item #3): declare
  `{ "language": "pt-BR" }` in `.doctrina/config.json` or let a per-file
  stopword count decide. Portuguese mode swaps the lexicon (bare `TODO`
  is the pronoun; `some` is the verb *sumir*) so a PT-BR project is no
  longer permanently red. Inline suppression: a line with
  `<!-- clarify:ok -->` is author-accepted.
- **`skill suggest` deduplicates against existing skills** beyond exact
  slug: an existing skill citing the candidate's change id/commit, or
  token-overlap slug similarity, retires the candidate (a lesson captured
  under a different name no longer resurfaces).
- The `work` playbook adds an explicit **ADR checkpoint** ("does this
  change decide something structural? record it before closing") and
  closes with `doctrina close <id>` as the preferred, attested one-pass
  close; slugs truncate at a word boundary; `review` no longer caps
  capability detection at 3 (it missed 5 of 8 in the field session) and
  unions in changed specs.
- `change archive` stamps the proposal `Status: applied` when the change
  arrives still `proposed` (manual-merge path), so the file never
  contradicts the ledger; `design.md` scaffolds only under
  `change new --design`; a global `--version` no longer shadows a
  command's flag (`doctrina spec set x --version …` printed the CLI
  version and exited).

## [0.11.0] — 2026-07-02

Two moves in one release. First, close the gaps a full framework
self-review found: the CLI shipped operations its own surfaces never
named, the framework failed its own strictest gates (coverage 41%), and
its flagship feature (skills) had never been used on itself. Second, ship
the feature set that self-review motivated — session ergonomics for the
agent (cheap orientation, point reads, measurable context) and finish for
the human (diagnostics, completions, CI action, digests). 33 commands /
50 operations, still zero runtime dependencies.

### Added — agent efficiency

- `doctrina prime` — the session primer: gate digest, standing rules
  (accepted ADR titles + non-goals count), open work with task progress,
  and the top next actions in one ~40-line read. Sits between `status`
  and `context --concat`; start every session here.
- `doctrina handoff` — Markdown handoff note for the next session: each
  open change with its unchecked tasks and exact resume command
  (`doctrina work --resume <id>`), plus the gate digest and next actions.
  Deliberately a derived view, never a stored file — the tree is the
  truth and cannot go stale.
- `doctrina show <ref>` — point reads: `cli-R12` (a requirement, file
  order), `cli-C3` (an acceptance criterion by its own number), `0007`
  (an ADR), `cli` (spec header + Purpose). An agent that needs one
  requirement no longer re-reads a 400-line spec.
- `doctrina context` now reports a **token estimate per file and per
  pack** (chars/4); `--budget <n>` turns the estimate into a gate
  (exit 1 over budget; verdict on stderr under `--concat` so stdout
  stays pipeable); `--diff <ref>` scopes the pack to artifacts changed
  since a git ref (open changes always included) — the resume-session
  read. The skills listing now shows each skill's `when:` trigger, so
  the agent can fire the right skill without loading any body.
- `doctrina why` now walks provenance **in reverse** too: `doctrina why
  SC1` prints the anchor's product.md text, the capabilities realizing
  it (with proof ratios), and the archived changes behind them.
- `--json` on `status`, `next`, `validate`, `coverage`, and `trace` —
  stable machine-readable shapes for agents and CI pipelines.

### Added — human ergonomics

- `doctrina doctor` — aggregate diagnostic: validate (machine-read),
  index drift, coverage/trace ratios, `verify --clean`, `templates
  check`, and verify-config presence, each reported with its exact
  remediation command. A driver over existing commands, like `close`.
- `doctrina report [--since <days>]` — Markdown digest for standups/PRs:
  gate state, changes archived in the window, open work, artifact
  counts, and a local-git summary (no network).
- `doctrina completion bash|zsh|pwsh` — shell completions generated from
  the same `OPERATIONS` catalog that feeds `--help`, so they can never
  drift from the real surface.
- `doctrina init` interactive wizard step: on a TTY without `--agent`,
  init offers the adapter install (never fires in pipes/CI or under
  `--non-interactive`).
- **Official GitHub Action** (`action.yml` at the repo root): a
  composite action running the four structural gates (`validate`,
  `index rebuild --check`, `coverage --strict`, `trace --strict`), with
  `strict`/`version`/`working-directory`/`run-prefix` inputs. Our own CI
  dogfoods it against the working tree. New docs page: `docs/en/ci.md`
  (+ PT).

### Changed

- The `cli` spec's Purpose no longer hand-enumerates the surface — the
  `OPERATIONS` catalog in code is the single place the surface is named,
  and the spec points at it. Read-path/insight semantics (`context`,
  `search`, and the new commands) moved to the `gates` spec.
- Adapter honesty fix: the Aider adapter claimed `CONVENTIONS.md` is
  "loaded automatically"; Aider only reads it once wired
  (`aider --read CONVENTIONS.md`, or `read:` in `.aider.conf.yml`).
  Template and docs corrected. A new table-driven test asserts every
  `init --agent <x>` installs exactly the documented files, all ≤30
  lines, every pointer resolving to the root `AGENTS.md`.

### Added — self-review gap fixes

- **`gates` capability spec** — the gate and insight command semantics
  (`analyze`, `clarify`, `validate`, `coverage`, `trace`, `review`,
  `verify`, `close`, `status`, `why`, `constitution`) split out of the
  `cli` spec, which had crossed its own 400-line cap (551 lines → 399 +
  227). Seven specs now.
- **Five real skills** authored for the framework's own maintenance —
  `add-cli-command`, `cut-a-release`, `keep-docs-en-pt-parity`,
  `write-acceptance-evidence`, `split-an-oversized-spec` — created via
  `doctrina skill new` + `skill sync`. The skills feature is finally
  dogfooded; each captures a failure mode this repo actually hit.
- `OPERATIONS` catalog in `src/lib/commands.js`: the full 44-operation
  surface named in one place, with `--help` **generated** from it. New
  drift tests assert every operation is dispatched (not "unknown"), the
  top-level words equal `COMMAND_NAMES`, and `docs/{en,pt}/cli-reference.md`
  documents every operation.
- `doctrina validate` check #26: **bilingual docs parity** — in a project
  holding both `docs/en/` and `docs/pt/`, a Markdown file present in one
  language tree and missing from the other warns, in both directions.
- `scripts/check-docs.js` — executable shape check for the docs tree
  (EN↔PT parity, single H1, line caps, PT source note, README links),
  wired into `doctrina verify` as the `docs-shape` check and cited as
  evidence by the `docs` spec's acceptance criteria.
- Templates test suite: inventory test (every template the spec declares
  exists) and token-contract test (every `.template` uses ≥1 placeholder,
  all documented in the templates README). It immediately caught three
  undocumented tokens (`SKILL_NAME`, `CONTRACT_NAME`, `FRAMEWORK_VERSION`).

### Fixed

- **Hidden command surface**: `spec set` and `change abandon` were fully
  implemented and spec'd but absent from `--help`, `AGENTS.md`, and both
  CLI references; `templates update` and `contract list` were absent from
  `--help`; `skill suggest`, `decision land`, and `contract list` were
  absent from the `AGENTS.md` hub. All 44 operations are now named on
  every surface (AGENTS.md still exactly 148 lines).
- **`doctrina trace` had no section in the CLI reference** (EN or PT) —
  caught by the new docs drift test on its first run.
- **Coverage 41% → 100%**: all 33 acceptance criteria across the 7 specs
  now cite evidence that resolves. Fixed the two dangling citations
  (`docs` spec cited site files without the `docs/` prefix; `validation`
  spec cited the `memory/` folder ADR 0003 deliberately rejected) and
  reframed the `validation` criteria to measure the delivered protocol,
  keeping the per-run rubric as process guidance.
- README claimed "six capability specs and five accepted ADRs" while the
  repo held twelve accepted ADRs; docs READMEs said "40 operations" —
  counts reconciled (EN + PT).
- `docs/pt/flow.md` was missing the "EN is the source" note every PT doc
  carries.
- Removed two stale session artifacts from the repository root
  (`integracao.md`, `RESUMO-EXECUTIVO.md`); their content already lives,
  polished, in `docs/{en,pt}/adoption-playbook.md`.

## [0.10.0] — 2026-06-28

Make the `AGENTS.md` hub honest and the workflow discoverable. An audit found
the framework's own hub — the file the agent reads first — was the most stale
file in the repo (it declared an old version and omitted commands), and that
nothing kept it fresh. This release closes the traceability gaps the hub
created and brings the agent-native discoverability the field's leaders have.

### Added

- `doctrina constitution` — print the project's standing rules in one read:
  the accepted ADRs (immutable governing decisions, oldest first) and the
  `## Non-goals` of `product.md`. The Spec Kit `constitution.md` analogue,
  assembled read-only from artifacts those files already own — no new home for
  facts. (27th command.)
- **Native slash commands** for the core loop, installed by `doctrina init
  --agent claude` and `--agent cursor` (and `--agent all`): `/doctrina-work`,
  `/doctrina-next`, `/doctrina-context`, `/doctrina-status`, `/doctrina-why`.
  Each is a thin prompt that invokes the CLI, so the workflow is discoverable
  inside the agent — not only by the agent knowing to shell out. The CLI stays
  the single source of truth.
- `doctrina validate` now flags **AGENTS.md command-surface drift**: a
  reference to a command the CLI does not have (typo/removed), and — for a hub
  that maintains a command catalog and does not defer to `doctrina --help` —
  commands the CLI ships that the hub omits. Closes the "the hub rots while
  validate stays green" gap (it previously checked only the file's size).
- `doctrina validate` now warns on a **self-certified acceptance criterion**:
  one marked `[verified]` that cites no proof path (honest gates, ADR 0008).
- `index.json` now records the root `AGENTS.md` under `artifacts.entrypoint`,
  so a tool enumerating the index can reach the hub the agent reads first —
  the machine-readable graph closes in both directions.
- `doctrina why <capability>` gained a **History** section listing the
  archived changes that built the capability (from the index ledger), so the
  provenance chain reaches back to the work that delivered the spec.

### Changed

- `doctrina context` with no capability now includes **every active spec** in
  the read pack (previously it jumped from `product.md` straight to the ADRs,
  leaving the current truth out of the default orientation read).
- `doctrina why` reads acceptance criteria through a shared multi-line parser,
  so a criterion that cites its proof on a continuation line is no longer
  mis-reported as "no evidence cited" — `why` and `coverage` now agree. The
  Proof marks also distinguish a `[verified]` claim with no proof (`~`) from a
  genuine green (`✓`).

### Fixed

- The root `AGENTS.md` declared `v0.4.0` while the CLI was current and omitted
  six commands (`status`, `why`, `trace`, `review`, `close`, `watch`) — the
  whole visibility/traceability set. Refreshed, and the new drift gate keeps
  it honest going forward.
- Version stamps reconciled across `README.md`, `README.pt.md`, and the CLI
  package README (they had drifted to three different values); the canonical
  source is `packages/doctrina-cli/package.json`.

## [0.9.0] — 2026-06-28

Make `skill suggest` useful outside the change lifecycle (ADR 0013). In 0.8 it
scanned only `.doctrina/changes/archive/`, so in any repo that does its work
directly in git — including Doctrina's own — the archive stayed empty and the
command never surfaced anything.

### Changed

- `doctrina skill suggest` now draws fix-shaped candidates from **two**
  deterministic sources: archived change proposals *and* fix-shaped commits in
  the git commit history (conventional `fix:`/`bug:`/`hotfix:`/`patch:` and a
  small set of debugging keywords; never `feat:`/`refactor:`). Candidates are
  deduplicated by slug against existing skills, with the archive winning a
  collision, and each shows its origin (`from <archive>` or `from commit
  <sha>`). The git source degrades silently to archive-only when there is no
  repo. Still a deterministic hint that only surfaces candidates — skills stay
  human-authored (ADR 0005).

### Added

- `doctrina skill suggest --since <ref>` scans commits in `<ref>..HEAD`
  instead of the most recent 200 (e.g. `--since v0.7.0`).

## [0.8.0] — 2026-06-27

Passive-user feature set (ADR 0012): new commands so the AI agent drives the
loop and the human stays passive — give intent, approve. All deterministic and
read-only unless they scaffold/close, with the semantic-fidelity ceiling
(ADR 0005) intact.

### Added

- `doctrina status` — one-glance health dashboard (index drift, framework
  stamp, coverage %, trace anchors, verify config, artifact counts).
  Read-only; the fast summary that `validate`/`verify` back authoritatively.
- `doctrina close <id>` — run the whole closing sequence in one pass
  (analyze → change apply → verify → coverage `--strict` → trace → change
  archive → validate), stopping at the first failure with the exact rerun
  command. A driver over the existing commands; adds no checks of its own.
- `doctrina review [--diff <ref>] [--strict]` — deterministic conformance
  review of the working tree (or a diff against a ref) against the spec / ADR
  / contract tree: code changed under a capability whose spec was not updated,
  changed code mapping to no capability, acceptance criteria citing missing
  proof, dropped product intent, contract collisions. Checks conformance
  shape, never semantic fidelity.
- `doctrina why <capability>` — print a capability's provenance chain: the
  product intent it `Realizes:`, its purpose, the acceptance criteria that
  prove it, and the accepted ADRs that name it. Read-only.
- `doctrina watch [--once]` — re-run `validate --fix` and reprint
  `doctrina next` on every change under `.doctrina/` (debounced, ignoring the
  index.json the fix rewrites), so state stays synced and the agent stays
  oriented without anyone invoking a command. `--once` runs a single pass.
- `doctrina skill suggest [--write]` — surface fix-shaped archived changes
  whose skill is not yet captured; `--write` scaffolds a stub per candidate,
  pre-seeded from the change, and indexes it.
- `doctrina verify` qualitative gate: a check with `"type": "manual"` is
  judged by a human/eval and recorded as a sign-off
  (`.doctrina/verify.signoffs.json`) rather than run — pending by default
  (non-blocking), failing only under `--strict`. Record one with
  `doctrina verify --signoff "<name>=<note>"`.

### Changed

- The `AGENTS.md` "Doctrina command surface" map gains the new commands
  (`status`/`why` under read-orient, `close` under advance-close, `review`
  under gates, plus a `watch`/`skill suggest` line), so an agent self-serves
  them on any task.

## [0.7.0] — 2026-06-27

Framework-review follow-up (`REVIEW-doctrina-2026-06-27.md`): the review's
diagnosis was that the loop-closing features are competent but **passive** —
they exist and nothing pulls them into the default flow, so they wither. This
release pulls them in. All changes are deterministic and advisory (ADR 0011).

### Added

- Intent provenance is now **opt-out, not opt-in**: `doctrina spec new`
  scaffolds a `**Realizes:**` header, and `doctrina validate` warns when an
  `active` capability spec on the implementation axis declares none. Any value
  silences it, including a deliberate `**Realizes:** n/a — <why>` for an
  internal capability. The `work` playbook gains a step to tag a `product.md`
  `[SC1]` anchor and set `Realizes:`, and lists `doctrina trace` among the
  closing gates. (ADR 0011)
- `doctrina next` surfaces two new priority-ordered actions: suggest
  `doctrina decision land NNNN` for an accepted ADR with neither Evidence nor
  Landed, and a one-time skill-capture nudge when no skill exists yet and an
  archived change is fix-shaped. Both fire only when warranted. (ADR 0011)
- The `work` and chore playbooks end with a `doctrina skill new` nudge when a
  change taught a reusable lesson worth not relearning. (ADR 0011)

### Changed

- The shipped pre-commit hook now runs `doctrina validate --fix` (was a bare
  `validate`): it regenerates `index.json` from the tree — healing metadata
  drift and migrating the `framework_version` stamp — re-stages the index, and
  still blocks the commit on errors a rebuild cannot heal. This eliminates the
  most common gate failure at commit time instead of reporting it. Editable
  back to a bare `validate` for CI-style fail-on-drift gating. (ADR 0011)
- The `AGENTS.md` template's "How to read context efficiently" section now
  **leads with** `doctrina context [<capability>] --concat` as the single
  command that assembles the read pack for any task — review, debug, a
  question — not only `doctrina work`. (ADR 0011)
- The `AGENTS.md` template gains a dense **"Doctrina command surface"** map
  grouped by moment (read/orient · start · scaffold · advance/close · gates),
  so an agent self-serves the whole CLI instead of only the ~6 commands the
  template used to name — the rest were reachable only via the `work` playbook
  or `doctrina --help`. Manual creation stays first-class; kept under the
  150-line budget. (ADR 0011)

## [0.6.0] — 2026-06-22

Adoption ergonomics for existing/in-progress codebases (ADR 0010).

### Added

- `doctrina work --from-diff` — code-first backfill: scaffold a change from the
  working-tree changes (no prompt) and print a playbook to write the spec that
  describes what the code already does (F8).
- `--chore` / `--no-spec` lane on `doctrina change new` and `doctrina work` —
  a spec-less home for infra/docs/build/migration changes that runs the full
  proposal → apply → archive → ledger lifecycle without a fabricated delta (F9).
- Diff-ranked capability hint in `work` — capabilities are ranked by which
  working-tree files were touched, not just prompt term overlap (F10).

### Changed

- `doctrina validate` warns when a known metadata header is not in the
  canonical `**Key:** value` form — turning the silent non-parse footgun into a
  visible, fixable warning (G11).

## [0.5.0] — 2026-06-22

Honest gates and single-source drift truth (ADRs 0007–0009).

### Added

- Structured `MODIFIED` spec deltas: a fenced ops block applied mechanically by
  `doctrina change apply` (ADR 0007).
- `doctrina change abandon <id>` — discard an open change cleanly (F2).
- `coverage` `conditional` verdict — a criterion proven only by a statically
  skipped test suite is not proof, and fails `--strict` (ADR 0008).
- `doctrina verify --clean` — clean-checkout reproducibility lint (ADR 0008).
- `doctrina spec set <cap>` — edit a spec's headers / a criterion mark and
  resync the index in one step, no manual lockstep bump (ADR 0009).
- `doctrina validate --fix` — regenerate the index from the tree before
  checking, repairing drift instead of only reporting it (ADR 0009).
- `doctrina work --resume <id>` — reprint an open change's playbook instead of
  fabricating a junk change from a bare "continue" prompt (F1).

### Changed

- `doctrina validate` now treats index **metadata** drift as an error (was a
  warning): validate is the single source of truth about whether the project is
  OK (ADR 0009).

## [0.4.0] — 2026-06-19

Framework-review follow-ups: tighten the framework's own hygiene where
guardrails were missing, and start closing the intent→spec→test loop.

### Added

- `doctrina trace` — intent-provenance report (ADR 0006). Tag `product.md`
  bullets with an anchor (`- [SC1] ...`) and declare `**Realizes:** SC1` on
  the specs that deliver them; `trace` reports dropped intent (an anchor no
  spec realizes), dangling realizes, and untraceable specs. Read-only;
  `--strict` gates. Composes with `coverage` into the chain *intent →
  capability → criterion → test*. It checks that the link is complete, not
  that a criterion is faithful to the intent (that stays a human/LLM call).
- Clarification gate (review Topic A): `doctrina intake` and `doctrina work`
  flag a thin / under-specified description or prompt (too few words, no
  concrete terms, or heavy vague/weasel wording) and ask the agent to clarify
  with the user before converting to specs or writing deltas. Advisory, never
  blocking — the intake/change is still captured.
- `doctrina decision land <number> [path ...]` — record that an accepted
  ADR is now implemented by stamping a non-mutating `Landed:` header (date
  plus cited proof) without editing the immutable decision body. Closes the
  gap where a design-time ADR ("Evidence: n/a — no implementation yet") had
  no first-class way to note that reality caught up, short of a heavyweight
  supersede.
- `index.json` now records the `framework_version` that manages it: it is
  stamped on every write and on `init`. `doctrina validate` warns when the
  stamp is absent or behind the running CLI, and `doctrina index rebuild`
  migrates it.
- `doctrina validate` errors when two ADR files share the same `NNNN`
  number — the merge-time allocation collision that previously let one
  decision silently shadow another in the index.

### Changed

- `doctrina search` now ranks results best-first within each category
  (heading / metadata-header / full-phrase / filename matches score higher)
  and shows the highest-scoring lines per file, instead of returning the
  first matches unordered.
- `doctrina validate` evidence check now also reads the `Landed:` header:
  an accepted ADR is only flagged "no evidence" when both `Evidence:` and
  `Landed:` are empty, and dangling citations in either are reported.

### Fixed

- `doctrina change apply` left the change entry's `status` in `index.json`
  at `proposed` while flipping `proposal.md` to `applied`, so the index
  drifted from the tree in the whole apply→archive window (a pre-commit
  `index rebuild --check` would fail there). The entry now mirrors the
  proposal, for both delta and metadata-only applies.

## [0.3.0] — 2026-06-16

Closes the gap between what a spec promises and what the code/tests prove.
A framework review found Doctrina validated **form, not truth**: the docs
could look finished while the system was half-built, and `validate` passed.
This release adds the truth-checking guardrails. Every new gate has an
opt-in or `--force` escape hatch — block, never imprison.

### Added

- **Two-axis spec status.** A capability spec now carries an
  `Implementation:` state (`planned`/`partial`/`implemented`/`verified`)
  independent of the document `Status:`. `spec list` shows both;
  `validate` warns when an `active` spec is still `planned` with no note
  (an inventory claim with nothing behind it). New specs scaffold honestly
  as `draft`/`planned`.
- **`doctrina coverage`.** Reports, per spec, how many acceptance criteria
  cite an evidence path (a backtick file token) that exists — covered,
  dangling (cited path missing), or bare (none cited). A report by default
  (exit 0); a CI gate under `--strict`.
- **`doctrina verify`.** Runs the project-declared build checks from
  `.doctrina/verify.json` (typecheck/test/build) through the shell and
  fails on any non-zero — the real "does the code work" gate, distinct
  from the structural `validate` and never run by the pre-commit hook.
  `--init` scaffolds the config, `--list` prints it.
- **Contract artifact (`doctrina contract new|list|check`).** A
  first-class home under `.doctrina/contracts/` for the integration/
  runtime surface no capability owns — port map, environment, interfaces.
  `contract check` fails on a port collision or a missing referenced spec,
  and warns when a declared env var is absent from `.env.example`.
- **ADR `Evidence:` header.** Anchors a decision to the files that prove
  it; `validate` warns when cited evidence is missing on disk (decision
  drift) or when an accepted ADR cites none.
- **Spec template `## Maturity` boundary** (MVP vs aspirational) and
  `[verified]`/`[unverified]` acceptance-criteria markers, so a product
  wishlist cannot be smuggled in as committed EARS requirements.

### Changed

- **`doctrina change archive` now enforces verification.** It refuses
  (exit 1) while any `tasks.md` checkbox (closing steps included) or any
  item in the proposal's `## Verification` checklist is unchecked, unless
  `--force` is passed (which archives and records the gap). "Done" is no
  longer honour-based.
- **`doctrina validate` cross-checks the archive ledger against
  `index.json.changes_archive`** and fails on divergence — two sources of
  truth for the same history can no longer silently disagree.
- Proposal template ships a `## Verification` checklist; product template
  ships a "Delivery order (walking skeleton)" section (depth before
  breadth — verify one end-to-end slice before fanning out capabilities).

## [0.2.0] — 2026-06-13

### Added

- **Agent-executed playbooks: `doctrina intake` and `doctrina work`**
  (ADR 0005). Two commands collapse the per-feature ceremony by handing
  the natural-language half to the AI agent that runs them, while the
  CLI stays offline and zero-dependency. `intake <file>` (or
  `init --intake <file>`) stores the full project description verbatim
  at `.doctrina/intake.md` and prints the bootstrap playbook the agent
  executes to fill `product.md`, derive capabilities, and author one
  EARS spec each before flipping the intake to `converted`;
  `init --intake` prints that playbook inline so the conversion is a
  single command. `work "<prompt>"` turns a brief prompt into a
  scaffolded change — a sequential `NNNN-slug` id, the prompt recorded
  as the proposal's `## Why`, existing specs ranked by deterministic
  term overlap as a capability hint — then prints the work playbook
  (context → delta → tasks → implement → analyze → apply → archive →
  validate). The scaffolded `AGENTS.md` now instructs any
  AGENTS.md-aware agent to detect a pending intake and run the bootstrap
  on its own, and `doctrina next` surfaces a pending intake ahead of all
  other work. The CLI's own language processing is capped at slugging
  and case-insensitive term counting; everything semantic is the
  agent's. Bilingual docs (cli-reference, workflow) and integration
  tests included — the suite is now 82.
- **Documentation site.** Zero-build Docsify shell at
  `docs/index.html`, served straight from the `docs/` folder via
  GitHub Pages: bilingual EN/PT with per-language sidebars,
  full-text search, language-aware landing pages with a 5-minute
  usage walkthrough, and new Contributing and Donations pages in
  both languages. The Markdown stays the artifact; the site is a
  view (docs spec bumped to 0.2.0 to permit exactly this and no
  build pipeline). `.github/FUNDING.yml` added for the GitHub
  Sponsor button.
- **Project logo.** The `{D}` monogram — doctrine inside the
  developer's braces — chosen as the official mark; ships as
  plain SVG at `docs/assets/logo-monogram.svg` and is used by
  the docs site and the README. The deferred-register logo entry
  is updated to record the resolution.
- **`doctrina context [<capability>]` (with `--concat`).** The
  AGENTS.md read order turned into tooling: prints the exact
  context pack for a task — root rules, product, the capability
  spec, open changes, accepted ADRs — with line counts, plus an
  on-demand skill list (name + description only). `--concat`
  prints the contents, ready to hand to an agent. Archive and
  non-accepted ADRs excluded by design.
- **`doctrina search <term> [...]` (with `--archive`).**
  Category-grouped, case-insensitive search across specs,
  decisions, changes, skills, product, and AGENTS.md. Answers
  "where is X decided?" without knowing the tree layout.
- **`doctrina decision accept <number>` and `decision list`.**
  Accepting an ADR no longer requires a hand edit; only the
  `Status:` header is rewritten. `doctrina next` now points at
  the command. `list` enumerates ADRs with status, date, title.
- **`doctrina spec list`.** Specs with version, status, line
  count, and last-updated, read from the headers.
- **`doctrina clarify --all`.** One-pass smell sweep over every
  living document (product, specs, open changes, skills); ADRs
  and the archive stay out. CI-friendly exit code.
- **`doctrina index rebuild` (with `--check`).** Regenerates
  `index.json` from the artifacts on disk — spec headers, ADR
  headers, change proposals, archive folder names, skill
  frontmatter. The files are the source of truth; the index is now
  a derived artifact. `--check` is CI-friendly: writes nothing,
  exits 1 on drift with a per-category summary.
- **`doctrina next`.** Read-only state machine over the tree:
  prints the recommended next workflow actions in priority order
  (open changes, unchecked tasks, deltas ready to apply,
  applied-but-unarchived, ADRs stuck in proposed, index drift).
  Lets agents and humans resume work without re-reading the tree.
- **`doctrina change diff <id>`.** Read-only preview of every spec
  delta: summary for ADDED/REMOVED, unified line diff (zero-dep
  LCS) between the target spec and the delta body for MODIFIED.
- **`doctrina metrics` (with `--since`, `--save`).** Local-only
  adoption metrics derived from git history: commits, revert rate,
  Conventional-Commit fix share, top-churn files, 21-day re-edit
  proxy. `--save` snapshots to `.doctrina/metrics/` and prints
  deltas against the previous snapshot. No network calls — the
  tooling half of the validation A/B protocol.
- **EARS shape checks in `validate`** (#17). Every spec declaring
  `## Requirements (EARS)` gets per-section grammar checks:
  When/While/Where placement and shall/may usage (warnings only).
  Dogfooding immediately caught two real defects in this repo's
  own specs: an event-shaped requirement filed under Ubiquitous in
  the cli spec, and a State-driven requirement without "shall" in
  the skills spec. Both fixed.
- **Nested `AGENTS.md` size caps in `validate`** (#18). The
  "nearest AGENTS.md wins" hierarchy was documented but never
  enforced; nested files now get the same 150/200-line caps as
  the root, with dependency/build/VCS directories skipped.
- **Archive ledger.** `change archive` appends a one-line summary
  (date, id, title, affected specs) to
  `.doctrina/changes/archive/LEDGER.md` — scannable episodic
  memory without opening archive folders or putting them back on
  the default read path. Append-only.
- **`doctrina templates update`.** Additive-only fixer for what
  `templates check` reports: preview by default (exits 1 while
  pending, writes nothing), `--write` to apply, never rewrites or
  removes existing content. This lifts the deferred-register item
  at exactly the bar it set (opt-in + dry-run preview); the
  register entry is updated accordingly.
- Integration tests for all of the above (64 tests total).
- **`doctrina skill sync`.** Mirrors each skill's frontmatter
  `description:` into `.doctrina/index.json`, removing the last
  edit-the-index-by-hand step in the skill workflow. The
  frontmatter is the single source of truth.
- **Two `validate` checks.** #15 warns when a capability spec's
  `Version:` header drifts from the version recorded in
  `index.json`; #16 warns when a skill's frontmatter description
  drifts from the indexed one (pointing at `skill sync`).
- **ADR 0002 tombstone.** Records that the number was consumed by
  a pre-foundation draft and never published, so the ADR sequence
  is contiguous and self-explaining.
- Integration tests for `decision supersede`, the MODIFIED-delta
  manual-merge path of `change apply`, `skill sync`, and both new
  validate checks.

### Fixed

- `change archive` recorded the change id instead of the title in
  the index for ids containing hyphens (the documented `NNNN-slug`
  convention): the proposal-title regex stopped at the first
  hyphen. Found by `index rebuild --check` during dogfooding.
- The `init` index template now ships the `skills: []` category
  (older indexes without it compare equal — no action needed).
- **Documentation coherence.** Adapter counts unified everywhere
  to the actual surface (12 supported agents: 7 thin-pointer
  adapters + 5 AGENTS.md-native) — `product.md`, `adapters.md`,
  `local-llms.md`, `comparison.md`, `migration.md`, `deferred.md`
  and the package README previously disagreed (3 vs 8 vs 12).
  Command count restated as "10 commands (16 operations)".
- **Research citations sourced.** The BrowseComp 80%-of-variance
  and 15× token-cost figures now link their source (Anthropic
  engineering blog) and are worded to pass `doctrina clarify` on
  merit instead of hiding inside backtick spans.
- `index.json` spec versions resynchronised with the `Version:`
  headers on disk (cli, templates, skills).
- Root `.doctrina/skills/` directory now exists, matching the
  skeleton the README describes.
- Templates inventory README now lists all 12 adapters, the skill
  and bug-spec templates, and the hooks samples.
- CLI spec acceptance criterion for `npm pack` updated to include
  the `templates/` directory shipped since the 0.1.0 release fix.
- Windows behaviour of the pre-commit hook documented (runs under
  Git Bash; executable bit is a no-op on NTFS).

## [0.1.0] — 2026-06-03

First public release. Establishes the foundation, the templates,
the CLI, the documentation, and the empirical validation
protocol. Built dogfooded — every artifact in this release was
produced via the framework's own change workflow.

### Added

- **Framework foundation.** Root `AGENTS.md` (open standard),
  `.doctrina/` artifact tree, `product.md`, five capability
  specs (`core`, `templates`, `cli`, `docs`, `validation`), three
  architectural ADRs (`0001` AGENTS.md adoption, `0003` defer
  `memory/`, `0004` single linear orchestrator).
- **CLI** (`doctrina`, zero runtime dependencies, Node.js 20.12+):
  `init`, `spec new` (with `--bug`), `change new|apply|archive`,
  `decision new|supersede`, `analyze`, `clarify`, `validate`,
  `hooks install`.
- **Templates.** AGENTS.md template, `.doctrina/` skeleton,
  capability spec, bug-shape spec, change folder contents
  (proposal/tasks/design/spec-delta), ADR (Nygard/MADR),
  per-agent adapters for Claude Code, OpenAI Codex CLI, and
  Cursor, pre-commit hook template, on-save watcher template.
- **Documentation** (English-primary, Portuguese translations of
  every file). Twelve docs: getting-started, workflow,
  cli-reference, adapters, multi-agent model, context
  engineering, gating, antipatterns, validation, glossary,
  brownfield, comparison.
- **Quality gates.** `doctrina validate` ships eleven checks
  including size warnings, orphan detection, and stale-reference
  detection (Markdown link targets that no longer exist on
  disk). `doctrina analyze` inspects a change folder before
  applying. `doctrina clarify` smell-tests Markdown for weasel
  words, vague quantifiers, and placeholders.
- **Empirical validation protocol.** The `validation` capability
  spec defines seven metrics (DORA four plus rework rate,
  cost-per-feature, PR review time) and four pre-declared
  decision triggers. The validation doc walks teams through the
  four-step procedure manually; the harness is deferred until at
  least one project executes the protocol.
- **CI.** GitHub Actions workflow runs the test suite and
  self-validation on every push to `main` and every pull request.
- **OSS hygiene.** This changelog, `CONTRIBUTING.md`, and
  `SECURITY.md`.

### Notable choices not made

- No `memory/` folder. Deferred per ADR 0003 until measured
  empirical pain justifies the complexity.
- No role-based parallel agents. Rejected per ADR 0004 on the
  basis of the Cognition and Anthropic research findings about
  multi-agent fan-out for code work.
- No runtime dependencies. The CLI deliberately uses only Node
  standard library imports.
- No telemetry, no network calls, no analytics endpoints. See
  `SECURITY.md`.

### Known limitations at 0.1.0

- Native agent support is limited to Claude Code, OpenAI Codex
  CLI, and Cursor. Other agents read AGENTS.md natively but do
  not get a Doctrina adapter at install time.
- The CI matrix runs only on Ubuntu. macOS and Windows will be
  added in 0.2.0.
- No `npm publish` workflow ships in 0.1.0. The package is
  installable from source; the publish workflow lands in 0.2.0.
- Examples folder includes two reference projects (a
  Python FastAPI service and a TypeScript Express retrofit);
  the leading competitors ship dozens.
