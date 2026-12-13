# Spec — Templates and Scaffolding

**Capability:** templates
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Source:** `packages/doctrina-cli/src/lib/{templates,templates-model,playbook,agent-changelog}.js`, `packages/doctrina-cli/scripts/copy-templates.js`, `.doctrina/templates/**`
**Last updated:** 2026-09-11
**Version:** 0.38.0

## Purpose

Define the canonical set of templates Doctrina ships, the placeholder
syntax they use, and the per-agent adapters available at install time.
The CLI consumes this spec to drive `doctrina init` and the
`doctrina spec|change|decision|skill new` commands.

## Requirements (EARS)

### Ubiquitous

- The system shall provide templates under `.doctrina/templates/` for
  every artifact type Doctrina supports: root `AGENTS.md`, the
  `.doctrina/` skeleton, capability specs, change folder contents
  (proposal, tasks, design, spec delta), and ADRs.
- The system shall provide per-agent adapters under
  `.doctrina/templates/adapters/<agent>/` for each supported agent.
- The system shall provide a `hooks/pre-commit.sample` template
  under `.doctrina/templates/hooks/`, consumed by the
  `doctrina hooks install` command.
- The system shall provide a `spec-bug.md.template` under
  `.doctrina/templates/`, used by `doctrina spec new <cap> --bug`
  to scaffold bug-shaped specs that follow the Kiro
  current/expected/unchanged three-section pattern.
- The system shall provide a `hooks/watch.sample` template under
  `.doctrina/templates/hooks/`, a POSIX shell script wiring
  `doctrina validate` through a user-installed file watcher
  (such as `entr` or `fswatch`). The template is not
  auto-installed; users wire it into their dev setup by hand.
- The system shall provide a `skill.md.template` under
  `.doctrina/templates/`, used by `doctrina skill new <name>`
  to scaffold on-demand procedural memory files matching the
  `skills` capability spec.
- The system shall use the placeholder syntax `{{NAME}}` (double curly
  braces around an uppercase/digit/underscore token).
- The system shall reserve and document the canonical token set in the
  templates `README.md` so users and CLI authors share one vocabulary.
- The system shall treat an adapter file as a hub pointer only when its template declares the AGENTS_MD_PATH token; slash-command shims reach the hub through their parent pointer file and shall not be required to name it.
- The system shall define one canonical position for the doctrina:surface block, taken from the shipped AGENTS.md template, and shall use it for both `init` and `templates update`.
- The system shall hold one definition of the artifact categories a well-formed index.json carries, and shall use it both to write the index at init and to measure a project in `templates check`.
- The system shall resolve every template through a chain, per file: a template under the project's `.doctrina/templates/` wins, and anything absent falls back to the copy shipped with the installed CLI.
- The system shall require every command to declare a purpose and a when-trigger, and shall generate the AGENTS.md surface block from those declarations, organised by the moment the command is reached for.
- The system shall hold the generated surface block to a declared line budget, reporting an overrun as a finding rather than growing the block.
- The contract template shall carry Wiring, Selectors and Budgets tables, and a Values column on Environment, each documenting what the corresponding runtime check verifies.
- The spec template shall carry an optional `### Pipeline` block documenting that a step may only require what an earlier step produced.
- The system shall treat the playbooks it prints as templates resolved project-over-bundled per file, so an adopting team can replace the procedure its agent executes.
- The system shall pre-render every variable part of a playbook into a plain token value, and shall not evaluate conditionals or loops declared inside a template.
- The system shall resolve every declared size budget from the project's contract, falling back to the shipped default only when the project declares none, so one ceiling is never read from two places.
- The system shall state what a template recommendation costs against the declared budget it spends from, whenever following that recommendation would write into a file with a declared ceiling.
- The system shall generate the published package's template tree from the canonical tree at pack time, keeping the canonical tree the only authored copy, so that a template fix cannot land on one tree and miss the other.
- The system shall ship the consolidation playbook as a template resolved project-over-bundled, like the work, chore and bootstrap playbooks.
- The system shall state the change cycle in the AGENTS.md template and in the always-applied Cursor rule alike — a request that changes behaviour opens a change before code is edited, one change per activity, the change id in the first sentence to the human, `context --for` rather than `prime` for the spec, the exported project skills, and the archive path repeated after `close` — keeping every other rule in AGENTS.md.
- The system shall render the work playbook's read step with `--for` and the request, one quote-free line of at most 80 characters, through the documented `FOR` token.
- The system shall ship `delivery.md.template` and the `delivery` playbook, resolved through the per-file chain like every other template, with the delivery tokens (`DELIVERY_ID`, `DELIVERY_TITLE`, `DELIVERY_REF`, `DELIVERY_PROJECTS`) and the playbook tokens (`DELIVERY_FILE`, `ROUTING`, `TOOLS`) documented in the templates README.
- The system shall ship the absorb playbook as a template resolved project-over-bundled, like the bootstrap playbook, each carrying the rules that keep a spec to its source and the fact check before the gates.
- The system shall run `doctrina validate --fix` among the absorb playbook's gates.
- The system shall show in every ops example an [unverified] criterion with no citation, name replace-criterion in the delta template, and scaffold product.md with an Open questions section.
- The bootstrap playbook, `spec new --help` and `change delta --help` shall show each EARS section's shape in English and in Portuguese ("When <trigger>, the system shall …", "The system shall not …"; "Quando …, o sistema deve …", "O sistema não deve …"), and the bootstrap's `spec new` line shall carry `--status active`, so a requirement is written in its shape before the file exists.
- The work playbook shall tell the agent that a conflict between the request and a stated requirement, or between two given tests, is recorded under Open questions and stops the work, without a special case or an edit to a test the change did not write.
- Each playbook that asks the person a question shall say what a session with nobody to answer does instead.

