# Spec — Command-Line Interface

**Capability:** cli
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Source:** `packages/doctrina-cli/src/index.js`, `packages/doctrina-cli/src/commands/next.js`, `packages/doctrina-cli/src/lib/{commands,args,flag-catalog,exit-codes,json-out,colors,suggest,version,project,prompt,actions,shell}.js`, `tsconfig.json`, `packages/doctrina-cli/src/commands/mcp.js`, `packages/doctrina-cli/src/lib/mcp.js`, `packages/doctrina-cli/src/lib/help-text.js`
**Last updated:** 2026-09-11
**Version:** 0.69.0

## Purpose

Define the `doctrina` command surface, the conventions every command
honours, the implementation constraints the package follows, and the
exit-code contract. The canonical operation catalog is `OPERATIONS` in
`packages/doctrina-cli/src/lib/commands.js` — the single place the
surface is named; `--help` is generated from it, and drift tests hold
it equal to the dispatch table, the AGENTS.md hub, and the CLI
reference docs (EN and PT). Gate and read-path command semantics are
specified in the `gates` and `insight` capability specs, and the
commands that author artifacts in the tree in the `authoring` spec;
this spec owns the surface itself — the executable, its flags, its
exit codes, its output envelope and the cross-cutting doors every
command shares (git, the lexicon, the usage log).

## Requirements (EARS)

### Ubiquitous

- The system shall expose the executable `doctrina` via the `bin` field
  of `packages/doctrina-cli/package.json`.

- The system shall implement every command using only the Node.js
  standard library; the runtime dependency list shall remain empty.

- The system shall print a usage summary when invoked with `--help`, `-h`, or with no arguments outside a terminal — in a terminal `doctrina` alone opens the console — opening with where to start (`doctrina init`, then `doctrina next`) and grouping one line per command — its subcommands joined — under the moment it is reached for, in the order of the AGENTS.md block, with deprecated names last, each pointing at its replacement.

- The system shall print the package version when invoked with
  `--version` or `-v`.

- The system shall exit 0 on success and a non-zero code on error.

- The system shall prefix every error line with `error:` and may
  emit an optional `hint:` line with an actionable next step.

- The system shall declare each command's accepted flags in that command's own module, and shall parse an invocation in two passes — resolving the command name first, then re-parsing with that command's declared flags merged over the global set.

- The system shall accept a declared flag in any position relative to the command's positional arguments, with identical results.

- The system shall exit with one of five documented classes: 0 success, 1 a failed gate, 2 a wrong invocation, 3 a missing precondition, 4 an environment that cannot run the command.

- The system shall define the exit-code classes in one module, print them in the top-level help from that same definition, and document them in the user-facing reference.

- The system shall invoke and interpret git in one module, distinguishing a repository with history from an empty one, from a directory that is not a repository, and from a command that failed; no other module shall invoke git directly.

- The system shall accept a JSON output flag on every command and emit a payload carrying a schema version, the invocation, a success flag, and the exit code.

- The system shall derive a decision's index record in exactly one place, so that creating an ADR and rebuilding the index produce the same record.

- The system shall typecheck its own source with checkJs and shall emit nothing, so the published package stays plain ESM that node runs with no transpile step.

- The system shall declare the shapes it passes between modules — the index record, the flag map, the artifact model, the context pack item — rather than relying on inference from a first use.

- The system shall record which operation ran only when the operator names a log file, shall record the operation alone and never its arguments, and shall make no network call.

