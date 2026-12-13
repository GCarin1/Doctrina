# Spec — Context Assembly and Insight Commands

**Capability:** insight
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Source:** `packages/doctrina-cli/src/commands/{context,search,show,status,prime,handoff,report,why,onboard}.js`, `packages/doctrina-cli/src/lib/{snapshot,views,constitution-model,ledger,git,diff,context-slice,onboard}.js`, `packages/doctrina-cli/src/lib/context-budget.js`, `packages/doctrina-cli/src/lib/cost-ledger.js`, `packages/doctrina-cli/src/lib/precedence.js`, `packages/doctrina-cli/src/lib/failure-log.js`, `packages/doctrina-cli/src/lib/requirements.js`
**Last updated:** 2026-09-07
**Version:** 0.29.0

## Purpose

Define the semantics of the READ path: how a context pack is assembled to
fit a token budget (ADR 0022), and the read-only commands that render the
project's state without judging it — `context`, `search`, `show`, `status`,
`prime`, `handoff`, `report`, `why`.

Split out of the `gates` spec when that spec crossed its own 400-line cap
and grew to two thirds of every capability pack it appeared in. The seam is
the one `gates` always described in its own Purpose: a GATE decides whether
the tree is honest and can refuse; a VIEW assembles what is there and never
refuses anything. They read the same tree and answer different questions, so
they are two capabilities rather than one long spec.

The `gates` spec keeps the checks and the drivers that sequence them; the
`cli` spec keeps the command surface, scaffolding commands, and the
surface-wide constraints (exit codes, zero-deps, no-network).

## Requirements (EARS)

### Ubiquitous

- The system shall assemble a context pack within a token budget, resolved as the `--budget` flag, then the project's `.doctrina/config.json`, then the legacy `config.context_budget` block of `index.json`, then a built-in default.
- The system shall treat an ADR with no Scope: header as global, including it in every capability pack, and shall include a scoped ADR only in the packs of the capabilities it names.
- The system shall collect the project's read-only state once per invocation and render every read-only view from that one collection, so no two views can report different numbers for the same tree.
- The system shall keep a command module free of any binding imported from another command module, and shall keep its libraries free of any dependency on a command module.
- The system shall compare search terms against artifact text with combining marks folded away, so that a query typed without accents finds the accented text and the reverse.
- The system shall separate every heading of a Markdown view from the line before it with a blank line, in every state of the tree, so the document renders where it is pasted.
- The system shall estimate a context pack's tokens with each line ending counted as one character, so that the same tree yields the same estimate and the same budget verdict on a CRLF checkout as on an LF one.
- The system shall carry the lane recorded in a change's proposal into its archived index entry, built by one constructor that both `change archive` and `index rebuild` use, so the report's lane mix counts the history by the lane each change was born in and reports as unknown only a change that recorded none.
- The system shall show, in `prime`'s open work, how long a change has been open once it is 7 days or more.
- The system shall fingerprint the content of a working tree — tracked, untracked and edited files, ignored ones excluded — without modifying the repository's index, HEAD or files.
- The system shall print, with `prime --pulse`, one factual line naming the open changes by id — or stating that a request changing behaviour is opened as a change with `doctrina work` — reading only the open changes, and, with `prime --hook <agent>`, the primer and that line in the format the agent's session hook reads, without colour codes and within 9,000 characters.
- The system shall list, in `prime`, the changes archived in the last 7 days with their archive paths, and shall name the last one in the pulse when no change is open.
- The system shall end `prime` with the read for the first open change that carries a delta, as the exact `doctrina context <cap> --for "<title>" --concat` command.
- The system shall slice a spec without its HTML comments, so a bullet inside a comment is never counted or shown as a requirement.
- The system shall state one precedence order for conflicting rules — protection of data and secrets, accepted decisions, the capability specs, the change's scope, skills, the agent's own preference — in `prime --rules` with the rule that a request against an accepted decision, or a conflict within one level, stops; and every task card shall carry the order in one line.