### Event-driven

- When the CLI scaffolds an artifact, the system shall substitute every
  occurrence of every supplied token in a single pass.
- When the CLI is invoked with `--agent <name>`, the system shall install
  only the adapter matching `<name>`.
- When the CLI is invoked with `--agent all`, the system shall install
  every adapter under `templates/adapters/`.
- When `doctrina init --agent claude` or `--agent cursor` (or `--agent all`) runs, the system shall additionally install the core workflow (`work`, `next`, `context`, `status`, `why`) where the agent discovers it — `.claude/commands/doctrina-*.md` for Claude Code and `.cursor/skills/doctrina-*/SKILL.md` for Cursor, each skill named after its folder with `disable-model-invocation: true` — every one a thin prompt that invokes the CLI, which stays the single source of truth.
- When `doctrina templates check` runs, the system shall verify each installed agent adapter (inventoried from the shipped adapter template tree) still references `AGENTS.md`, and shall report a finding with the fix when the pointer is gone.
- When an adapter is resolved by name, the system shall prefer a project-local directory at `.doctrina/templates/adapters/<name>/` over a bundled adapter of the same name, and shall report which source it used.
- When an adapter is resolved by name, the system shall prefer a project-local directory at `.doctrina/templates/adapters/<name>/` over a bundled adapter of the same name, and shall report which source it used.
- When `doctrina templates check` reports a finding, the system shall name the command that resolves that finding, or state that repair is manual.
- When `templates update` inserts a missing doctrina:surface block, the system shall place it at the canonical position rather than appending it, and a second run shall change nothing.
- When `templates update` previews a doctrina:surface change, the system shall show the differing lines, or the block body and its destination, rather than a one-line summary.
- When a scaffolding command uses a project template rather than the bundled one, the system shall say so.
- When `doctrina templates list` runs, the system shall label each template with the source it resolved from and mark a project file that shadows a bundled one.
- When a project is scaffolded or upgraded, the system shall write a marker-delimited agent-facing changelog naming only what alters agent behaviour in the installed version.
- When a playbook is rendered, the system shall expand its colour markup before substituting tokens, so a token's value cannot introduce markup, and shall remove a line that holds only a token whose value is empty.
- When `doctrina templates check` runs, the system shall report a playbook that does not resolve, and one whose body is empty, has no numbered first step, or leaves a colour span unclosed.
- When the agent-facing changelog is drafted, the system shall propose one candidate bullet per archived change in the window that touched a documented surface, newest first, capped at the block's bullet limit, and shall name the window it used and every candidate that did not fit.
- When an archived change in the window touched no documented surface, the system shall propose no bullet for it and shall say that it proposed none, rather than emitting an empty block.
- When a playbook describes closing a change, the system shall name every gate that asks the author to WRITE something — the documentation, the changelog entry, and the declaration that a named surface is only mentioned — before the close refuses for want of it.
- When `doctrina upgrade` runs, the system shall report, in its scaffold-shape step, every finding `templates check` reports — the ones the additive update repairs as pending steps, and each one no command repairs (a hub pointer that lost AGENTS.md, a broken playbook) with its named fix — and shall exit with the gate class while any is left, with or without `--write`, because "nothing to upgrade" over a project the check fails is a green light on red.
- When the deprecated `doctrina templates check` or `doctrina templates update` runs, the system shall behave as before and name `doctrina upgrade` (or `doctrina upgrade --write`) on stderr.
- When `doctrina upgrade` runs over a project whose installed agent command shim tells the agent to run a deprecated or removed command, the system shall report that shim as a finding naming the command and the rewrite that repairs it (`doctrina adapter add <agent> --force`), and shall exit with the gate class until it is repaired, because a shim is copied once and an upgraded CLI otherwise leaves the agent on the old flow in silence.