- The system shall define in one module the vocabulary it reads natural language with — how text is folded, which words carry no signal, and how strongly a document answers a query — and every command that ranks or classifies text shall read it from there.
- The system shall declare each deprecated operation in one place with the command that replaces it, the reason, and the version from which it is deprecated, and shall keep the deprecated name working until a later release removes it.
- The system shall emit a JSON envelope whose `ok` and `exit_code` are derived from the code the command actually returns, so a consumer branching on the payload reaches the same verdict as one branching on the process.
- The system shall capture, into the `--json` envelope, every line a command writes to the process's standard error stream as well as to the console, with carriage returns stripped, so that the envelope carries what the terminal showed and standard output stays pure JSON.
- The system shall name the invoked operation alone in the JSON envelope's command field, carrying any arguments separately, so a consumer branches on one stable value.
- The system shall never tell a person to run a deprecated command from its own output — a `--help` text, a closing hint, a validation warning — except on a line that says the name is deprecated, because a deprecated name keeps working and nothing else would catch the CLI teaching the path it retired.
- The system shall label the first step of the closing sequence by the gate it holds, `structure`, in `close --help` and in the close's own output, and shall name `doctrina change check <id>` as its rerun.
- The system shall generate its shell completion scripts (bash, zsh, pwsh) from the live operations of the catalog only, leaving deprecated ones out, because completion is how a person discovers what to type and a deprecated name still runs for the script that already types it.
- The system shall keep every value of a string flag given more than once, in order, for a command that takes it repeatedly, while a single reading of the flag still returns the last value.
- The system shall name, in a Usage line that enumerates a command's subcommands, every subcommand that command dispatches, and shall describe each one in the help body.
- The system shall quote every path and title it interpolates into a printed command line, so that the shell reads each back verbatim: double quotes for plain text, single quotes when the text holds a quote, a backtick, `$`, `\` or `!`.
- The system shall load only the command module it runs, and route `doctrina workspace guard` to a door that loads the registry reader and the guard decision alone.

### Event-driven

- When the user invokes an unknown top-level command or
  subcommand, the system shall suggest the closest match by edit
  distance when one exists within a threshold of three.

- When `doctrina next` runs, the system shall inspect the `.doctrina/` tree and print the recommended next workflow actions in priority order: runtime declarations that no longer hold, a pending `.doctrina/intake.md` (not yet `converted`) or an unspecced project, index drift — a `validate` error that blocks the close, fixed by one runnable command, and read by every action below it — then open changes (missing proposal, unchecked tasks, deltas ready to apply, applied but not archived), ADRs still in `proposed` status, accepted ADRs with neither `Evidence` nor `Landed` proving them (suggesting `decision land`), and a single skill-capture nudge when no skill exists yet and an archived change is fix-shaped. When no work is open the system shall say so and point at `doctrina work "<prompt>"`, or at `doctrina intake` for a project with nothing specced. With `--json` the system shall emit the action list as JSON. The command is strictly read-only and shall exit 0.

- When a spec declares a `**Depends on:** <caps>` header, the system shall
  record the capability list in the index, show the graph in `doctrina why`
  (both directions), pull the dependency specs into `doctrina context
  <cap>`, and flag dependents of touched capabilities in `doctrina review`
  (ADR 0014).

- When `doctrina close`, `doctrina change apply`, `doctrina change archive`, or `doctrina change check` receive multiple ids, the system shall run each id independently and exit with the worst per-id result.

- When `doctrina close` runs, the system shall print an advisory ADR checkpoint (accepted ADRs whose text cites the touched capabilities, with the amend commands) after analyze, and an advisory `skill suggest` listing after validate; neither shall block the close.

- When `doctrina clarify` runs with `--lang pt` or `--lang en`, the system shall apply that lexicon regardless of the project config and the per-file stopword heuristic.

- When `doctrina validate` finds an open change's delta whose `**Operation:**` header is missing or not one of ADDED, MODIFIED, or REMOVED, the system shall warn, naming the file and the fix.

- When `doctrina analyze` finds `tasks.md` still carrying a scaffold placeholder task (`- [ ]` with no text, checked or not), the system shall fail, telling the operator to plan the change before implementing; `change check` and `close` inherit the refusal.

- When `doctrina validate` finds an open change whose `tasks.md` still carries scaffold placeholder tasks, the system shall warn that the change was opened but never planned.

- When a command cannot run because the project is not set up, the system shall exit with the precondition class and name the setup command that clears it.

- When a history-reading command runs where there is no history, the system shall report that there is nothing to measure and exit successfully, rather than surfacing a git plumbing error.

- When a command with no structured payload of its own runs with the JSON flag, the system shall return its human output as string arrays inside the versioned envelope, with terminal colour removed.

- When the declared verification checks run, the system shall run the typecheck first, before the test suite.

- When recording a usage sample fails for any reason, the system shall continue and report the command's own result unchanged.

- When `doctrina metrics --commands` runs, the system shall report the operations invoked and the catalog operations never invoked in that sample.

- When `doctrina context --for "<task>"` runs, the system shall rank on-demand skills by the task's match against their trigger and mark the ones that match.

- When `doctrina next` runs, the system shall compute the recommended actions as records carrying a stable kind id, the operation and its arguments, the reason, the gate it clears, a severity, and whether it may be run unattended, and shall derive the printed line from those same fields.

- When `doctrina next --run` runs, the system shall execute the first runnable action in process and stop, exiting with that command's own code; when no action is runnable it shall name the action that requires a person and exit successfully.

- When two surfaces rank the same text, the system shall rank it identically, deriving any single score from the same relevance it orders by rather than computing a second one.

- When a caller asks which files changed, the system shall distinguish an empty answer from an inability to answer, and shall let the caller choose whether untracked files and a branch's earlier commits count.

- When a period is reported, the system shall aggregate the recorded lanes and count a change with no recorded lane as unknown rather than assigning it one.
- When a deprecated operation is invoked, the system shall run it and warn once on the error stream, naming the replacement, so that a caller reading standard output receives exactly what it received before.
- When a superseded command name is invoked with `--json`, the system shall include the replacement command, the version from which the old name is legacy, and the reason in the JSON envelope, in addition to the notice it writes to standard error.
- When `doctrina next` runs, the system shall recommend an action for every gate signal the diagnostic reports — uncovered or dangling acceptance criteria, unrealized product intent, an undeclared build gate, and an active spec whose implementation is still planned — computed from the same collection the read-only views render.
- When a refused flag is a near miss for one the command declares, the system shall name the declared flag as a suggestion, and shall still print the command's help when the help flag is present alongside it.
- When a command is given a reference that does not resolve — a capability, a change id, an ADR number, a requirement or an acceptance criterion — the system shall report the usage class and name the reference, because the invocation is what has to change.
- When `close` is given a change id that does not resolve, the system shall refuse with the usage class before sequencing any step, as every other command that takes a change id does.
- When an invocation is refused for an undeclared flag and JSON output was requested, the system shall emit the envelope reporting the refusal and its exit code rather than an empty payload.
- When an invocation names an operation removed from the catalog, the system shall run nothing and answer with the usage class, naming the version that removed it and the command that replaces it — in the `--json` envelope too — rather than "unknown command" and a guess.
- When `doctrina next` runs at a workspace root, the system shall answer with the workspace's next actions, as the workspace spec states, and shall not recommend `doctrina init` there.
- When `doctrina next` runs inside a project that an open workspace delivery is routed to, the system shall name `doctrina work "<title>" --delivery <id>` while the project has no change for it, and the workspace's `doctrina next` once every change it has for it is archived.
- When a command run with `--json` stops before it builds its payload, the system shall still print the JSON envelope with `ok: false`, the exit code and an `error` field.
- When `doctrina next` runs at a workspace root with more than ten actions, the system shall print the first ten and count the rest, while `--json` carries every one.
- When doctrina help is run, with or without a command and a subcommand after it, the system shall print the help that --help prints there.
- When `doctrina next` reports an applied change, the system shall name what the coverage step of its close refuses — each criterion the change writes with no proof, by capability and number, and the spec file to edit — and shall not mark that close runnable while any remains.
- When a project command runs in a directory with no `.doctrina/` below a project root of the same repository, the system shall run it at the nearest `.doctrina/` above and say so on stderr, never searching past the repository root or a workspace root.
- When `doctrina mcp` runs in a project, the system shall serve the Model Context Protocol on stdio with read-only tools that each run the matching CLI command in the project and return its text and exit code — prime, context, show, search, status, next, why, validate, change check, guard check and guard scan of a text — marking every tool readOnlyHint, exposing nothing that writes, refusing an argument that starts with "-" and an unknown tool or argument as an error result, and answering a notification with nothing.
- When --help follows a command and one of its subcommands, the CLI shall print that subcommand's entry and the command that prints the whole help.
- When doctrina change apply applies a change outside a close, it shall name doctrina close as the next step.

### State-driven

- While a destination file already exists, the system shall refuse to
  overwrite it unless `--force` is supplied.

- While the current working directory does not contain `.doctrina/`, every command shall exit with the precondition class and the same message, except those that answer from the CLI itself rather than from a tree — `init`, which creates one, `onboard`, whose first step is that install, `ui`, whose panel says there is no project and names the install, `next`, which names the door, `completion` and `ci --emit`, which render from their own declarations, and `templates list`, which shows what would be resolved — along with `--help` and `--version`, which are not commands.

### Unwanted-behavior (must-not)

- The system shall not depend on any package outside the Node.js
  standard library at runtime.

- The system shall not write outside the project working directory.

- The system shall not emit telemetry or make network calls.

- The system shall not read a flag a command has not declared, and shall not document an undeclared flag in a command's Options block.

- The system shall not report a missing precondition or an unusable environment with the same code as a failed gate.

- The system shall not report a git invocation that exited non-zero as a successful empty result.

- The system shall not treat a non-interactive stdin as consent for a destructive operation.

- The system shall not emit terminal colour codes in JSON output, and shall not let a command writing directly to the output stream escape the envelope.

- The system shall not accept a value-taking flag written without a value; it shall report a usage error rather than fall back to the default.

- The system shall not treat an action that requires a human decision — accepting a decision, completing a task, authoring a proposal or a skill — as runnable, however mechanical the resulting edit would be.
- The system shall not list a deprecated operation in the generated command-surface block, and shall not report its absence from that block as documentation drift.
- The system shall not add a deprecation field to the envelope of a command that is not superseded, and shall not alter the standard output of a superseded command.
- The system shall not recommend a gate action for a project that declares no capability yet, and shall not offer the hand-authoring commands as the way to start work.
- The system shall not silently ignore a flag a command has not declared; it shall refuse the invocation, name the flag, and exit with the usage class, so a gate can never report a verdict for a mode it was not asked to run in.
- The system shall not write a JSON envelope before the command's exit code is known, because a call site that emits ahead of its own return can only guess the verdict.
- The system shall not report a reference that does not resolve with the class reserved for a failed gate, and shall not report it as success.
- The system shall not refuse a view that found nothing; a listing or a search with no result shall say so and exit successfully.
- The system shall not end a run in a way that discards output it has already printed; a command's bytes shall reach stdout before the process exits, whether stdout is a terminal, a file, or a pipe.
- The system shall not reinterpret a malformed flag value as a different request: a count that is not digits above zero, a `metrics --since` window that is not a day count, a real calendar date or "<n> <unit>s ago", and a negative number given to a value-taking flag are refused with the usage class, naming the value, because git reads any text as a date and a truncated number runs as a request nobody made.
- The system shall not point an applied change, or a change with no delta, at `change archive` or `change apply` from `next`: the action is `doctrina close <id>`, which `next --run` can execute.
- The system shall not tell an agent, in the generated command surface, to run `triage` before `work`: `work` classifies the lane itself, and `triage` is reached for when diagnosing an incident.
- The system shall not tell `doctrina next` readers to complete the open tasks of a change whose tasks are the scaffold's placeholders.

### Optional

- Where the output is connected to a TTY and `NO_COLOR` is not set, the
  system may emit ANSI colour codes; otherwise output shall be plain
  text.

- Where the user supplies `--non-interactive`, the system may exit with
  an error rather than prompting for missing required values.

## Exit codes


| Code | Class | Meaning |
|------|-------|---------|
| 0 | OK | Success, including validation with warnings only, and a view that found nothing |
| 1 | GATE | A gate measured the work and refused it |
| 2 | USAGE | Unknown command, missing or malformed argument, or a reference that does not resolve |
| 3 | PRECONDITION | The project is not set up for this yet; the error names the command that clears it |
| 4 | ENVIRONMENT | The environment cannot run this; no retry helps |

## Acceptance criteria

The CLI is v0 spec-compliant when:

1. [verified] Every command listed under "Event-driven" runs and
   produces the documented effect — proven by
   `packages/doctrina-cli/test/integration.test.js`.
2. [verified] `node --test packages/doctrina-cli/test/` exits 0 —
   the suite at `packages/doctrina-cli/test/integration.test.js`.
3. [verified] Every operation the dispatch switches accept appears in
   `--help` and in the CLI reference docs (EN and PT) — the surface
   catalog is `packages/doctrina-cli/src/lib/commands.js` and the
   drift tests live in `packages/doctrina-cli/test/commands.test.js`.
4. [inspected] `npm pack --dry-run` inside `packages/doctrina-cli/` lists
   only `src/`, `templates/` (copied from `.doctrina/templates/` by the
   `prepack` script), `README.md`, and `package.json` in the published
   tarball — governed by `packages/doctrina-cli/package.json`.
5. [inspected] The runtime `dependencies` field of the package is absent
   or `{}` — see `packages/doctrina-cli/package.json`.
6. [verified] Operator-review follow-ups behave as specified: change check/tick, batch ids on close/apply/archive/check, the prefilled work delta and `--quiet`, the close advisories, `clarify --lang`, the regenerated doctrina:surface block, and the EARS requirement verbs — verified by `packages/doctrina-cli/test/integration.test.js`, `packages/doctrina-cli/test/spec-ops.test.js`, `packages/doctrina-cli/test/commands.test.js`.
7. [verified] Every command declares a flag spec, every flag read is declared, and every flag documented in an Options block is declared — verified by `packages/doctrina-cli/test/flag-catalog.test.js`.
8. [verified] A declared flag placed before the positionals behaves identically to one placed after — verified by `packages/doctrina-cli/test/flag-catalog.test.js`.
9. [verified] A representative failure of each class returns its documented code, and the top-level help prints the contract — verified by `packages/doctrina-cli/test/exit-codes.test.js`.
10. [verified] Every literal exit return in a command module maps to a documented class — verified by `packages/doctrina-cli/test/exit-codes.test.js`.
11. [verified] Every history-reading command runs cleanly on a repository with no commits and on a directory that is not a repository, leaking no git plumbing — verified by `packages/doctrina-cli/test/integration.test.js`.
12. [verified] `change abandon` without confirmation deletes nothing and names the non-interactive escape; `init` without a description scaffolds nothing — verified by `packages/doctrina-cli/test/integration.test.js`.
13. [verified] No mutating command alters authored `AGENTS.md` or `product.md` content, and `intent add`, whose contract is to append an anchor, preserves every authored line — verified by `packages/doctrina-cli/test/integration.test.js`.
14. [verified] Every command declares the JSON flag and emits parseable output carrying the schema version, the command, and the exit code — verified by `packages/doctrina-cli/test/json-output.test.js`.
15. [verified] The envelope's success flag and exit code agree with the process exit status, and JSON output carries no ANSI escapes even when colour is forced — verified by `packages/doctrina-cli/test/json-output.test.js`.
16. [verified] `tsc --noEmit` reports zero errors across every file under the CLI source and `scripts/` — run by `doctrina verify` and by CI — verified by `packages/doctrina-cli/test/typecheck.test.js`.
17. [verified] Every source file under `src/` carries `// @ts-check`, so the file stays checked in an editor that does not load the project tsconfig — `packages/doctrina-cli/test/typecheck.test.js`.
18. [inspected] The published tarball contains no TypeScript configuration or type declarations, and the package declares no runtime dependencies — `packages/doctrina-cli/package.json`.
19. [verified] No usage file appears unless DOCTRINA_USAGE_LOG names one, and no argument, path, id or prompt reaches the log — `packages/doctrina-cli/test/usage.test.js`.
20. [verified] An unwritable log target does not throw and does not change the command's exit code — `packages/doctrina-cli/test/usage.test.js`.
21. [verified] A sub-operation is recorded only when the catalog carries it, so a capability argument is not mistaken for one — `packages/doctrina-cli/test/usage.test.js`.
22. [verified] An action carries the operation and its arguments, so a consumer re-issues it without parsing prose — verified by `packages/doctrina-cli/test/actions.test.js`.
23. [verified] The lines printed by `next`, `prime` and `handoff` are unchanged by the move to records — verified by `packages/doctrina-cli/test/actions.test.js`.
24. [verified] `--run` executes a runnable action and refuses one that needs a person, ticking and accepting nothing on the way past — verified by `packages/doctrina-cli/test/actions.test.js`.
25. [verified] No module outside the git door invokes git, and no module outside the lexicon carries a second stop list or fix-shaped pattern — verified by `packages/doctrina-cli/test/one-door.test.js`.
26. [verified] The changed-files door reports a clean tree and an unanswerable question differently, and its merge-base option is what makes a branch's earlier commits count — verified by `packages/doctrina-cli/test/one-door.test.js`.
27. [verified] `work` and `context --for` choose the same capability for the same prompt, in either language, with accents folded — verified by `packages/doctrina-cli/test/one-door.test.js`.
28. [verified] Relevance is a tuple and the score is its projection, so a long document cannot out-rank a focused one on volume — verified by `packages/doctrina-cli/test/one-door.test.js`.
29. [verified] A deprecated command runs, warns on stderr only, and is absent from the surface block; every deprecation names a replacement that exists and is not itself deprecated — verified by `packages/doctrina-cli/test/deprecation.test.js`, `packages/doctrina-cli/test/commands.test.js`.
30. [verified] A superseded command and a superseded two-word operation both carry `deprecated` in the envelope, a command that is not superseded has no such key at all, and the captured stdout is exactly the human output — verified by `packages/doctrina-cli/test/deprecation.test.js`.
31. [verified] On a tree where `doctor` warns, `next` recommends over the same signals; the remedy each new action names clears its own finding; a project with no capability is sent to `intake`; and the snapshot still collects the tree once — verified by `packages/doctrina-cli/test/next-reads-the-gates.test.js`.
32. [verified] On a tree where `coverage --strict` exits 1, `coverage --stricts` exits with the usage class and prints no verdict, naming the flag and suggesting the declared one — verified by `packages/doctrina-cli/test/an-unknown-flag-is-refused.test.js`.
33. [verified] Every flag every command declares is still accepted, an undeclared one is refused on every command, and a flag's VALUE is never mistaken for a flag — verified by `packages/doctrina-cli/test/an-unknown-flag-is-refused.test.js`.
34. [verified] A failing gate reports `ok: false` and the process's own code in its payload, and a passing one still reports success — verified by `packages/doctrina-cli/test/the-envelope-tells-the-truth.test.js`.
35. [verified] The captured path is unchanged and every payload keeps its own data fields and schema version — verified by `packages/doctrina-cli/test/the-envelope-tells-the-truth.test.js`.
36. [verified] A reference that does not resolve costs the usage class in every command that takes one, and a capability an open change is staging a delta for is not one — verified by `packages/doctrina-cli/test/the-exit-contract-holds.test.js`.
37. [verified] No view refuses when it finds nothing, and no class that was already right — success, a gate that measured and failed, a malformed invocation — moved — verified by `packages/doctrina-cli/test/the-exit-contract-holds.test.js`.
38. [verified] `close 0099` exits 2 without sequencing a step; `verify --json` with a check that writes to stderr yields pure JSON on stdout and an envelope carrying those lines without `\r`; `change tick <id> abc` names the argument — verified by `packages/doctrina-cli/test/the-stragglers-of-the-exit-contract.test.js`.
39. [verified] An argument lands in `args` and never in `command`, and a sub-operation stays whole with no `args` key — verified by `packages/doctrina-cli/test/the-envelope-names-the-operation.test.js`.
40. [verified] An unknown flag with the JSON flag emits an envelope carrying `ok: false`, the usage exit code and what it refused — verified by `packages/doctrina-cli/test/the-envelope-names-the-operation.test.js`.
41. [verified] A long `--concat` pack arrives whole through a pipe, byte for byte identical to the same pack written to a file, and the entrypoint sets an exit code rather than calling `process.exit` — verified by `packages/doctrina-cli/test/the-output-survives-the-exit.test.js`.
42. [verified] Every command answers the precondition class with one message outside a project, the declared exceptions answer with their own output instead, and a typed error crossing a multi-id driver keeps its class — verified by `packages/doctrina-cli/test/a-fronteira-da-precondicao.test.js`.
43. [verified] A window git would misread, a count with trailing text or a fraction, and a negative number after a value-taking flag each answer the usage class naming the value, while the documented forms still run — verified by `packages/doctrina-cli/test/um-valor-malformado-e-recusado.test.js`.
44. [verified] `constitution` and `change diff` answer the usage class naming `prime --rules` and `change check --verbose`, print nothing on stdout, and return `{ok: false, exit_code: 2}` under `--json` — verified by `packages/doctrina-cli/test/deprecation.test.js`.
45. [verified] The top-level help opens with where to start, follows the moments in the AGENTS.md order, gives each live command one line, lists deprecated names only in the last group with their replacement, and is shorter than the flat list it replaced — verified by `packages/doctrina-cli/test/a-ajuda-comeca-pelo-comeco.test.js`.
46. [verified] No live command's `--help` names a deprecated command as a step or as a `doctrina <op>` to run, `work --help` ends in `change check` and `close`, `close --help` opens on `structure`, `skill new` points at `doctrina index rebuild`, and the `validate` warnings for a delta without an operation and for placeholder tasks name `change apply`, `change check` and the close instead of `analyze` — verified by `packages/doctrina-cli/test/o-cli-nao-indica-comando-depreciado.test.js`.
47. [verified] Each completion script offers every live command and none of the deprecated names — verified by `packages/doctrina-cli/test/a-completacao-oferece-so-o-vivo.test.js`.
48. [verified] With an open change and a drifted index, `next` lists the index rebuild first — verified by `packages/doctrina-cli/test/actions.test.js`.
49. [verified] `next` names `doctrina close <id>` for an applied change and for a delta-less one, its record carries `command: "close"`, and no line names `change archive` or `change apply` — verified by `packages/doctrina-cli/test/o-close-avisa-a-change-esquecida.test.js`.
50. [verified] The surface's trigger for `work` says it runs before code is edited and classifies the lane itself, and the trigger for `triage` names an incident — verified by `packages/doctrina-cli/test/o-ciclo-vale-sem-citar-o-framework.test.js`.
51. [verified] A repeated `--op` keeps every value in order while a single reading returns the last — verified by `packages/doctrina-cli/test/args.test.js`.
52. [verified] Every command whose Usage line enumerates its subcommands names all it dispatches and describes each — verified by `packages/doctrina-cli/test/o-help-lista-todo-subcomando.test.js`.
53. [verified] Every flag a command declares is described in that command's help — verified by `packages/doctrina-cli/test/o-help-lista-todo-subcomando.test.js`.
54. [verified] `next` at a workspace root never names init, and outside any workspace and project still does — verified by `packages/doctrina-cli/test/a-orientacao-funciona-na-raiz-do-workspace.test.js`.
55. [verified] `next` in a repository names the delivery routed to it, then sends the planner back to the workspace — verified by `packages/doctrina-cli/test/a-segunda-auditoria-fecha-o-fluxo-multi-repo.test.js`.
56. [verified] a failing command answers in the JSON envelope — verified by `packages/doctrina-cli/test/a-terceira-auditoria-fecha-os-caminhos-de-falha.test.js`.
57. [verified] a printed line carrying a hostile tracker title and a path with a space runs as printed and executes nothing — verified by `packages/doctrina-cli/test/a-quarta-auditoria-fecha-as-entradas-hostis.test.js`.
58. [verified] the guard's door reaches no snapshot, git, scan or command module, and answers as before — verified by `packages/doctrina-cli/test/a-quinta-auditoria-mede-a-escala.test.js`.
59. [verified] next at a root prints ten actions and counts the rest — verified by `packages/doctrina-cli/test/a-quinta-auditoria-mede-a-escala.test.js`.
60. [verified] doctrina help, help <command> and help <command> <subcommand> print what --help prints, the top help names it, and help with an unknown command exits 2 naming it — verified by `packages/doctrina-cli/test/doctrina-help.test.js`.
61. [verified] After a close would stop at coverage, next names the criterion and the spec file and the close is not runnable — verified by `packages/doctrina-cli/test/next-ve-o-coverage-do-close.test.js`
62. [verified] prime from apps/desktop reads the project above and says where it ran, and a nested repository without .doctrina/ is not that project — verified by `packages/doctrina-cli/test/o-cli-acha-o-projeto-acima.test.js`
63. [verified] every tool is marked read-only and no tool name writes; an argument starting with "-", an unknown tool and a missing argument are refused; over stdio initialize, tools/list and tools/call answer as the CLI does and a notification gets no reply — verified by `packages/doctrina-cli/test/o-mcp-le-a-arvore-sem-escrever.test.js`
64. a subcommand's help and the apply's next step, verified by `packages/doctrina-cli/test/a-ajuda-do-subcomando.test.js`

## Out of scope for this spec

- Gate and insight command semantics (`analyze`, `clarify`, `validate`,
  `coverage`, `trace`, `review`, `verify`, `close`, `status`, `why`)
  — covered by the `gates` capability spec.

- Remote operations, network calls, telemetry.

- Auto-merging arbitrary MODIFIED prose; only the bounded `ops` block
  (headers and criteria markers) is applied — semantic rewriting stays
  the agent's job (ADR 0005, ADR 0007).

- A full EARS grammar parser inside `validate`; v0 ships
  section-shape checks (When/While/Where/shall placement), not a
  complete grammar.

- An interactive TUI mode; v0 ships readline prompts only.

- Project scaffolding and maintenance (`init`, `adapter`,
  `templates`, `hooks`, `index`, `upgrade`, `watch`, `metrics`,
  `completion`) — covered by the `scaffolding` capability spec.

- The commands that author and advance artifacts inside a project
  (`intake`, `work`, `spec`, `change`, `decision`, `contract`, `skill`,
  `intent`) — covered by the `authoring` capability spec, split out of this
  one when it crossed the 400-line cap a third time; `triage` by `triage`.

- The multi-repository workspace (`workspace`) — covered by the
  `workspace` capability spec.