### Event-driven

- When `doctrina status` runs, the system shall print a read-only health
  dashboard — index drift, framework stamp, coverage %, trace anchors,
  whether verify is configured, and the artifact counts — and always exit 0
  (a fast summary, not the authoritative gate) (review 2026-06-27).
- When `doctrina why <capability>` runs, the system shall print that
  capability's provenance chain — the product intent it `Realizes:`, its
  purpose and status, its acceptance criteria with cited proof, the
  accepted ADRs that name it, and a History section listing the archived
  changes whose recorded `specs_affected` include the capability (from the
  index ledger, oldest first) — read-only (review 2026-06-27).
- When `doctrina why <anchor>` runs with an intent anchor (`SC1`-shaped),
  the system shall print the reverse chain — the anchor's `product.md`
  text, the capabilities whose `Realizes:` names it (each with status,
  implementation state, and proof ratio), and the archived changes behind
  those capabilities — read-only, erroring with the known anchors when
  the anchor does not exist.
- When `doctrina prime --rules` runs, the system shall print the project's standing rules in full: every accepted ADR by number and title, and every non-goal declared in product.md, assembled read-only from the artifacts that own them; `doctrina constitution`, removed in 0.17.0, shall run nothing and refuse with the usage class, naming `doctrina prime --rules`.
- When `doctrina context [<capability>]` runs, the system shall print the context pack in the documented read order — `product.md`, the capability spec when given (or every active spec when no capability is named, so the current truth is never absent), open changes, ADRs with status `accepted` — with per-file line counts and token estimates (chars/4) plus the pack total, and a separate on-demand list of skills (name, description, and when-trigger only, never the body); the pack shall be lean unless `--full` is given: AGENTS.md, which every agent loads already, not repeated, each accepted ADR as a digest of its title and the opening of its Decision, and, with `--for`, the task's spec and its dependencies sliced to their headers, Purpose and the requirements and criteria the task matches best, each gap named in place. The change archive and non-accepted ADRs shall be excluded. With `--concat`, the system shall print the contents with path separators instead of the list. The command is strictly read-only.
- When `doctrina context --budget <n>` runs, the system shall compare
  the pack's token estimate against the budget, report over/under —
  on stderr under `--concat`, keeping stdout pipeable — and exit 1
  when the estimate exceeds the budget.
- When `doctrina context --diff <ref>` runs inside a git repository,
  the system shall restrict the stable artifacts (AGENTS.md,
  `product.md`, specs, accepted ADRs) to those changed since `<ref>`
  (including untracked files), while open changes remain always
  included; a missing repository or unresolvable ref shall produce a
  clear error and exit 1.
- When `doctrina search <term> [...]` runs, the system shall report lines where every term matches case-insensitively, grouped by artifact category (specs, decisions, changes, skills, product, AGENTS.md) and ranked best-first within each category (heading, metadata-header, full-phrase, and filename matches score higher), excluding the change archive unless `--archive` is supplied. Finding nothing is not failing: a search with no match says so and exits successfully, like every other view. The command is strictly read-only.
- When `doctrina show <ref>` runs, the system shall resolve `<cap>-R<n>` to the nth requirement bullet of that spec (file order, printed with its EARS section name), `<cap>-C<n>` to the acceptance criterion carrying that explicit number (with its cited evidence), a four-digit number to the matching ADR, and a bare capability name to the spec's header block plus Purpose — read-only, answering a reference it cannot resolve with the usage class, as every command that takes a reference does.
- When `doctrina prime` runs, the system shall print the session
  primer — the gate digest, artifact counts, accepted ADR titles with
  the non-goal count, open changes with task progress, and the top
  next actions — assembled read-only from artifacts that already own
  each fact, and always exit 0.
- When `doctrina handoff` runs, the system shall print a Markdown
  handoff note — the gate digest, each open change with its unchecked
  tasks and exact resume command, and the prioritised next actions —
  as a view derived from the tree at call time, never written to disk,
  and always exit 0.