### State-driven

- While a target file already exists at the destination path, the system
  shall refuse to overwrite it unless `--force` is supplied.
- While a required token has neither a command-line value nor a defined
  default, the system shall prompt the user and refuse to scaffold
  silently with an empty value.
- While the generated surface block is written into AGENTS.md, the system shall treat the two size budgets as coupled and report the smaller of their two slacks as the remaining headroom.
- While `.doctrina/config.json` declares `"surface": "core"`, the system shall generate the command block of `AGENTS.md` with the session loop only — `prime`, `work`, `context`, `close`, `next`, `validate`, `doctor`, `handoff` — and a line that defers every other command to `doctrina --help`; a project that declares no surface shall keep the full block, and `doctrina init` shall write `core` unless `--surface full` is given.

### Unwanted-behavior (must-not)

- The system shall not install adapters the user did not select.
- The system shall not modify files outside the project directory.
- The system shall not introduce conditional logic, loops, or includes
  into the template syntax. Anything richer is a CLI concern, not a
  template concern.
- The system shall not name a remedy that cannot resolve the finding it is attached to.
- The system shall not scaffold a project that immediately reports a pending template update.
- The system shall not require a project to vendor the whole template tree in order to override one file.
- The system shall not place a generated block inside another generated block; a marker comment ends the preceding section just as a heading does.
- A freshly scaffolded contract shall not fail its own `contract check`: placeholder rows are scaffolding, not declarations.
- The system shall not write the agent-facing changelog from the draft, and shall not raise the block's bullet cap to fit more candidates; the draft proposes and a person decides.
- If appending the recommended stub sections would take AGENTS.md past its declared line ceiling, the system shall not append them, and shall report the shortfall instead of resolving one gate's recommendation by breaching another gate's refusal.
- The system shall not restate a declared sequence inside a playbook; a playbook shall point at the command that prints it, so a reader never meets a second copy that has gone stale.
- The system shall not install an adapter file that hands the agent `doctrina analyze`, `doctrina change apply` or `doctrina change archive` as manual steps; the work commands an adapter installs shall preview with `doctrina change check <id>` and finish with `doctrina close <id>`, the one definition of done.

### Optional

- Where additional agents become relevant (Copilot, Gemini CLI, Windsurf),
  the system may add a new directory under `templates/adapters/<agent>/`
  without changing the substitution contract or existing adapters.

## Supported adapters (v0.1)

| Agent | Files installed | Notes |
|-------|-----------------|-------|
| `claude` | `CLAUDE.md` + `.claude/commands/doctrina-{work,next,context,status,why,onboard}.md` | `@AGENTS.md` pointer plus native slash commands for the core loop. |
| `codex` | none | OpenAI Codex CLI reads `AGENTS.md` natively. |
| `cursor` | `.cursor/rules/00-doctrina.mdc` + `.cursor/skills/doctrina-*/SKILL.md` | `alwaysApply: true` rule plus the core loop as skills, invoked with `/`. |
| `copilot` | `.github/copilot-instructions.md` | GitHub Copilot repository-level instructions; points at AGENTS.md. |
| `gemini` | `GEMINI.md` at project root | Gemini CLI native; points at AGENTS.md. |
| `aider` | `CONVENTIONS.md` at project root | Read-only context once wired in (`--read` / `.aider.conf.yml`); points at AGENTS.md. |
| `windsurf` | `.windsurfrules` at project root | Windsurf rules file; points at AGENTS.md. |
| `continue` | `.continue/rules/00-doctrina.md` | Continue.dev rules directory; points at AGENTS.md. |
| `amp` | none | Sourcegraph Amp reads `AGENTS.md` natively. |
| `devin` | none | Cognition Devin reads `AGENTS.md` natively. |
| `factory` | none | Factory AI reads `AGENTS.md` natively. |
| `jules` | none | Google Jules reads `AGENTS.md` natively. |
| `kiro` | none | Kiro (IDE and CLI) reads a root `AGENTS.md` natively, always included. |

## Acceptance criteria

A repository's `.doctrina/templates/` directory is spec-compliant when:

1. Every file path listed in the v0 template inventory exists — proven
   by the inventory test in `packages/doctrina-cli/test/templates.test.js`.
2. Every template carries at least one `{{TOKEN}}` placeholder using only
   tokens from the canonical set — proven by the token-contract test in
   `packages/doctrina-cli/test/templates.test.js`.
3. Every adapter file is under 30 lines — enforced as an error by
   `packages/doctrina-cli/src/commands/validate.js`.
4. The canonical token set is enumerated with meaning and default for
   each token in `.doctrina/templates/README.md`; a template using an
   undocumented token fails `packages/doctrina-cli/test/templates.test.js`.
5. [verified] A broken adapter pointer is a named `templates check` finding — verified by `packages/doctrina-cli/test/integration.test.js`.
6. [verified] A project-local adapter is installable by name and overrides a bundled adapter of the same name — verified by `packages/doctrina-cli/test/integration.test.js`.
7. [verified] A project-local adapter is installable by name and overrides a bundled adapter of the same name — verified by `packages/doctrina-cli/test/integration.test.js`.
8. [verified] A fresh `doctrina init --agent <name>` passes `templates check` for every bundled adapter — verified by `packages/doctrina-cli/test/remedies.test.js`.
9. [verified] Every finding's printed remedy, executed verbatim, clears that finding — verified by `packages/doctrina-cli/test/remedies.test.js`.
10. [verified] A fresh `init` and an `upgrade --write` of a block-less tree produce the same section order, and a second upgrade is a no-op — verified by `packages/doctrina-cli/test/integration.test.js`.
11. [verified] The preview names the destination and shows the block content or the changed lines — verified by `packages/doctrina-cli/test/integration.test.js`.
12. [verified] A freshly initialised tree needs zero `templates update` operations and passes `templates check` — verified by `packages/doctrina-cli/test/integration.test.js`.
13. [verified] `init` writes every artifact category the schema declares, stamped with the running CLI version — verified by `packages/doctrina-cli/test/integration.test.js`.
14. [verified] A project-local template overrides the bundled one and its tokens still substitute, while a template with no local override falls back — verified by `packages/doctrina-cli/test/integration.test.js`.
15. [verified] An empty project templates directory behaves exactly as before the chain existed — verified by `packages/doctrina-cli/test/integration.test.js`.
16. [verified] Every command declares a purpose, a when-trigger, and a known moment, and the block carries those triggers within its declared budget — verified by `packages/doctrina-cli/test/commands.test.js`.
17. [verified] The agent-facing changelog is three to six agent-scoped bullets for the running version, written at init and refreshed by upgrade — verified by `packages/doctrina-cli/test/commands.test.js`, `packages/doctrina-cli/test/integration.test.js`.
18. [verified] A scaffolded contract passes `contract check` and reports its runtime surface as unchecked — verified by `packages/doctrina-cli/test/runtime-commands.test.js`.
19. [verified] Every playbook variant — work, chore, pinned capability, thin prompt and bootstrap — renders byte-identically to the pre-migration implementation, colour codes included — verified by `packages/doctrina-cli/test/playbooks.test.js`.
20. [verified] A playbook placed in the project's template directory overrides the bundled one per file, leaving the others bundled — verified by `packages/doctrina-cli/test/playbooks.test.js`.
21. [verified] A token's value carrying colour markup is printed literally rather than expanded — verified by `packages/doctrina-cli/test/playbooks.test.js`.
22. [verified] A missing or malformed playbook is reported by `templates check` with the remedy that clears it — verified by `packages/doctrina-cli/test/playbooks.test.js`.
23. [verified] A change touching a command, flag or exit code proposes exactly one bullet and one touching none proposes nothing; the draft is newest-first, capped at the block's limit, and states its window and what it truncated — verified by `packages/doctrina-cli/test/agent-changelog.test.js`.
24. [verified] The headroom left in the two coupled budgets is reported before either is breached, and the overflow warning still fires once one is past — verified by `packages/doctrina-cli/test/coupled-budgets.test.js`.
25. [verified] `doctor` and `templates check` quote one size for the surface block, and a ceiling declared in the contract beats the shipped literal for both budgets — verified by `packages/doctrina-cli/test/coupled-budgets.test.js`.
26. [verified] With room, the recommendation and its remedy are unchanged and the applied cost equals the estimate; without room, the finding names the cost and the remedy names the cut — verified by `packages/doctrina-cli/test/a-recommendation-states-its-cost.test.js`.
27. [verified] Without room `templates update --write` stands down leaving the file untouched, and making the room it asks for clears the hold — verified by `packages/doctrina-cli/test/a-recommendation-states-its-cost.test.js`.
28. [verified] The work playbook names the writing gates and no longer restates the closing sequence, and every playbook variant still renders byte for byte against its golden — verified by `packages/doctrina-cli/test/playbooks.test.js`.
29. [verified] The packaging chain holds end to end — the canonical tree is the one in version control, the pack hook writes the packaged tree from it after clearing it, and the package's `files` ships the result — verified by `packages/doctrina-cli/test/o-template-que-envia-e-o-que-vale.test.js`.
30. [verified] Over a project with one repairable and one manual finding, the upgrade preview reports every finding the check reported and exits 1, `upgrade --write` writes what `templates update --write` wrote and stays red until the named fix is run, and both templates operations warn naming the upgrade — verified by `packages/doctrina-cli/test/o-upgrade-cobre-o-templates.test.js`.
31. [verified] With every adapter installed, no installed file names a manual analyze, apply or archive, and each `/doctrina-work` command previews with `change check` and finishes with `close` — verified by `packages/doctrina-cli/test/os-slash-commands-fecham-pelo-close.test.js`.
32. [verified] A claude shim carrying the 0.16 `analyze` → `change apply` step makes `upgrade` exit 1 naming the file, the deprecated command and `doctrina adapter add claude --force`; running that fix clears it and the upgrade exits 0; `change check` titles its first section `structure` — verified by `packages/doctrina-cli/test/o-upgrade-ve-o-slash-command-defasado.test.js`.
33. [verified] The consolidation playbook renders from its template with the change id, the capability and its measured shape — verified by `packages/doctrina-cli/test/uma-spec-tambem-encolhe.test.js`.
34. [verified] The AGENTS.md template and the Cursor rule template each state all eight parts of the cycle, and the rule stays always-applied — verified by `packages/doctrina-cli/test/o-ciclo-vale-sem-citar-o-framework.test.js`.
35. [verified] The work playbook for `expire the "session" token` prints `doctrina context auth --for "expire the session token" --concat`, and the query is quote-free and at most 80 characters — verified by `packages/doctrina-cli/test/o-prime-entrega-o-comando-de-leitura.test.js`.
36. [verified] The absorb playbook printed by `intake --from-code` prints no requirement without the code that does it and the fact check by a reader that did not write the spec, and the bootstrap playbook renders the no-invention step and the re-read before the gates — verified by `packages/doctrina-cli/test/o-codigo-existente-vira-intake.test.js` and `packages/doctrina-cli/test/playbooks.test.js`.
37. [verified] the absorb's gate step heals the index — verified by `packages/doctrina-cli/test/a-quinta-auditoria-mede-a-escala.test.js`.
38. [verified] the cursor adapter installs the core loop as skills with the frontmatter Cursor requires — verified by `packages/doctrina-cli/test/o-cursor-recebe-skills-e-o-guard-falha-fechado.test.js`.
39. [verified] The core block names eight real commands with their triggers in at most 14 lines; a new project stores `"surface": "core"`, validates with no omitted-command warning and needs no upgrade; switching the key and running `upgrade --write` regenerates the block either way; a project with no key keeps the full block; an unknown value is reported by `validate` and refused by `init` with exit 2 — verified by `packages/doctrina-cli/test/o-hub-lista-so-o-ciclo-basico.test.js`.
40. [verified] `init --agent kiro` installs no file, `kiro` is listed with the agents that read `AGENTS.md` natively, and the packed install drives it like the other twelve — verified by `packages/doctrina-cli/test/templates.test.js` and `scripts/e2e-packed.mjs`.
41. [verified] No example in the work playbook, change --help or the delta template shows an [unverified] criterion citing proof; the delta names replace-criterion; product.md has an Open questions section — verified by `packages/doctrina-cli/test/exemplos-seguem-as-regras.test.js`.
42. [verified] `spec --help` and `change --help` show the English and Portuguese EARS shapes; coverage quotes a spec's own deferral header; `change check` names `change fill` for an unwritten What and scaffold tasks — verified by `packages/doctrina-cli/test/as-mensagens-nomeiam-o-que-fizeram.test.js`
43. the work playbook golden carries the conflict rule, verified by `packages/doctrina-cli/test/playbooks.test.js`
44. the bootstrap and work goldens carry the no-person guidance, verified by `packages/doctrina-cli/test/playbooks.test.js`

## Out of scope for this spec

- The CLI command surface that consumes these templates (covered by the
  `cli` spec).
- The empirical A/B validation protocol (covered by the `validation` spec).