- When `doctrina status --view report [--since <days>]` runs, the system shall print a Markdown digest for the window (default seven days) — gate state, changes archived in the window from the index ledger, open work with task progress, artifact counts, and a local-git summary with the window's metrics that degrades silently outside a repository — read-only, with no network; the deprecated `doctrina report` shall print the same bytes from the same collector, and `--view agent-changelog` shall print the draft `report --agent-changelog` printed.
- When the pack's irreducible core alone exceeds the budget, the system shall report which artifacts cannot be reduced and exit 1 rather than return a pack over budget.
- When a task description is supplied via --for, the system shall rank artifacts by term coverage and density rather than by document length.
- When a context pack is assembled, the system shall place at most one open change in the irreducible core — the one the named capability or the task query identifies unambiguously — and shall place none there when more than one match equally.
- When a task query is given and no capability is named, the system shall place the spec that query identifies unambiguously in the irreducible core.
- When a read-only view is requested by name, the system shall render it from the shared collection, refuse an unknown name with the usage exit code and the names that exist rather than defaulting silently, and emit the same machine-readable envelope whichever view was named.
- When `doctrina prime` runs without `--rules`, the system shall keep the primer a fixed-size read: the accepted ADRs by title and the number of non-goals, never their full text.
- When resolving an `<cap>-RN` reference, the system shall number requirements over authored bullets only, skipping any bullet that lies inside an HTML comment.
- When reading a declared section of `product.md`, the system shall count a paragraph as one item alongside a bullet, and shall never read the template's own instructional comment as a declared item.
- When `doctrina prime` or `doctrina prime --pulse` lists an open change that carries a delivery, the system shall name that delivery beside it.
- When `doctrina context` assembles the change in focus without `--full`, the system shall leave out the HTML comments of its proposal, tasks and deltas — the templates' authoring instructions — and say so in each item's note.
- When `doctrina handoff`, `doctrina status` or `doctrina context` runs at a workspace root, the system shall answer for the workspace, as the workspace spec states, instead of refusing as outside a project; and `doctrina prime` in a registered repository shall name its workspace and open deliveries.
- When `doctrina prime --hook claude` or `doctrina prime --pulse` runs under Cursor — `CURSOR_VERSION` and `CURSOR_PROJECT_DIR` set — the system shall answer in Cursor's hook schema: nothing where the folder's `.cursor/hooks.json` already primes the session, `{"additional_context": …}` where it does not, and `{"continue": true}` for the pulse.
- When `doctrina onboard` runs, the system shall print the six steps of the cycle — install, describe the project, pick a first task and open it, write the delta and the tasks, implement and prove, close — mark each one done when the tree shows it, and for the first step not done print what to tell the human, where to ask, and the commands to run, exiting 0 and writing nothing.
- When `doctrina onboard` runs in a directory with no `.doctrina/`, the system shall name `doctrina init` as the first step instead of failing.
- When the current onboarding step is the first task, the system shall list up to six candidates read from the repository: acceptance criteria that cite no proof or a missing one, then a to-do marker left in a tracked code file.
- When all six onboarding steps are done, the system shall print the tour for a newcomer: the commands to read the project with and the path of the last archived change.
- When a change's archive would be refused, the system shall name the blockers in next and list the unchecked Verification items of its proposal in handoff.
- When `doctrina context --for` reads an open change, the system shall slice an ADDED delta of the change in focus like a spec — headers, Purpose and the items the task matches, the rest named — and shall read each parked change's proposal without the template's HTML comments, as it reads the change in focus.
- When `doctrina context --check` runs, the system shall measure what a session opens with, the files an agent loads every turn, the largest rendered task card of an open change and the largest capability pack, each against "context_limits" in .doctrina/config.json, and exit with the gate class when one is over its limit, naming how to cut or raise it; `--write` shall set a missing limit and lower one the use has fallen under, never raising one nor lowering one raised with a reason, and `--raise <scenario>=<n>` shall require a reason and keep it beside the limit.
- When `doctrina metrics --cost` runs, the system shall report, per change with cost data and per lane, the tokens spent, the tasks accepted at the first run of their Verify and the tokens per proven criterion — read from the local ledger (the console's agent result events, kept when the project sets "cost": "record") and from an agent session log named with --session, whose turns are charged to the change the latest doctrina command named — keeping with --record only token counts, the model and the change id in the git directory, and reporting a change with no data as not measured, never as zero.
- When a task's Verify fails or a close stops, the system shall log the failure in the git directory under a signature with change ids, paths, numbers and quoted values taken out; when one signature has stopped two changes or more and no person has settled it, `doctrina next` shall name it with the strongest fix in order — a test, a verify check, a rule, a skill — and `doctrina metrics --failures --resolve <key>` shall record it settled --by <kind>:<ref> or --skip with a reason in the versioned .doctrina/recurring.json.

### State-driven

- While a pack exceeds its budget, the system shall reduce accepted ADRs to title plus summary, and unnamed capability specs to title plus purpose, least relevant first, before omitting any artifact.
- While a change is open but not in focus, the system shall carry it in the context pack as a single degradable entry stating its status, its rationale, its task progress and the capabilities its deltas target.

### Unwanted-behavior (must-not)

- The system shall not silently omit an artifact from a pack; every degradation and omission shall be named in the report.
- The system shall not let the number of open changes decide whether a context pack can be assembled within its budget.
- The system shall not render a change's identifier as part of its title in any read-only view; the id and the title are separate fields and are printed as such.
- The system shall not tell an author to create a section that already exists.
- If a view cannot read git history, the system shall not name a cause that does not hold, and shall report the one condition the git door actually found — git absent, no repository, or a repository with no commits.
- The system shall not store onboarding progress; each run reads it from the tree.

## Acceptance criteria

The read path is spec-compliant when:

1. [verified] Every capability pack in this repository fits the default budget, and `context cli` is under 15,000 tokens (was ~37,900) — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
2. [verified] A tighter budget never yields a bigger pack, and a budget the core cannot meet exits 1 with an explanation — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
3. [verified] Degradation order is deterministic: the same tree and budget produce the same pack, everything degrades before anything drops, and the core is never touched — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
4. [verified] An ADR with no Scope: header appears in every scoped pack, and a scoped one appears only where it governs — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
5. [verified] A pre-change tree with no config block reads, rebuilds, and packs unchanged — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
6. [verified] A backlog of twenty open changes leaves every capability pack within the default budget, and each change is still present — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
7. [verified] The change in focus keeps its proposal, tasks and deltas whole while every parked change is a single entry — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
8. [verified] More than one change matching equally leaves none in focus, so the pack never silently decides what the reader is working on — verified by `packages/doctrina-cli/test/context-retrieval.test.js`.
9. [verified] No command module imports a binding out of a sibling command module, and no library module depends on a command module — verified by `packages/doctrina-cli/test/one-collector.test.js`.
10. [verified] Every view is a pure function of the snapshot, and each renders byte-identical output whether reached by its own command or by the view flag — verified by `packages/doctrina-cli/test/one-collector.test.js`.
11. [verified] An unknown view name exits with the usage code naming the nearest real one, and the machine-readable envelope keeps its shape whichever view is asked for — verified by `packages/doctrina-cli/test/one-collector.test.js`.
12. [verified] `prime --rules` prints the standing rules in full, and the primer names the ADRs without printing the non-goal text — verified by `packages/doctrina-cli/test/deprecation.test.js`.
13. [verified] `prime`, `handoff` and `report` print the title of a change with a multi-word id without the id in front of it, and the index records the same — verified by `packages/doctrina-cli/test/change-title.test.js`.
14. [verified] On a spec `doctrina spec new` has just created, `show <cap>-R1` returns the first authored requirement rather than the scaffold's EARS legend, and a spec with no authored requirement reports zero — verified by `packages/doctrina-cli/test/comment-is-not-content.test.js`.
15. [verified] Prose, two paragraphs and bullets are each read as declared, the template comment is not, an empty section is told to be filled while a missing one is told to be created, and this repository's four non-goals are unchanged — verified by `packages/doctrina-cli/test/non-goals-in-prose.test.js`.
16. [verified] A repository with no commits, a directory that is not a repository, and a repository with history each produce their own sentence, and `report` and `metrics` agree about the same tree — verified by `packages/doctrina-cli/test/one-state-one-sentence.test.js`.
17. [verified] A query with and without accents finds the same accented text, and folding does not make an absent term match — verified by `packages/doctrina-cli/test/retrieval-folds-and-refuses.test.js`.
18. [verified] No heading in the `handoff` or `report` document is glued to the preceding line, with open changes and with none — verified by `packages/doctrina-cli/test/o-handoff-e-markdown-valido.test.js`.
19. [verified] A search with no match and a reference that does not resolve each cost the class the CLI-wide contract gives them, so this spec and the `cli` spec cannot describe two different commands — verified by `packages/doctrina-cli/test/a-spec-descreve-o-cli-que-existe.test.js`.
20. [verified] A CRLF copy of a project estimates the same pack as its LF original, and a budget set exactly at that estimate passes on both — verified by `packages/doctrina-cli/test/o-orcamento-nao-depende-do-fim-de-linha.test.js`.
21. [verified] In a repository with history, `status --view report` prints what `report` printed, rates included, `status --view agent-changelog` prints what `report --agent-changelog` printed, and `report` still works while warning on stderr — verified by `packages/doctrina-cli/test/o-digest-tem-um-nome-so.test.js`.
22. [verified] An archived chore keeps its lane in the index whether written by `change archive` or derived by `index rebuild` (the two entries are equal), and the report's Lanes section counts it instead of reporting it unknown — verified by `packages/doctrina-cli/test/a-lane-sobrevive-ao-arquivamento.test.js`.
23. [verified] `prime` lists a change opened 20 days ago with `open 20d` — verified by `packages/doctrina-cli/test/o-close-avisa-a-change-esquecida.test.js`.
24. [verified] The working-tree fingerprint changes with an edit or a new file, not with an ignored file or an excluded top-level entry, and leaves the index empty of staged changes — verified by `packages/doctrina-cli/test/o-verify-verde-nao-roda-duas-vezes.test.js`.
25. [verified] The working-tree fingerprint is the same whether the tree is reached by its own path or through a symlink to it, as macOS's temporary directory is — verified by `packages/doctrina-cli/test/o-verify-verde-nao-roda-duas-vezes.test.js`.
26. [verified] `prime --pulse` is one line naming `0001-login` once it is open and the work command before, `prime --hook claude` is plain text without colour codes, `prime --hook cursor` is JSON whose `additional_context` stays within 9,000 characters, and an unknown agent exits 2 — verified by `packages/doctrina-cli/test/o-agente-recebe-o-estado-a-cada-prompt.test.js`.
27. [verified] `prime` lists a change archived today under Recently closed with its archive path, and the pulse names it as last closed — verified by `packages/doctrina-cli/test/o-trabalho-aparece-para-o-humano.test.js`.
28. [verified] On this repository `context gates --for "verify reuse fingerprint" --concat` stays within 10k tokens, omits AGENTS.md, digests the ADRs and slices the spec keeping the `verify --reuse` requirement, while `--full` is at least three times larger and includes AGENTS.md; the slice keeps headers, Purpose and an item's continuation lines and names each gap, and a spec the query does not touch stays whole — verified by `packages/doctrina-cli/test/o-pacote-de-contexto-e-enxuto.test.js`.
29. [verified] With a change open on `auth`, `prime` prints `Read for <id>: doctrina context auth --for "<title>" --concat` — verified by `packages/doctrina-cli/test/o-prime-entrega-o-comando-de-leitura.test.js`.
30. [verified] `prime` and the pulse name the delivery an open change carries — verified by `packages/doctrina-cli/test/o-fluxo-da-entrega-nao-tem-furos.test.js`.
31. [verified] The change in focus is read without the delta template's comment, its ops kept, and `--full` restores the comment — verified by `packages/doctrina-cli/test/o-pacote-de-contexto-e-enxuto.test.js`.
32. [verified] `handoff`, `status` and `context` answer at a workspace root and `prime` names the workspace and the open delivery in a repository — verified by `packages/doctrina-cli/test/a-orientacao-funciona-na-raiz-do-workspace.test.js`.
33. [verified] a scaffolded spec's slice counts no EARS form from the template comment — verified by `packages/doctrina-cli/test/a-segunda-auditoria-fecha-o-fluxo-multi-repo.test.js`.
34. [verified] under Cursor the Claude-format session hook yields or speaks Cursor's format, and the pulse answers beforeSubmitPrompt — verified by `packages/doctrina-cli/test/a-sexta-auditoria-confere-o-cursor.test.js`.
35. [verified] Before `init`, `onboard` exits 0 naming the install and writes nothing; after it, the description step names `intake --text` in an empty repository and `intake --from-code` where code exists — verified by `packages/doctrina-cli/test/o-onboarding-conduz-o-ciclo-uma-vez.test.js`.
36. [verified] The first-task step lists an unproven criterion and a to-do marker from a code file, never prose or a proven criterion, in text and in `--json`; each later step is ticked as the change is opened, planned, ticked and closed, and the closed project prints the newcomer's tour with the archive path — verified by `packages/doctrina-cli/test/o-onboarding-conduz-o-ciclo-uma-vez.test.js`.
37. [verified] An applied change whose proposal has unmet Verification boxes is shown by next with the archive's blockers, including how to declare a missing gate, and by handoff with each unchecked item — verified by `packages/doctrina-cli/test/next-e-handoff-nomeiam-o-bloqueio.test.js`.
38. [verified] An ADDED delta of the change in focus is sliced for the task with the matching item kept and the rest named, a parked change's entry carries no authoring comment, and this repository's gates pack for a task stays within 10k tokens — verified by `packages/doctrina-cli/test/o-pacote-de-contexto-e-enxuto.test.js`
39. [verified] A new project measures every scenario but the card, --write sets the limits, an AGENTS.md grown past its limit fails naming --raise, --write does not raise it, --raise without a reason is refused and with one passes and records it, and a later --write lowers the limits it set but keeps the raised one — verified by `packages/doctrina-cli/test/o-contexto-tem-orcamento-que-reprova.test.js`
40. [verified] A session log is split by the change the latest doctrina command named and keeps no text; metrics --cost reads not measured with no data, shows tokens per proven criterion and first-try tasks from a named session without recording it, records it once with --record keeping numbers only, and refuses a missing file; the console's result event carries the usage — verified by `packages/doctrina-cli/test/o-custo-e-por-criterio-provado.test.js`
41. [verified] The order has six levels from secrets to preference; prime --rules prints it with the stop rule, and a task card carries it in one line — verified by `packages/doctrina-cli/test/a-precedencia-decide-o-conflito.test.js`
42. [verified] Two occurrences of one failure differing in ids, paths and numbers share a signature; one change's failure is listed once and not named by next, the same failure in a second change is recurring and named by next with the ladder; --resolve refuses a missing --by or --skip, an empty ref and an unknown key, records a settlement that removes it from next; a stopped close is logged — verified by `packages/doctrina-cli/test/a-falha-recorrente-vira-trava.test.js`

## Out of scope for this spec

- The gate commands, the checks they run, and the drivers that sequence
  them — `validate`, `coverage`, `trace`, `verify`, `review`, `analyze`,
  `clarify`, `close`, `doctor` (covered by the `gates` spec).
- The command surface, exit-code conventions, and scaffolding/workflow
  commands (covered by the `cli` spec).
- Semantic fidelity judgement of any artifact (ADR 0005).
