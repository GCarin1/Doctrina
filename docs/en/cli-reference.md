# CLI reference

Every command of the `doctrina` CLI, with flags and exit codes. Run
`doctrina <command> --help` for the same information at the terminal.

## Global flags

| Flag | Effect |
|------|--------|
| `--help`, `-h` | Print top-level usage, or per-command help if placed after a command. The top-level help (also printed by `doctrina` alone) opens with where to start — `doctrina init`, then `doctrina next` — and groups one line per command under the moment it is reached for (Bootstrap, Orient, Change, Gate, Maintain), the same grouping as the AGENTS.md block; deprecated names come last, each pointing at its replacement. `doctrina help`, `doctrina help <command>` and `doctrina help <command> <subcommand>` print the same. After a subcommand (`doctrina change tick --help`) it prints that subcommand's own entry and the line that gives the whole command's help (change 0380). |
| `--version`, `-v` | Print the package version. |
| `--debug` | On an unexpected error, also print the stack trace. |

**Flag position does not matter.** Each command declares the flags it
accepts, and the CLI parses in two passes — first to resolve the command
name, then with that command's declared flags. So
`doctrina change new --chore my-id "Title"` and
`doctrina change new my-id "Title" --chore` are identical. A static test
asserts every flag a command reads, and every flag its `--help` documents
in the Options block, is declared — an undeclared flag used to swallow the
next argument as its value and report a misleading error.

**A project command runs at the project root above you.** Run below the
root — in `apps/desktop` — a project command runs at the nearest
`.doctrina/` above, within the same repository, and says so on stderr
(`note: running in <root>`). It never climbs out of the repository or past a
workspace root; `init`, `workspace`, `delivery` and `ui` act where they are
run.

**An undeclared flag is refused, never ignored.** The CLI exits 2 (USAGE),
names the flag, and suggests the declared one when it is a near miss.
Dropping it silently was worse than any parse error: on one tree
`doctrina coverage --strict` exited 1 while `doctrina coverage --stricts`
exited 0 — the gate the operator asked for never ran, and the run was
indistinguishable from success, so a CI job with a typo in `--strict`
stayed green over a tree the gate would reject. `--help` still prints,
even alongside a typo.

## Exit codes

A five-class contract (ADR 0018) — full detail in
[exit-codes.md](exit-codes.md).

| Code | Class | Meaning | What to do |
|------|-------|---------|------------|
| 0 | OK | Success (warnings allowed). | Continue. |
| 1 | GATE | A gate failed — the work is not ready. | Fix the work, retry. |
| 2 | USAGE | Unknown command, missing or malformed argument. | Correct the invocation. |
| 3 | PRECONDITION | The project is not set up for this yet. | Run the command named in the `hint:` line. |
| 4 | ENVIRONMENT | The environment cannot run this. | Stop. |

## Machine-readable output (`--json`)

Every command accepts `--json`. Paired with the [exit-code
contract](exit-codes.md), the two form the machine interface: structured
output plus a meaningful status, so an autonomous loop never parses English.

Every payload carries the same envelope:

| Field | Meaning |
|-------|---------|
| `$schema_version` | The payload contract version. Currently `1.0.0`. |
| `command` | The invocation this payload describes. |
| `ok` | `true` when the command succeeded. Derived from the code the command returns, so the payload and the process can never disagree. |
| `exit_code` | The process exit status — the class documented in [exit-codes.md](exit-codes.md). |
| `deprecated` | **Present only** when the invoked name is superseded: `{ use, since, why }` — the replacement command, the version from which the old name is legacy, and the reason. Branch on the key's presence. |

Two levels of support, stated rather than hidden:

- **Structured** — `validate`, `status`, `next`, `coverage`, `trace` and
  `delivery status` build a payload describing their result, alongside the
  envelope fields. One that stops before building it — not a Doctrina
  project, an unknown id — still answers with the envelope, `ok: false` and
  an `error` field.
- **Envelope** — every other command returns its human output as
  `stdout` / `stderr` string arrays inside the envelope, with ANSI stripped.
  Branch on `ok` and `exit_code`; the lines are there for completeness, not
  for parsing.

A command with nothing better to say is still machine-consumable, which is
what makes "`--json` on every command" a fact rather than an intention. More
commands gain structured payloads over time; the envelope fields never
change shape without a `$schema_version` bump.

## `doctrina init`

Scaffold `AGENTS.md` and the `.doctrina/` skeleton in the current
working directory. In a second clone of a repository a workspace shadows
it refuses (exit `3`) and names `doctrina workspace attach <name> --path
<here>`: that repository's context lives in the workspace. `next` and the
"not a Doctrina project" error say the same; `--force` inits anyway.

```
doctrina init [options]
```

| Flag | Default | Purpose |
|------|---------|---------|
| `--project-name <name>` | basename of cwd | Override the project name written into artifacts. |
| `--project-description <text>` | empty (prompts) | One-sentence description for `product.md`, with no intake. Without it (and without `--intake`) on a terminal, `init` asks one question and stores the answer as the intake. |
| `--surface core\|full` | `core` | Which commands `AGENTS.md` lists. `core` is the loop a session runs — `prime`, `work`, `context`, `close`, `next`, `validate`, `doctor`, `handoff` — with every other command deferred to `doctrina --help`; `full` lists them all, by moment. The choice is stored as `"surface"` in `.doctrina/config.json`; change it there and run `doctrina upgrade --write`. A project whose config has no `surface` key keeps the full list. |
| `--preset <dir>` | none | Lay an organisation's preset over the scaffold: a folder with `preset.json` and optional `templates/`, `decisions/`, `skills/` and `verify.json`. Its `surface` is the default when `--surface` names none. For a project that already exists: `doctrina upgrade --preset <dir>`. A folder that is not a preset exits `2` with nothing scaffolded. |
| `--agent <name>` | none | Install the adapter for one of the 13 supported agents (`claude`, `codex`, `cursor`, `copilot`, `gemini`, `aider`, `windsurf`, `continue`, `amp`, `devin`, `factory`, `jules`, `kiro`) or `all`. AGENTS.md-native agents (`codex`, `amp`, `devin`, `factory`, `jules`) install no file. |
| `--from <path>` | none | Local conventions directory; folds its `AGENTS.md` and `.doctrina/product.md` (when present) into the new project before scaffolding. Filesystem paths only — no URLs. |
| `--intake <file>` | none | Full project description; stored verbatim at `.doctrina/intake.md`, used to derive the one-line description when `--project-description` is absent, and the bootstrap playbook is printed inline — no second command needed. The scaffolded `AGENTS.md` also tells any agent to run that playbook on its own when it sees a pending intake. |
| `--intake-text "<text>"` | none | The same thing inline, with no file to write first. Mutually exclusive with `--intake`; either written without a value is a usage error, never a project scaffolded without the intake you asked for. |
| `--date <YYYY-MM-DD>` | system date | Override the date written into artifacts. |
| `--force` | off | Re-scaffold a project that already exists. It re-writes only files that are still **pristine**: when `AGENTS.md` or `.doctrina/product.md` carries content you wrote, `init` refuses and names them (ADR 0016). |
| `--overwrite-content` | off | The explicit second opt-in that lets `--force` discard authored `AGENTS.md` / `product.md`. Without it, `--force` alone cannot destroy them. |
| `--non-interactive` | off | Fail instead of prompting for missing required values. |

`init` needs a description. On a terminal it asks **one** question —
describe the project: what it is, who it is for, what it must do — and
stores the answer as the intake, so `next` does not ask for it again, then
tells you the one next step: open your agent and have it read AGENTS.md
and run `doctrina next`. Off a terminal it **refuses** (exit `2`) rather
than accepting the empty string EOF returns — that used to scaffold a
project with a blank description and no warning. Pass
`--project-description` or `--intake`. With a description and no intake,
the closing line names `doctrina intake --text` (or `doctrina work
--from-diff` for an existing codebase) — the same step `next` names.

`init` refuses to run if `AGENTS.md` or `.doctrina/` already exist
unless `--force` is supplied.

**To add an agent to an existing project, use `doctrina adapter add
<name>`** — not `init --force`. `adapter add` is additive and never
touches `AGENTS.md` or `product.md`; `init --force` re-scaffolds and now
refuses when either carries authored content.

On an interactive terminal, `init` also offers the adapter install as
a wizard step when `--agent` was not given (answer `none` to skip);
in pipes, CI, or under `--non-interactive` the prompt never fires.

## `doctrina ui`

The console: Doctrina with a face, for the human at the terminal. Running
`doctrina` with no arguments in a terminal opens it too; a pipe, a script
or an agent still gets the help.

```
doctrina                 # in a terminal: the console
doctrina ui
doctrina ui --frame --cols 100 --rows 30
doctrina ui --json
doctrina ui --peers
doctrina ui --send api "add the coupon field to the order" --timeout 900
```

<!-- illustrative -->

```
 ◆ Doctrina  │  encurtador                                    ● claude   v0.22.0
 index ✓   coverage ✓ 100% (3/3)   trace · no anchors   verify ✓ 2 checks
────────────────────────────────────────────────────────────────────────────────
 › refuse an expired link with 410                 │ OPEN WORK
   └ Bash  doctrina work "refuse an expired link"  │ 0002-expired-links
   └ Edit  src/links.py                            │ ✓ plan ─ ● build ─ ○ close
 ◆ Opened 0002-expired-links, wrote the delta and  │ ■■■■■□□□□□  2/4 tasks
   the test; two tasks left.                       │
   ✓ 9 turns · 48.2s                               │ NEXT
                                                   │ 1 finish the open tasks
                                                   │   /work --resume 0002-expired-links
╭─ to claude · same conversation ──────────────────────────────────────────────╮
│ › _                                                                          │
╰──────────────────────────────────────────────────────────────────────────────╯
 enter send · / commands · @ mention · ↑↓ history · pgup/pgdn scroll · ? help
```

The gates run across the top, the conversation is the body, the panel
beside it is the tree — what is open and at which stage, the next step,
what closed recently — and you type on the line at the bottom. Narrower
than 84 columns the panel folds into one strip under the gates. At a
workspace root the panel lists the projects and the open deliveries.

| You type | What happens |
|----------|--------------|
| a request, in your own words | It goes to the AI agent you already use, and everything the agent says and does is shown as it happens: its words, each tool call, the calls it was refused, how long it took. The next request continues the same conversation; `/new` starts another. |
| `/command` | A Doctrina command, as you would type it after `doctrina`: `/next`, `/status`, `/work "<request>"`, `/close <id>`. A list filters as you type — the session loop first — `tab` completes, and `enter` runs a command that means something with no argument. Its output is what the command prints anywhere. |
| `@artifact` | A spec, an open change, a skill or a decision the index names: `@spec:auth`, `@change:0001-login`, `@skill:cut-a-release`, `@adr:0005`. In a command it becomes the id; in a request the agent is told the file it names (and, for a skill, to follow it). |
| `?` or `/help` | What the console understands. `/agent` chooses the agent and `/model` its model, `/panel` hides the panel, `/clear` empties the conversation, `/quit` leaves. |

Keys: `enter` send · `tab` complete · `↑ ↓` earlier inputs (or the list) ·
`pgup pgdn` scroll · `esc` interrupt what is running, or clear the line ·
`ctrl+c` twice to leave.

**The agent** (ADR 0032). The CLI calls no model. A request is handed to
your agent's own command-line tool through its documented non-interactive
mode — the same binary, account, rules and hooks as in your IDE, in a
session of its own (it does not type into a chat pane that is already
open). The console looks on `PATH` for:

| Agent | Command | How it is started |
|-------|---------|-------------------|
| Claude Code | `claude` | `claude -p --output-format stream-json`, the prompt on stdin, `--resume <session>` for the next request. Edits are accepted and `doctrina` may run; any other command is the agent's own settings' to allow. Exercised against the real binary. It is also the CLI the Claude extensions for VS Code and JetBrains run. |
| Cursor | `cursor-agent` (or `agent`, where Cursor is in use) | `-p --output-format stream-json`, `--resume <chat>`. From Cursor's documentation; not exercised against the binary. |
| GitHub Copilot (VS Code) | `copilot` | `copilot -p "<request>" -s --allow-tool='write, shell(doctrina:*)'`. Its programmatic mode documents no session to resume, so each request starts a conversation. From its documentation; not exercised. |
| Codex | `codex` | `codex exec --json --sandbox workspace-write`, `codex exec resume <session>` for the next request. From its documentation; not exercised. |
| Gemini CLI | `gemini` | the prompt on stdin, `--approval-mode auto_edit`, plain text out — each request starts a conversation. From its documentation; not exercised. |
| opencode | `opencode` | `opencode run "<request>"`. From its documentation; not exercised. |

`/agent` lists every one of them, installed or not, with the binary it
looked for; `/agent <name>` switches (a list completes the name), and
`/agent off` sends requests nowhere. The one used first is the one you
chose here before, then the IDE whose terminal this is, then the one the
project has an adapter for. `DOCTRINA_AGENT=<name>` pins one (`none`
disables it) and `DOCTRINA_AGENT_ARGS` adds flags of your own to its
command line. Doctrina never passes a flag that skips an agent's
approvals: a call the agent may not make is refused by the agent and
reported in the conversation. With no agent found, a request has nowhere
to go and the console says why — none selected, all switched off by
`DOCTRINA_AGENT` while one is installed, or none on PATH; every `/command`
still works. The agent runs the console's own `doctrina`: a launcher for
the CLI that opened the console goes first on the agent's PATH
(`$DOCTRINA_HOME/console-bin/`), so `npx doctrina-cli ui` or an older copy
on PATH never leaves the agent without a `doctrina`, or with another
version. The launcher (`verify` writes the same one for its checks) is written only
when it differs and atomically, and a `DOCTRINA_HOME` inside the project
puts it under the system's temporary folder instead (change 0383).

**Approving a call.** An agent started from the console runs in its
non-interactive mode, where it cannot ask: a call its settings do not
allow is refused. The console lists the refused calls numbered, as
permission rules — `refused  1  Bash(npm test)` — and `/allow 1` (or
`/allow all`) approves it: the agent is told what was approved and goes on
in the same conversation. `/allow Bash(npm run lint)` adds a rule of your
own, `/allow` lists them and `/allow clear` forgets them. An approved rule
is an exact command, kept per directory in `$DOCTRINA_HOME/console.json`
and passed as one more allowed rule (Claude Code's `--allowedTools`,
Copilot's `--allow-tool`); nothing is written into the project, and no
flag that skips the approvals is ever passed. Cursor asks one thing
before it runs in a folder: whether you trust it. In print mode it exits
with "Pass --trust, --yolo, or -f"; the console shows
`refused  1  trust this folder (--trust)`, and `/allow 1` trusts the
folder — kept for this directory, passed as Cursor's `--trust` — and asks
the request again. `--yolo` and `-f`, which run every command unasked, are
never passed; Cursor's commands are approved in its own settings
(`/allow trust` and `/allow --trust` say the same). An agent that fails on
an HTTPS certificate it cannot verify — a company proxy signing with its
own root — is answered with the remedy: export that root as a `.pem` and
set `NODE_EXTRA_CA_CERTS` to it before opening the console; never
`NODE_TLS_REJECT_UNAUTHORIZED=0`.

**On Windows.** Agents installed with npm, and Cursor's agent, are `.cmd`
launchers. The console reads the launcher and starts what it names — node
and its script, or an `.exe` — directly, so a request, a model or an
approved rule reaches the agent as typed; only a launcher it cannot read
goes through cmd.exe, every argument escaped. npm's extensionless script
beside `claude.cmd` (meant for Git Bash) is never taken for the agent, esc
ends the agent's whole process tree, and the agent's `doctrina` exists both
as a `.cmd` and as a script for the Git Bash that Claude Code runs its
commands in. The wheel arrives as a burst of arrows there: a burst scrolls,
one arrow is still the input history.

**Scrolling, flags, commands as in the terminal.** The mouse wheel scrolls
the conversation (pgup and pgdn too); shift — ⌥ on macOS — and a drag
select text. After a command, a word starting with `-` lists that
command's flags as its own `--help` names them; tab completes one. A line
typed as in the terminal — `doctrina status --json`, `--version`,
`--help` — runs as the command instead of going to the agent; when the
word after `doctrina` is neither a command nor a flag ("doctrina, help me
with the login"), the line is a request.

**The model.** `/model` shows what the agent in use runs — the name you
chose, or its own default and the model it reported — the names it is
known to accept, and where the agent lists the models your account has
(`agent models`, `codex debug models`). `/model <name>` passes that name
on the agent's command line from the next request (`--model <name>`;
`--model=<name>` for Copilot), `/model default` goes back, and any name
the agent accepts may be typed — the agent itself refuses one it does not
know. A model is kept per agent. opencode names no model flag on the page
Doctrina was built from: pass it in `DOCTRINA_AGENT_ARGS`.

**An agent of your own.** Any other command-line agent — or a wrapper of
yours — is declared once in `$DOCTRINA_HOME/agents.json` (default
`~/.doctrina/agents.json`) as the command line you would type:

```json
{ "agents": [ {
    "id": "mine", "label": "My agent", "command": "mycli",
    "args": ["run", "--quiet", "{prompt}"],
    "model": ["--model", "{model}"],
    "resume": ["--session", "{session}"],
    "models": ["small", "large"]
} ] }
```

`{prompt}` is where the request goes; with no `{prompt}` it goes in on
stdin. Its output is shown as plain text, or read as events when
`"output": "stream-json"`. `/agent` lists it beside the others and names
whatever is wrong with the file.

The agent and the model you chose are kept in
`$DOCTRINA_HOME/console.json`, per directory the console was opened in —
your choice, never a file of the project.

**Several consoles** (ADR 0033). Consoles opened for the same work — the
root of a workspace and its registered repositories, or the same directory
— share a room. Each sees the others: the header counts them (`↔ 2`), the
panel lists them under CONSOLES, and `/peers` says what each is doing.

| You type | What happens |
|----------|--------------|
| `/send <name> <request>` | The request goes to that console. It shows who sent it, gives it to its own agent in its own repository, and that agent's last message comes back here as the report. `/send all …` asks every console that is listening. A list completes the name. |
| `/peers` | The consoles open in the room: name, role (the workspace root is the planner), agent and model, busy or idle, listening or not. |
| `/listen off` · `/listen on` | Stop, or start again, taking requests from other consoles. A console listens by default; one that does not refuses the request and the sender is told why. |

A request that arrives while something runs waits its turn. While this
console works, its own commands (`/peers`, `/send`, `/listen`, `/panel`,
`/clear`) still answer.

The agent of a console is told which consoles are open, and can hand one a
task itself:

```
doctrina ui --send <name> "<the task, self-contained>"
```

waits for that console's report and prints it — exit 0 when its agent
finished, 1 when it failed, was refused or did not report within
`--timeout` (600 seconds by default), 3 when no such console is open. So a
planner's agent at the workspace root gives each repository its card, and
you watch each one work in its own terminal. A request that was handed
over is done where it lands: the agent serving it is not told of the other
consoles, and `--send` refuses to run under it.

The room is a folder under `$DOCTRINA_HOME` (`rooms/`), created for your
user alone: a file per console saying it is alive, and an inbox per
console. No port is opened and nothing leaves the machine. A console that
closes leaves the room; one that dies stops being listed within ten
seconds.

The console keeps nothing about the project. The panel and the gates are read from the tree
when it opens and after every command and every answer, by a process of
its own, and each `/command` runs as the same CLI you would run by hand.

| Flag | Purpose |
|------|---------|
| `--frame` | Print one frame and exit instead of opening the console — what a pipe gets anyway. |
| `--cols <n>`, `--rows <n>` | The frame's size, with `--frame` (default: the terminal's, or 100×30). |
| `--json` | The panel's state as JSON: `kind` (`project`, `workspace`, `none`), `gates`, `open`, `next`, `recent`, the `mentions` that `@` completes, every agent known with the `file` it was found at (`null` when not installed) and the `model` chosen for it, and the `peers` open in the room. |
| `--peers` | List the consoles open in this room — name, role, agent, busy or idle, directory — and exit. |
| `--send <name>` | Hand the console `<name>` the request given as the argument and wait for its report. |
| `--timeout <s>` | How long `--send` waits (default 600). |

## `doctrina onboard`

Walk the whole cycle once, on this repository. `next` names one action and
assumes the reader knows why; `onboard` is for the first session in a
project, or for showing it to someone new: it prints the six steps, marks
the ones the tree already shows done, and for the first that is not, says
what to tell the human, where to stop and **ASK**, and the commands to run.

```
doctrina onboard
doctrina onboard --json
```

<!-- illustrative -->
```
  ✓ 1. Install                        .doctrina/ and AGENTS.md are here
  ✓ 2. Describe the project           1 capability spec (codes)
  → 3. Pick a first task and open it
    4. Write the delta and the tasks
    5. Implement and prove
    6. Close

Step 3 — Pick a first task and open it
  Tell the human: A request that changes behaviour becomes a change before code is edited; …

  Candidates read from this repository:
    - codes #1                 no proof cited: Two URLs get two codes.
    - app.py:2                 TODO handle expired links before returning the code
  ASK the human to choose one of the candidates, or to name a small task of their own …
  Then run:
    doctrina work "<the task>"
```

Run it again after each step: it stores nothing and reads the tree every
time, so a step is ticked when the tree shows it — a spec exists, a change
is open, its tasks are written, they are ticked, a change is archived. The
candidates for a first task are an acceptance criterion that cites no
proof (or one whose proof is missing), then a `TODO`/`FIXME` left in a
tracked code file; they are suggestions, and the human chooses. In a
project that already closed a change every step is ticked and it prints
the tour for a newcomer instead: the commands to read the project with,
and the last closed change as a worked example.

It works before `doctrina init` — the first step is the install — and
writes nothing. The `claude` and `cursor` adapters install it as
`/doctrina-onboard`.

| Flag | Purpose |
|------|---------|
| `--json` | The steps with their state, the current step (`null` when all are done) and the first-task candidates. |

## `doctrina intake [<file>]`

Store the full project description verbatim at `.doctrina/intake.md`
and print the **bootstrap playbook** — the ordered instruction
sequence the host AI agent executes to turn that intent into
`product.md` content and capability specs. The CLI itself performs no
natural-language interpretation; the intelligence lives in the
executing agent (see ADR 0005). The playbook holds the agent to the
intake: every requirement comes from a sentence of it, values exactly as
written, a contradiction or a missing value as a question, and before
the gates a re-read that checks nothing was dropped or added.

```
doctrina intake description.md
doctrina intake --text "A shop with login, catalog, and checkout"
doctrina intake                       # reprint the playbook for a pending intake (absorb or bootstrap)
doctrina intake --converted           # close the bootstrap
doctrina intake --from-code           # an existing codebase: its inventory is the intake
```

| Flag | Purpose |
|------|---------|
| `--text "<description>"` | Inline description instead of a file. |
| `--from-code` | For a repository that already has code: store its **code inventory** as the intake, read from the whole repository: every **unit** (a directory with its own manifest — each service of a polyglot repository, each package of a monorepo) with its build, name, package manager, frameworks and tests; the workspace tooling; languages by file extension; candidate areas inside each unit (a JVM tree's feature packages included); entry points; interfaces (OpenAPI, protobuf, GraphQL, AsyncAPI, route folders); migrations and schemas; CI and runtime manifests; the variable **names** of env example files (never their values; a real `.env` is named as present and never read); the documentation, decisions and agent instructions that already exist; and **what it could not see**. Each fact names the file it came from. The build and test commands are split into those `verify --init` seeds and those it does not — long-running, interactive, npm's placeholder, or test files with no declared runner. It prints the **absorb playbook**: what the code does today and nothing else, no requirement without the code that does it, values as the code writes them, a fact check by a reader that did not write the spec, and every question the code cannot answer sent to the human. Refuses a converted intake (exit `3`) and a pending one without `--force`. |
| `--converted` | Mark the stored intake converted, ending the bootstrap. Nothing else writes that header, and `validate` refuses any value but `pending` or `converted` — every other word used to read as pending in silence. Refuses with exit `1` while `validate` reports an error, listing them — converting claims the bootstrap is done; `--force` converts anyway. Exits `3` when there is no intake to mark. |
| `--force` | With `--converted`, convert although `validate` fails. Otherwise, overwrite an existing `.doctrina/intake.md` that is still `pending`. A **converted** intake is never reopened — `--force` refuses with exit `3` and points at `doctrina intent add` (new intent) and `doctrina work` (a change of behaviour). |

The positional takes either. A value that cannot be a path — a sentence,
with spaces and no separator or document extension — is read as the
description itself, and the CLI says so once on stderr; `--text` is the
explicit form. Anything that could be a path is treated as one, so a real
file is never mistaken for prose, and a path that does not exist is still an
error. `doctrina init --intake` follows the same rule, with `--intake-text`
as its explicit form.

The playbook steps: read the intake, fill every `product.md` section,
derive the capability list and run `spec new` + author EARS per
capability, record any forced ADRs, run `clarify --all` and `validate`,
then close the bootstrap with `doctrina intake --converted`. `next`
branches on that header, so it is written by the CLI rather than by
hand. It refuses (exit `1`) while `validate` reports an error or while
`product.md` is still the template — Vision, Problem and Target users all
unwritten, under their English or Portuguese headings (`## Visão`,
`## Problema`, `## Usuários-alvo`), which the refusal names; `--force`
converts anyway. After conversion the specs are the only source of truth — the
intake is never edited to change requirements. Exits `3` when no source
is given and no intake exists.

## `doctrina triage ["<prompt>"]`

Classify a request **before** anything is scaffolded, and diagnose the
running system.

`work` used to be the answer to every request, so a broken workflow, an
empty env value and a suite that ran nothing all became changes with a
proposal, tasks and a spec delta — half an hour of ceremony for a bug the
YAML already explained, and a close that attested to a diagnosis. Three
lanes, because three kinds of request fail differently:

| Lane | What it means | Where it goes |
|------|---------------|---------------|
| `PRODUCT` | behaviour changes; the spec delta is the point | `doctrina work` |
| `RUNTIME` | wired wrong, empty, or ran nothing; no delta to write | diagnose first |
| `CHORE` | implementation-only, already specified | `doctrina work --chore` |

```
doctrina triage "the CI job is green but 0 scenarios ran"
doctrina triage            # no prompt: just run the runtime checks
doctrina triage --env      # also check the local .env
```

The classifier is deterministic term matching and prints the signals it
matched — a hint, like the capability guess in `work` (ADR 0005). It
never refuses. `work` consults it and **holds** a confidently
runtime-shaped prompt with exit 3 (a precondition, not a bad prompt);
`--force` opens the change anyway.

### Tracks: how much ceremony a request earns

The lane says what kind of request it is; the **track** says how much
ceremony it earns. The measure is not the size of the diff — it is whether
a sentence in a spec becomes false, or one is missing. A one-line change
of a timeout the spec states is a change; a two-hundred-line reformat is
not.

| Track | What changes | The path |
|-------|--------------|----------|
| `direct` | nothing a spec says — a typo, a comment, formatting, a fix that makes the code do what the spec already says | edit · `doctrina verify` · commit |
| `chore` | the build, the tooling or the docs, worth a record — no spec changes | `doctrina work --chore "<request>"` |
| `change` | behaviour — a sentence in a spec becomes false, or one is missing | `doctrina work "<request>"` |

`triage` prints `DIRECT` in place of the lane for a prompt whose words can
only mean a direct edit — a typo, a misspelling, whitespace, a stale
comment, dead code, an unused import, in English or Portuguese — and
`--json` carries `track` (`direct`, `chore`, `change`, or `diagnosis` for
a runtime problem). A prompt that also carries a product or a runtime
signal is never direct. A fix that restores what the spec already says is
direct too, and no word list can know that: it is the agent's call, by the
rule `AGENTS.md`, the Cursor rule and the prompt hook all state.

With or without a prompt, `triage` also runs the runtime checks over
every contract — the same checks and the same verdict as `contract
check`: declared wiring against the workflow, empty-vs-unset consumer
defaults, declared enums, and selectors that would match nothing.

| Flag | Purpose |
|------|---------|
| `--env` | Also check the local `.env` against the declared enums. Reports **names and membership only** — a rejected value is never printed, so the output is safe to paste. |
| `--json` | Emit `{ lane, confident, contracts, declared, findings, errors }`. |

Exits 0 when no runtime errors (warnings allowed), 1 when any error stands.

The classifier reads Portuguese as well as English: the prompt is folded
(accents stripped, lower-cased) and every signal list carries both
vocabularies, so "o build está quebrado no CI, a variável nunca chega ao
processo" is held as RUNTIME exactly like its English twin. `clarify`
does the same when the language is detected per file: a bilingual
document is scanned with both lexicons.

## `doctrina work "<prompt>"`

Turn a brief prompt into a fully scaffolded change plus the **work
playbook** the host agent executes. The CLI derives a sequential change
id (`NNNN-<slug>`), opens the change folder via the same path as
`change new`, records the prompt verbatim under the proposal's
`## Why`, ranks existing specs by deterministic term overlap as a
capability hint, and prints the ordered steps: context, spec delta,
tasks, implement, then `doctrina change check <id>` to preview the close
and `doctrina close <id>` to finish. No natural-language interpretation happens in the
CLI (see ADR 0005).

```
doctrina work "add login with email and password"
doctrina work "tighten password rules" --capability auth
doctrina work "rework billing" --id 0042-billing-overhaul
```

`--quiet` says when the plan is still the scaffold's and names the `change
fill` that writes it (change 0406). A `tasks.md` with no task fails `change
check` — it is not read as finished.

A credential in the request or in `--title` never reaches the change
(change 0401): the proposal, the index and the playbook record it as
`<redacted: <id>>`, the id leaves it out, and a `secret:` line says to keep
the value out of every file and rotate it.

The slug is truncated at a word boundary (never mid-token), and the
playbook closes with `doctrina close <id>` (the attested one-pass close)
after an explicit ADR checkpoint — "does this change decide something
structural? record it before closing."

The steps open with a five-line **In short** summary — read the context,
write the delta with `change delta`, replace the placeholder tasks and the
proposal's What, implement, `close` — for an agent that needs the shape
before the detail. Step 3 offers `doctrina change delta` (it writes the op
lines and dry-runs them) before the hand-written delta format, and step 4
says no task applies the delta: the close applies it, and an earlier
`change apply` is fine too.

Step 1's `doctrina context <cap> --for …` carries the request quoted for
the shell — single quotes when it holds `$`, a backtick or a quote — so
`R$ 2,00` stays `R$ 2,00` and nothing in it runs when pasted (change 0389;
change 0235 had stripped those characters).

The change also gets a **scaffolded delta** at `specs/<cap>/delta.md`
with the `**Operation:**` header prefilled (`MODIFIED` when the spec
exists, `ADDED` when it does not) — the delta was historically the only
100% hand-authored file in the flow, and a missing header used to
surface days later at the closing `analyze`. It is written whenever the
CLI can name the capability: from `--capability`, or from the ranking
when the winner leads the runner-up by a real margin (one whole matched
term, which the length tie-breaker alone can never produce). A ranked
delta is always `MODIFIED` — the ranker only sees specs that exist — and
carries a comment saying it is a guess, naming the score it won on and
the one command that corrects it. Below the margin nothing is written:
a coin toss placed in a folder is worse than no file at all. The
prompt ranking scaffolds; `--from-diff` and `--chore` do not.

And only when the request **names** the capability, or shares at least
half of its words with the spec (change 0377): in the dogfood comparison
ten of twelve requests for a new capability — a payment function, a price
parser — landed in the cart spec they shared a few words with. When no
ranked capability is named, no delta is written and the ranking says so,
naming `doctrina spec new <name>` for a new capability.

| Flag | Purpose |
|------|---------|
| `--title "<short>"` | Short display title: drives the id's slug and the proposal H1; the full prompt still lands under `## Why`. Without it the id is the prompt's first content words and the H1 keeps the prompt whole — short to type, whole to read. A path in the prompt counts as its file's name, its directory and extension words left out (change 0391). |
| `--capability <cap>` | Pin the capability instead of ranking matches. The delta is prefilled either way; pinning also drops the guess comment. |
| `--quiet` | Register the change and print one line — no playbook. For backlog entry ("record 19 works now, start none"); reprint later with `--resume <id>`. |
| `--id <id>` | Override the derived change id. |
| `--chore`, `--no-spec` | Open a spec-less chore change (infra/docs/build) whose playbook skips the spec-delta steps. |
| `--consolidate <cap>` | Open a change that consolidates `<cap>`'s spec, with its own playbook (below). No prompt needed. |
| `--delivery <id>` | This change is the repository's part of a workspace delivery (`doctrina delivery`): the proposal gets `- **Delivery:** <id>`. Refused before anything is scaffolded when the delivery does not exist (exit `2`) or was not routed to this repository (exit `3`, naming `delivery route`). The playbook it prints is the short one — the steps in one line each and `work --resume <id>` for the whole — since the delivery playbook already gave the orchestration. |
| `--design` | Also scaffold `design.md`, for a change with non-trivial choices (opt-in, as with `change new --design`). |
| `--force` | Overwrite an existing change folder, and proceed past the lane hold below. |

**`--consolidate <cap>`: a spec can shrink.** Every change appends, so a
spec only grew — nothing took a requirement out. `work --consolidate
auth` opens an ordinary change pinned to `auth` (MODIFIED delta
scaffolded) and prints the spec's measured shape — lines, requirements per
EARS subsection, criteria — and a playbook: read the spec and its history,
find what it says twice or what a later rule superseded, and write the
delta with `change delta` and the removal ops (`remove-requirement`,
`remove-criterion`, `replace-requirement` to merge two into one). Deciding
what is redundant is the agent's call (ADR 0005); the CLI measures and
applies. No behaviour changes, and the close's coverage gate still holds
every kept criterion to its proof. `validate`'s 400-line warning names
this command.

**A request that repeats existing work is held.** Before anything is
scaffolded, `work` compares the prompt with the open changes and with the
changes archived in the last 14 days (deterministic term overlap, measured
from both sides; a capability's name counts as one term however it is
written, so naming the capability alone repeats nothing). One it mostly repeats holds the request with exit 3,
naming it: an open change is resumed (`work --resume <id>`), an archived one
is reported as done where it is archived. A field review found a request to
"create the doctrina work" for two changes already closed. `--force` opens
the change anyway.

Before anything is scaffolded, `work` consults the lane classifier (see
[`doctrina triage`](#doctrina-triage-prompt)). A prompt that confidently
reads as a **runtime** problem — a workflow, an env value, a run that
executed nothing — is **held** with exit 3 (a precondition: the work may
be fine, it simply has not been diagnosed) and pointed at `triage`, so no
ceremony is spent on a bug the YAML already explains. The classifier is
deterministic term matching and can be wrong: `--force` opens the change
anyway, and `--chore` is the lane for wiring the spec already covers.

A prompt that reads as a **direct** edit — one that changes nothing a spec
says (see [Tracks](#tracks-how-much-ceremony-a-request-earns)) — opens
nothing: `work` prints the three tracks and exits 0, because there is no
change to make a record of. `--force` opens the change anyway, `--chore`
records it, and naming `--capability`, `--delivery` or `--id` skips the
reading: the author already chose.

## `doctrina spec new <capability>`

Create a new capability spec from the spec template.

```
doctrina spec new billing
doctrina spec new checkout-flow --bug
doctrina spec new payments --purpose "Takes payments and refunds them." \
  --requirement "event: When a refund is asked, the system shall void the payment." \
  --criterion "[unverified] a refund voids the payment" --realizes "SC2"
```

Writes `.doctrina/specs/<capability>/spec.md` and adds an entry to
`.doctrina/index.json`. `--purpose`, `--requirement "<section>: <text>"`
and `--criterion` (both repeatable), `--realizes`, `--source`, `--status`
and `--implementation` write the content through the same ops a delta
uses, before the file exists: a requirement whose section is not one of the
five forms refuses with nothing written, and one the EARS check flags is
named in the spec's language as the spec is created. A requirement section
the flags leave empty keeps no bullet. `spec set --source` writes the
Source header of an existing spec, and `spec set --risk high|normal` its
Risk header — with `high`, every change touching the capability waits for
a person's `change approve` (see below). Capability names — and contract and skill names,
which share the grammar — are lowercase letters, digits and hyphens,
start with a letter, carry no trailing or doubled hyphen, run at most 64
characters, and are never a Windows reserved device name (`con`, `prn`,
`aux`, `nul`, `com1`–`com9`, `lpt1`–`lpt9` — a directory git can neither
see nor remove there). The error names the rule that failed.

A capability spec carries two independent axes: the document `Status:`
(`draft` → `active` → `deprecated`) and the `Implementation:` state
(`planned` → `partial` → `implemented` → `verified`). A fresh scaffold
is an honest `draft`/`planned`; promote `Status` to active once it
reflects intent, and advance `Implementation` as code lands. `validate`
warns when an `active` spec is still `planned` with no note — an
inventory claim with nothing built behind it.

An acceptance criterion still in the scaffold's placeholder form — the
`<observable signal>` citing `path/to/test` that `spec new` writes — is
reported by `validate`, because its proof resolves nowhere and would
otherwise surface as a coverage failure in the close of whatever change
touches the capability next.

The scaffold also carries a `**Realizes:**` header (ADR 0011): name the
`product.md` success-criteria anchors (`[SC1]`) this capability delivers,
or record `n/a — <why>` for an internal capability. Provenance is opt-out
— `validate` warns when an `active` spec on the implementation axis
declares no `Realizes:` header, and `doctrina trace` reports the
intent→capability link. A header still carrying the scaffold's own
placeholder counts as no header: the escape hatch is deliberate, and it
has to be armed deliberately.

| Flag | Purpose |
|------|---------|
| `--bug` | Scaffold the bug-shape template (current / expected / unchanged behaviour) instead of the EARS capability spec. |
| `--force` | Overwrite an existing spec file. |

## `doctrina spec list`

One line per capability spec: id, version, document status,
implementation state, line count, and last-updated date, read from the
spec headers.

```
doctrina spec list
```

Read-only. Pairs with `skill list` and `decision list`.

## `doctrina spec set <capability>`

Edit a spec's headers — and optionally one acceptance-criterion mark —
and resync the index in the same step, so the spec and `index.json`
can never drift apart (ADR 0007/0009). All requested ops apply
atomically: any error leaves the spec untouched.

```
doctrina spec set billing --implementation partial
doctrina spec set billing --bump minor --criterion "2:verified"
doctrina spec set billing --criterion "1:verified:test/a.test.js" --criterion "2:verified:test/b.test.js" --implementation auto
```

| Flag | Purpose |
|------|---------|
| `--implementation "<state>"` | Set the `Implementation:` header (`planned` → `partial` → `implemented` → `verified`). |
| `--implementation auto` | Set it to the state the **coverage arithmetic** supports: `verified` when every criterion cites resolving proof, `partial` when some do, `planned` when none does. Refuses a spec with no acceptance criteria rather than guessing, leaving it untouched. The same derivation `validate` warns from and `close` proposes as a `set-header` op — see [Gating](gating.md#the-header-you-do-not-maintain-implementation). |
| `--status "<state>"` | Set the document `Status:` header (`draft` / `active` / `deprecated`). |
| `--realizes "<anchors>"` | Set the `Realizes:` header — the product.md anchors the spec delivers (`SC1, SC2`), or `n/a — <why>` when there is none to trace to. |
| `--bump major\|minor\|patch` | Bump the spec `Version:`. |
| `--version X.Y.Z` | Set the spec `Version:` explicitly. |
| `--criterion "<n>:<mark>[:<path,...>]"` | Set criterion *n*'s `[mark]`, e.g. `"2:verified"`. `[verified]` needs a cited proof: on a criterion that cites none it is refused (exit `2`) — name the test after a second colon, `"2:verified:test/x.test.js"`, and it appends `— verified by \`test/x.test.js\`` (a path the criterion already names without backticks is quoted where it stands — a bare "verified by test/x.test.js" is no citation coverage reads). Repeat it for several criteria; they apply before `--implementation auto`, which derives from the criteria as the call leaves them. A criterion moved without `--implementation` names an `Implementation:` header coverage no longer supports. |

Stamps `Last updated:` and regenerates `.doctrina/index.json` from the
tree, echoing the **spec's** resulting version (not the CLI's — the two
looked identical in output and the ambiguity was a field-review
papercut). With no edit flag it exits 2.

The two headers and the criterion mark have a **domain**, enforced at
every door: `Status` is `draft | active | deprecated`, `Implementation`
is the four-rung ladder above, and a criterion mark is `[verified]`,
`[unverified]`, `[orchestration]`, `[property]`, `[inspected]` or `[manual]`. `spec set`, a delta's `ops` block
and `validate` read the same list, so `--status bogus` is refused with
the spec untouched, and a value typed by hand outside the list is a
`validate` error rather than a state `prime` reports. `[verified]` (and
`[property]`) claims a test: `coverage` counts it proven only by a test
file, a file a verify check runs, or a verify check it names
(`verify:<check>`); one proven by any other file is reported as *verified
by no test*, and `coverage --strict` fails. A test file is known by its
path: a `test`, `tests`, `__tests__`, `spec` or `e2e` folder, a name such as
`x.test.js`, `x_test.go` or `test_x.py`, or a .NET name ending in `Test` or
`Tests` (`BodyTests.cs`, also `.fs` and `.vb`). When reading the file IS the
proof — a package manifest, a template, a page of docs — mark the
criterion `[inspected]`: it is covered, and counted apart. A note after the
word stays legal (`planned — deferred, see ADR 0007`): only the word is
checked. A placeholder where the proof goes — "verified by `a definir`",
`TBD`, `TODO`, `pendente`, `—` — proves nothing: `coverage` and `validate`
name it and say to mark the criterion `[unverified]` with no "verified by"
until a test or check proves it. When a person's QA run is the proof, mark
the criterion `[manual]` and cite a manual check of `verify.json`
(`verify:qa`, declared `{"name": "qa", "type": "manual", "rubric": "…"}`):
it counts as covered once `doctrina verify --signoff "qa=<note>"` records
the run, and until then `coverage` names it as awaiting sign-off.

## `doctrina change new <id> "<title>"`

Open a change proposal.

```
doctrina change new 0042-add-saml "Add SAML login"
```

The id names a directory, so it obeys a grammar: lowercase letters,
digits and hyphens, opening on a letter or a digit — the shape
`doctrina work` derives. Anything else is a usage error (exit 2) and
nothing is written. Without that rule `change new ../../../elsewhere/evil`
scaffolded a change **outside the project**, and an id like
`0003-with space` was accepted here and then carried by `validate`,
`index rebuild` and `next` as legitimate — producing a remediation line
that could not be run.


Writes `.doctrina/changes/<id>/` populated with `proposal.md` and
`tasks.md`. `design.md` scaffolds only under `--design` — in practice it
stayed blank on every change that did not ask for one — and the
`specs/<capability>/` directory appears when there is a delta to put in
it, never before: an empty one asserts that deltas live there when nothing
had written any. Adds an entry to
`.doctrina/index.json` under `changes`, **derived from the proposal on
disk** by the same constructor `index rebuild` uses — a field the deriver
knows about and a hand-assembled entry does not is index drift the moment
the change is opened, which is exactly what the `lane` field did. For the
same reason `work` registers the change only after it has finished writing
the proposal (lane and affected specs stamped), so the tree it leaves
passes `doctrina validate` without a rebuild.

The `<id>` is the directory name. Convention: `NNNN-slug`.

| Flag | Purpose |
|------|---------|
| `--chore`, `--no-spec` | Open a spec-less chore change (infra/docs/build) that still gets a proposal + ledger. |
| `--design` | Also scaffold `design.md` (opt-in). |
| `--force` | Overwrite an existing change folder. |

## `doctrina change apply <id...>`

Apply every spec delta found under `.doctrina/changes/<id>/specs/`.
Multiple ids run in sequence, each independently (batch close of a
backlog); the exit code is the worst per-id result. An id is the change's
folder name: a path, `.`, `..` or `archive` is refused with exit 2 before
anything is read — the same for `archive`, `check`, `tick`, `abandon`,
`close` and `work --resume`.

**Gated on `structure`** (ADR 0017): `apply` refuses when the structural
check (the first section of `change check`) would fail, and writes nothing. Preconditions attach to the transition, not to
the command driving it, so `apply` enforces exactly what the `close` path
enforces — an agent cannot reach through one path a state another path
forbids. `--force` waives the *check* and records the gap in the ledger;
it does not waive the operation, so a forced apply past a malformed delta
still fails when it tries to read it. It is also gated on the **approval** of
a `Risk: high` plan, which `--force` does not waive (ADR 0046, under
`doctrina close`).

```
doctrina change apply 0042-add-saml
doctrina change apply 0042-add-saml 0043-rate-limit 0044-audit-log
```

Semantics:

- **ADDED:** writes the full delta body to the target spec. A target that
  is still the **untouched `spec new` scaffold is replaced** — that is the
  canonical new-capability flow (`spec new` → write the ADDED delta →
  apply). Only a target with real content refuses (use MODIFIED, or
  REMOVE it first).
- **REMOVED:** deletes the target spec.
- **MODIFIED with an ` ```ops ` block:** applied mechanically — all ops
  or none (ADR 0007). The verbs cover headers (`set-header` /
  `bump-version`), acceptance criteria (`set-criterion` /
  `replace-criterion` / `append-criterion`), and the EARS requirement
  bullets (`append-requirement <section>: <text>` /
  `replace-requirement <section> <n>: <text>`, sections
  `ubiquitous|event|state|unwanted|optional`), so a typical delta
  applies end to end without a manual merge. Two verbs take something
  out — `remove-requirement <section> <n>` and `remove-criterion <n>`
  (the criteria after it renumber), each accepting an optional
  `: <why>` — so a spec can shrink as well as grow (see `work
  --consolidate`). A replace or a removal takes the whole item,
  continuation lines included. `append-*` ops resolve
  numbering/position at apply time, so concurrent open changes
  appending to the same spec never collide. The syntax lives in the
  delta template and the work playbook.
- **MODIFIED without one:** prints `manual[MODIFIED]` with a pointer;
  you merge it by hand. Prose sections have ops too
  (`append-section` / `replace-section <Heading>: <text>`), so a block
  can cover Purpose and Out of scope.

When every delta processed successfully (no errors and no manual merges)
and at least one delta was written, the proposal's `Status:` header flips
from `proposed` to `applied` and an `Applied:` line is added. A change
whose merges stayed manual gets the stamp at `change archive` time
instead, so the file never contradicts the ledger.

**Applying again.** The ops are additive, so an applied change is not
applied twice: `apply` answers "already applied — nothing to do". What it
applied is on record — the last line of `proposal.md`, a comment naming
each delta and each of its ops — because a change is not finished when it
is stamped: a `close` that applied and then stopped at a later gate is
often repaired with one more op (`doctrina change delta`) or one more
delta. Those are applied on the next run, and only those; `close` says
which. An op that was already applied and then edited or removed stops the
apply (exit `1`): the spec holds what it wrote, so the correction goes in
as a new op. A change applied by an older CLI carries no record and is left
alone, as before; `--force` applies everything again.

## `doctrina change archive <id...>`

Move an applied change to
`.doctrina/changes/archive/YYYY-MM-DD-<id>/` and update the index.
Multiple ids run in sequence; the exit code is the worst per-id result.

```
doctrina change archive 0042-add-saml
doctrina change archive 0042-add-saml 0043-rate-limit
```

Archiving is the act of declaring a change finished, so it is **gated on
`verification`** (ADR 0017): the CLI **refuses** (exit 1) while any
checkbox in `tasks.md` or in the proposal's
`## Verification` section is still unchecked (a legacy `## Closing steps`
list — apply, archive, update the index — is not counted: those are what
the close does). It deliberately does not
re-run the `structure` gate — that gate asks "is this safe to apply?",
and after a successful apply its ADDED-target check would report the
proof of success as a conflict. Finish and check the
items, or pass `--force` to archive anyway — which prints the unmet
items and records the gap. This is the difference between "boxes
marked" and "verification passed".

| Flag | Purpose |
|------|---------|
| `--force` | Archive even though verification is incomplete (records the gap). It does not waive a person's decision — see *What `--force` does not waive*, under `doctrina close`. |
| `--reason "<why>"` | With `--force`, in an interactive terminal: go past a person's decision and record the exception. |

Archiving also appends a one-line summary (date, id, title,
affected specs) to `.doctrina/changes/archive/LEDGER.md` — the
cheap way to scan history without opening archive folders, which
stay out of the default read path. The CLI only appends; edit the
ledger freely.

## `doctrina change check <id...>`

Pre-close dry-run — everything `close` would refuse, listed **before**
any of it runs, with the remediation next to each finding. Read-only;
the per-change `doctor`.

```
doctrina change check 0042-add-saml
```

Three passes plus an advisory:

1. **structure** — the same checks `analyze` runs (proposal, tasks,
   delta headers, targets), including the hollow-change failure: tasks.md
   still carrying the scaffold's empty `- [ ]` placeholders means the
   change was opened but never planned.
2. **ops dry-run** — every MODIFIED delta's ` ```ops ` block executed in
   memory against its target spec: an op that would fail at apply time
   (missing header, no such criterion or requirement, unknown verb) is
   reported here, not at close time. A delta with no ops block is
   flagged as a manual merge so the close is planned around it. The spec
   the ops produce is also scanned with the clarify lexicons: a weasel or
   vague word the delta writes is a warning now, not a red `clarify`
   after the merge.
3. **archive gate** — the unchecked boxes `archive` will refuse, with
   the bulk fix (`change tick <id> --all`) named — and, on a change not
   yet applied, what `close` asks before its apply, through the same
   function: the coverage of the specs as the deltas leave them (a
   criterion whose proof is not a path in backticks), the docs gate and
   the changelog gate, and whether the proposal's `Affects specs:` agrees
   with the deltas (a capability named with no delta, or a delta for one
   not named). Each refusal is a `✗ [close]` line, so `ready to close`
   never meets a close that refuses. Each open question the proposal still
   lists is a `?` line — never a refusal: the person who asked decides it,
   and the close repeats it in its sentence for the human.

Advisory (never gates): the accepted ADRs whose text cites the change's
touched capabilities — if the change alters what an ADR decided, amend
it (`decision supersede` / `decision new`) instead of drifting past it.

With `--verbose` it also prints each delta as it would land: a MODIFIED
delta with an ops block as the spec before against the spec after apply,
unchanged lines as context; ADDED with its line count; REMOVED with its
target; a MODIFIED delta without ops as a line diff against the spec.

Exits 0 with `ready to close` when all three areas are clear. Accepts
multiple ids.


The structure section ends with `ok the deltas apply cleanly — that is the
structure only; whether the close passes is said below`: its verdict is the
structure's, and the areas listed after it are the ones the close still asks
(changes 0390, 0402).

A close that stops at its unchecked boxes names, under them, every refusal
the check names after them — coverage, Affects specs, docs, changelog — so
ticking the boxes is not followed by a second refusal (change 0402). A
criterion the change writes waits for its proof only while its spec says
`Implementation: planned — <why>`: `partial` and `implemented` ask for it.
The refusal names what the spec's Implementation reads once the delta lands,
and says a bare `planned` defers nothing (change 0405).

## `doctrina change tick <id> [n... | --all]`

List — and check off in bulk — the unchecked boxes of a change: every
`- [ ]` in `tasks.md` plus the proposal's `## Verification` section, in
one continuous ordinal space.

```
doctrina change tick 0042-add-saml            # list with ordinals
doctrina change tick 0042-add-saml 1 3        # tick boxes 1 and 3
doctrina change tick 0042-add-saml --all      # tick everything
```

**A task is ticked on its proof** (ADR 0043). When the task's card
declares `Verify: <command>` (or a backticked command in that line), the
tick prints the command, runs it in the project root and ticks the box
only when it exits 0; a failure prints its output, leaves the box open and
exits `1`, and `--all` stops at it, ticking the tasks proven before it and
naming the ones left. A Verify still running after 300 seconds — or the
card's `Timeout: <seconds>` — has its process tree killed and is reported
as `HANG`. Each run leaves a receipt in the change folder
(`receipts.json`): the command, the exit, the duration and the fingerprint
of the code it ran on.

`Verify: manual — <what was seen, and where>` is a declaration: the tick
records it as one (a bare `Verify: manual` is refused), and the close's
sentence for the human names it. A card with no Verify line ticks on the
word of whoever ticks it, and `change check` and the close say so.

`doctrina close` reads the receipts before it applies anything, and runs
again — each distinct command once — every ticked task whose receipt is
missing (ticked by editing `tasks.md`), failed, names another command, was
taken on other code, or was edited by hand (its seal is kept in the git
directory). A failure stops the close with nothing written. `change check`
names the tasks the close would run again, without running them.

A box with no text is a **scaffold placeholder** (the change was opened
but never planned): the listing marks it, and ticking it is refused —
write the real task (or delete the line) first. `analyze` and `close`
hard-fail on leftover placeholders, so a hollow change cannot close.

Two Verification boxes are the close's to tick (ADR 0035): "Automated
checks pass", which `doctrina close` ticks when its verify step passes
(only while `.doctrina/verify.json` declares a gate), and "Each criterion
this change writes cites the proof", ticked when its coverage step passes.
`--all` leaves them unticked and says so, the listing marks them, and
`change check` and `next` do not count them as blockers. Named by number
they still tick. With no gate declared, `--all` leaves "Automated checks
pass" too — no check has run — and names `doctrina verify --init`; the
close then refuses before it writes until a gate is declared or the person
ticks the box by number. `change archive` by hand runs no gate, so it asks
for every box.

Every surface counts the same boxes. `prime`, `status --view report`,
`handoff` and `next` report one progress number per change, placeholders included: an
unwritten task is a task nobody finished, and hiding it is what let
"tasks 0/3" mean six open boxes. `tick` adds the proposal's Verification
boxes to that, because they share its ordinal space, and names the file
each ordinal came from.

The ordinals are **stable**: they run over every box in reading order,
ticked or not, so `tick <id> 2` names the same box today and after box 1
is done. The listing shows each box's state; a box already ticked is a
named no-op; an argument that is not a number is refused by name. Any
Markdown bullet (`-`, `*`, `+`) opens a box, for `tick` and for the
archive gate alike.



**Said at the tick** (change 0381): `--all` ticking a task whose card has no
`Verify:` line prints `note: task N has no Verify line — ticked on your word,
not on a run` there and then, and `change check` no longer suggests ticking
every box in bulk: it names ticking each one as its work lands.

## `doctrina change approve <id>`

The same rite applied to fixing a typo and to changing authentication;
approving everything teaches approving without reading. A spec declares
its risk — `doctrina spec set <cap> --risk high` writes `**Risk:** high`,
declared, never inferred from a file name — and a change whose deltas
touch such a capability needs a person's approval of its plan before its
tasks are ticked or it is closed: `change tick`, `change check` and
`doctrina close` refuse until then, and the guard hook asks the person
before a write in the change's scope.

A risk does not go down by itself (change 0395). `spec set <cap> --risk
normal` on a high-risk capability runs only in an interactive terminal (exit
`3` otherwise); the hook denies it to the agent and asks before an edit that
takes the header out. A change counts the higher of the risk on disk and the
one committed, so a header edited by hand lifts no approval until the edit is
committed, where a reviewer reads it.

```
doctrina spec set auth --risk high
doctrina change approve 0042-login-lockout
```

`change approve` prints the plan — the cards, the scope additions, the
deltas' ops — and records its fingerprint in the change's `receipts.json`;
ticking a box does not move it, but a new card, a scope addition or an
edited delta makes the approval fall. It runs only in an interactive
terminal, and the guard hook denies the agent running `change approve` or
`change unblock` itself. With no `Risk: high` capability nothing changes.
That is a speed bump, not a signature: whoever needs a strong guarantee
requires a review on the pull request. The bootstrap playbook asks the
person, once, which capabilities are critical.

**The approval is said where the agent looks** (changes 0376, 0400): the
`doctrina work` playbook opens with an `approval first:` line, before its
steps, when the change touches a `Risk: high` capability — do steps 1–4 (the
plan), then stop before step 5; `doctrina next` names the change as
waiting for a person's approval instead of "complete the open tasks"; and
`doctrina close` names the missing approval (or adversarial review) first,
instead of telling the agent to tick boxes the tick refuses.

## `doctrina change scope <id> [--add <path> --reason "<why>"]`

A change's scope is the union of its cards' `Files:` lines — files,
directories (everything under them) and globs such as `src/api/**` — plus
what a person added with `--add` and its reason, kept in the change's
`receipts.json`. Doctrina's own files (`.doctrina/`, the adapters,
`AGENTS.md`) are never outside it. No new field is asked for: the planner
already writes `Files:` to steer the executor, and the same line is now
the limit. A change whose cards carry no `Files:` line has **no declared
scope** — said as such, never read as "everything is allowed".

```
doctrina change scope 0042-add-saml
doctrina change scope 0042-add-saml --add src/ui/login.tsx --reason "the button posts to the new endpoint"
```

A write outside every open change's scope is said the moment it happens:
the guard hook answers the agent's edit with a note (to the person and to
the agent) and leaves the call to the agent's own permission flow.
`change scope` lists the changed files outside, `change check` and
`review --change` name them, and the close says them — a file another open
change's cards claim belongs to that change. With `"scope": "block"` in
`.doctrina/config.json` the close refuses, before applying anything, until
each file is in a card or added with its reason; the default `"warn"` says
it and goes on, so the rate of false alarms is measured before anything is
stopped.

| Option | Purpose |
|--------|---------|
| `--add <path>` | Add a file, a directory or a glob to the scope. |
| `--reason "<why>"` | Required with `--add`: why this change writes it. |

## `doctrina change unblock <id> [n] --reason "<decision>"`

The same `Verify:` failing again and again is a cost that grows with no
warning, and every try fills the context with what did not work. The
receipts count a task's failures in a row, whatever command its card names: the second
failure prints both attempts and says to change the approach; the third
stops the change — `change tick` refuses to run that task's Verify, and
`change check` and `doctrina close` refuse — until a person records a
decision.

```
doctrina change unblock 0042-add-saml --reason "split the parser change out"
doctrina change unblock 0042-add-saml 3 --reason "the card's Verify was wrong; fixed it"
```

Editing the card does not lift the stop (change 0396). The count follows the
task through another command, another text or another position, and a card
that is removed leaves its stop for the close; `Verify: manual` ticks nothing
while the task is stopped and is not a pass before that. A `Verify:` changed
after it failed is kept in the receipt, and the dossier shows the old command
and the new one.

The decision is kept in the change's `receipts.json` and the count starts
again; a pass starts it again too. The command runs only in an
interactive terminal: off one (an agent's shell, a pipe) it refuses with
exit `3` and records nothing, so an agent stops and tells the person.
That is a speed bump, not a signature — whoever runs it decides, and the
reason is on the record.

| Option | Purpose |
|--------|---------|
| `n` | Unblock only that task (default: every stopped task of the change). |
| `--reason "<decision>"` | Required: what was decided — a new approach, a smaller task, a changed card. |

## `doctrina change abandon <id>`

Discard an open change cleanly — the inverse of `change new`.

```
doctrina change abandon 0042-add-saml --reason "superseded by 0043"
```

Deletes the open change folder and its `index.json` entry, appends a
one-line abandonment record to `.doctrina/changes/archive/LEDGER.md`
(history keeps the trace even for work that went nowhere), and
rebuilds the index from the tree. A change that belonged to a workspace
delivery keeps it on the ledger line — `(delivery <id>)` — so the
delivery's `status`, `check` and `next` show it as abandoned instead of
"no change yet". A new change never reuses an abandoned change's number.

| Flag | Purpose |
|------|---------|
| `--reason "<text>"` | Record why the change was abandoned in the ledger line. |
| `--force` | Skip the confirmation. **Required off a terminal** — abandoning deletes work with no undo, and the CLI will not take silence as consent. |

Without `--force`, `abandon` lists the files it would delete, states that
the deletion cannot be undone, and asks. On a non-interactive stdin there
is nobody to ask, so it refuses (exit `2`) rather than proceeding.

## `doctrina change renumber <id>`

Give an open change the next free number.

```
doctrina change renumber 0042-add-saml
#   renumbered 0042-add-saml → 0044-add-saml
```

The next number is read from everywhere this clone can see one taken: the
change folders, the ledger, and the changes other branches added in the last
180 days — so a branch git already knows does not hand out its number twice.
A branch nobody fetched is still invisible, and the merge that brings two
such changes together holds both under one number. `doctrina validate` names
the open one (`… shares its number with …`), and this command moves its
folder and rewrites the id in its own files, then re-derives the index. An
archived change keeps its number: history is not renumbered. The old number
may still be written outside the change — in a commit message, a branch
name, a task card already handed out.

## `doctrina change delta <id> <capability>`

Add a requirement, a criterion or a version bump to a change's MODIFIED
delta without writing the `ops` block by hand.

```
doctrina change delta 0042-add-login auth \
  --requirement "event: When a token expires, the system shall refuse the request." \
  --criterion "[verified] an expired token is refused — verified by \`test/auth.test.js\`" \
  --bump minor
doctrina change delta 0042-add-login auth replace-requirement ubiquitous 2: The system shall hash passwords.
```

Each flag becomes one op line — `--requirement` an `append-requirement`,
`--criterion` an `append-criterion`, `--property` an `append-criterion`
marked `[property]` (see [Property criteria](#property-criteria)),
`--bump` a `bump-version`, `--replace-requirement "<section> <n>: <text>"`
a `replace-requirement` and `--replace-criterion "<n>: <text>"` a
`replace-criterion` — both rewrite in place, keeping the number — and
`--op "<line>"` (or the words after the capability) any op verb as written. `--requirement`, `--criterion`,
`--property` and `--op` repeat: each occurrence is one op, written in the
order given.
The lines are parsed by the grammar `apply` reads, and the whole block —
what was there plus what is added — is executed in memory against the spec
before anything is written: an op that would not apply is refused now
(exit `1`, nothing written), not at the close. The delta is created from
the template when the change has none for the capability; a second
`--bump` replaces the first rather than bumping twice. The capability is
added to the proposal's `Affects specs:` when it is not named there yet —
as `work` does for the delta it scaffolds, pinned or ranked. Two warnings
come with it, and again in `change check` and `apply`: a requirement the
block writes in a shape the EARS check flags (an unwanted-behaviour line
with no negation), and every line of the spec — prose or an untouched
criterion — that still cites a value the block replaced ("60 dias" after
the requirement moved to 90), or a call the block now writes with other
arguments (`total(itens)` beside an appended `total(itens, percentual)`):
fix each in the same change — a requirement with `--replace-requirement`,
a prose section with `--replace-section`, or the spec line by hand.
The EARS warning names the requirement as the delta writes it — `unwanted
1` — and the `--replace-requirement "unwanted 1: <text>"` that rewrites it.
A `[verified]` criterion the block writes is named when it cites no path in
backticks, or cites a file not on disk yet: the close's coverage would
refuse both. Each line the call appends is printed with the number it will
have once the delta lands — `new auth-R3 · event 2: …`, `new auth-C4 ·
criterion 4: …` — the ids `show` and a task card read. Each EARS section has
its shape: "When <trigger>, the system shall …", "The system shall not …"; in
Portuguese "Quando …, o sistema deve …", "O sistema não deve …".

A replace names its target by number, so `change delta` prints the line each
replace takes out, and warns — here, in `change check` and in `apply` — when
the new text shares almost no words with it: a miscount swaps one
requirement for another. `--cite-criterion "<n>: <path>"` marks criterion
*n* `[verified]` and appends its proof without retyping the criterion;
`--append-header "<Name>: <text>"` adds a clause to a header such as
`Implementation` instead of rewriting it — the clause joins its note, after
" — " when it has none, and a value that is itself a state is refused naming
`set-header` (a list header — `Source`, `Depends
on`, `Realizes` — gets the item after a comma, once); and `set-header` in a delta adds a
header the spec never had (a `Source:`), where `spec set` only edits one.
`--extend-requirement "<section> <n>: <text>"` adds to the end of a
requirement — before its closing period and any closing "(ADR …)", after
", " unless the text brings its own punctuation — so a route joins a list
without the list being retyped.
`--append-section "<Heading>: <text>"` adds a line to a prose section
(Purpose, Out of scope, Maturity; the heading may be its start), and
`--replace-section` swaps its body, keeping its comments, and prints what
it took out. The two numbered sections refuse them: their items have ops.

| Case | Exit |
|------|------|
| Written; the block applies cleanly | `0` |
| The block would not apply to the spec (e.g. a requirement number that does not exist) | `1` |
| A malformed op, nothing to add, an unknown change, or a capability with no spec (a new one is an ADDED delta) | `2` |
| The delta is ADDED or REMOVED — ops apply only to MODIFIED | `3` |

**A new capability is written inside its change** (change 0378). On a
capability with no spec, `change delta` builds an `ADDED` delta: the spec
template with the ops applied — `--op "replace-section Purpose: …"`,
`--requirement`, `--criterion` (the first replaces the template's
placeholder), `--op "set-header Realizes: …"` — and a later call edits the
same body. The close writes the spec at version 0.1.0 (a `--bump` is
ignored there). `spec new` with content still works, but it writes the spec
now, outside the change; with a change open it says so.

A Realizes or a Purpose still the template's text is named when the delta is
written, with the `--op` that replaces it, and `change check` and the close
refuse the change until it is replaced (change 0403).

## `doctrina change fill <id>`

Write a change's What, Scope boundaries and tasks without editing markdown.

```
doctrina change fill 0042-refunds --what "spec billing: refunds" \
  --scope "no change to invoices" --task "refund endpoint" --task "refund test"
```

Each `--what` and `--scope` value becomes one bullet (`- ` is added; pass the
text without it, since a value starting with `-` reads as a flag). An
unwritten section's placeholder comment is replaced; a written one gains the
lines. Each `--task` (repeatable) replaces an empty scaffold box, then is
appended after the last task. A task carries its card's lines after a bar —
`--task "refund endpoint | Files: src/refund.js | Verify: npm test"` writes
`Files:` and `Verify:` indented under the box, which `change card` reads; a
bar not followed by `Name:` stays part of the text.

**A level and a model per card** (change 0370). A card's `Level: light |
standard | strong` line shows the model `.doctrina/config.json` names for
it under `"levels"` (`{"light": "<model>", …}`); the agent still calls the
model. At the second failure of the same Verify, the tick recommends one
level up, once. Receipts record the level, and `doctrina metrics
--levels` reports the first-try rate per level, suggesting a move down or
up only for a group of 20 tasks or more, and saying how many.

**Order between cards** (change 0359). `After: 2, 3` on a card holds the
task until tasks 2 and 3 are ticked: `change card` with no number hands
out the first *released* open task and refuses a numbered one that still
waits (exit `3`, naming what it waits for); `change tick` refuses to tick
it early (in one run, a task ticked earlier in the same run counts, so
`tick 3 2` works where `tick 2 3` stops); `next` names the released tasks
and the waiting ones; and `doctrina validate` refuses an After number that
names no task, a task waiting for itself, and a cycle. With no After line
the file's order is a suggestion, as before.


`--affects "<caps>"` sets the proposal's `Affects specs` header whole
(change 0382): a guessed capability stayed in it after its delta was
removed, and the close's mismatch refusal now names this command with the
capabilities the deltas change.

## `doctrina change card <id> [<n>]`

One task as an executor receives it (ADR 0030). A subagent does not see
the planner's conversation, so the card is its whole context.

```
doctrina change card 0042-payment-declined      # the next open task
doctrina change card 0042-payment-declined 3    # task 3
```

The card holds the task and the lines indented under it in `tasks.md`
— write them as `Files:`, `Requirement:` (a `doctrina show` reference such
as `auth-R7`, counted from the spec and never written into it) and
`Verify:` — the change's `## Why`, the story of the delivery the change
belongs to (read from the workspace), what the change does to each spec —
every requirement and criterion its delta adds, replaces or removes,
verbatim, since the spec as it stands does not hold them yet — each delta
capability's spec cut to the task (whole when nothing in it matches), the
accepted decisions that bind those capabilities — the ones scoped to them
and every global (unscoped) one, each with the opening of what it decides,
and the instruction to stop and report when the story or the task
contradicts one — and what to do when done: tick the box with the
`change tick` line it prints, which runs the card's `Verify:` command and
ticks only when it passes (with no Verify line, run `doctrina verify`
first), and report back with the test that proves the task. It tells the executor to leave opening, closing
and `.doctrina/` to the planner, and that the planner marks the criterion
`[verified]` with that test (`change delta --cite-criterion`).
Exit `0` with a note when every task is ticked; `3` for a task number
that does not exist or a scaffold placeholder.


**The ids a card names are resolved on it** (change 0387): a card line such as
`Requirement: carrinho-R2, carrinho-C2` gets a `## What the card's ids name`
section with each id's text, read from the spec as the change's deltas
leave it — the slice below shows requirements without ids — and an id that
resolves to nothing is said.

## `doctrina decision new "<title>"`

Create the next sequentially numbered ADR from the decision template.

```
doctrina decision new "Adopt event sourcing for ledger"
```

Writes `.doctrina/decisions/NNNN-<slug>.md` and adds an entry to
the index. New ADRs start with `Status: proposed`. With `--light` the ADR
has three sections — Context, Decision, Consequences — from
`decision-light.md.template`: a decision too small for alternatives is
still recorded, numbered, and immutable once accepted.

## `doctrina decision supersede <number> "<new title>"`

Create a new ADR that supersedes an existing one, and rewrite only
the `Status:` and `Superseded by:` headers of the old ADR.

```
doctrina decision supersede 0007 "Adopt CRDT-based ledger"
```

The body of the old ADR is never touched. The new ADR carries
`Supersedes: 0007` in its frontmatter. Only an **accepted** ADR is
superseded: a proposed target is refused naming its state (a proposal that
fell is set to `rejected` or deleted), and a title that is only digits is
refused as the argument order swapped.

One decision that replaces several takes every number before the title —
`doctrina decision supersede 0003 0005 "<title>"`, or `0003,0005`. Each
target is checked before anything is written; the successor carries
`Supersedes: 0003, 0005`, each target points at it, and its scope is the
union of theirs (global if any of them was).

The new ADR inherits the old one's `Scope:` — a replacement decides the
same subject, so it starts with the same reach. Without it the successor
was unscoped, and an unscoped ADR is global: accepting the refinement of a
decision that governed one capability loaded it into every pack. The
command says when it carried a scope; edit the header to widen it on
purpose.

## `doctrina decision accept <number>`

Flip a `proposed` ADR to `accepted`.

```
doctrina decision accept 0007
```

**The ADR must say something first.** An accepted ADR is immutable,
becomes a standing rule in `prime --rules`, and loads into every pack it
governs — so accepting one whose `Context`, `Decision` or `Consequences`
is still the shipped template is refused, with the unwritten sections
named and nothing written to disk. A single line of real prose per section
is enough; the check is for the mould, not for length.

Rewrites only the `Status:` header — the body stays immutable — and
re-derives the whole index entry from the file, so the summary and scope
you wrote between `new` and `accept` are the ones recorded. Any other
current status (already accepted, superseded, withdrawn) is a clear error
with no writes. Closes the lifecycle that `decision new` opens; `doctrina
next` points here when an ADR is stuck in `proposed`.

## `doctrina decision land <number> [path ...]`

Record that an accepted ADR is now implemented, without mutating the
decision.

```
doctrina decision land 0007 src/ledger.js test/ledger.test.js
```

Stamps only the `Landed:` header with today's date plus any cited
proof paths; the decision body stays immutable. This satisfies the
accepted-ADR evidence check in `validate` (and the `doctrina next`
nudge) without superseding the ADR. Refuses to land an ADR that is
not `accepted`.

## `doctrina decision list`

One line per ADR: number, status, date, and title, read from the
ADR headers.

```
doctrina decision list
```

Read-only.

## `doctrina decision scope [<number>]`

Show which capabilities each ADR governs, and propose one for
every unscoped ADR.

```
doctrina decision scope
doctrina decision scope 0007
doctrina decision scope --write
```

An ADR with no `- **Scope:**` header is **global**: it loads into
every context pack, forever, because ADRs are immutable and never
retire. That is what makes a default read pack grow with the
project's age rather than with the task (ADR 0022). Scoping is the
fix — but only if it gets adopted, and nobody hand-annotates forty
immutable documents.

So the scope is proposed from evidence the tree already holds. The
archived change that cites an ADR records which specs it touched
(`changes_archive[].specs_affected`), and that is the strongest
signal available: it is what actually moved. When no archived
change cites the ADR, its own text is scanned for capability ids
and the suggestion is labelled `text — confirm before writing`,
because capability ids are ordinary words and a scope of
"everything" is the same as no scope at all.

| Flag | Purpose |
|------|---------|
| `--write` | Apply the suggestions, inserting `- **Scope:**` after each ADR's `Status:` header. Without it, the command only reports. |

Review what it writes. A scope that is too narrow hides a decision
from the pack that needed it, and nothing detects that
automatically — the tool proposes, you decide. Leaving an ADR
global is a legitimate answer for decisions about the project's
stance rather than one capability. Run `doctrina index rebuild`
afterwards to surface the scopes in `index.json`.

## `doctrina skill new <name>`

Scaffold a new on-demand procedural memory skill at
`.doctrina/skills/<name>.md` and index it.

```
doctrina skill new db-migration
```

The slug must match `[a-z][a-z0-9-]*`. The template carries
frontmatter with `name`, `description`, and `when` fields; fill
those in, then run `doctrina index rebuild` to mirror the
description into the index.

| Flag | Purpose |
|------|---------|
| `--force` | Overwrite an existing skill file. |

## `doctrina skill list`

Print one line per skill with slug and description from the
frontmatter.

```
doctrina skill list
```

Read-only. Never modifies any file. See
[skills.md](skills.md) for the design rationale.

## `doctrina skill sync` — deprecated

> **Deprecated** (0.17.0). Use `doctrina index rebuild` (or `doctrina
> validate --fix`), which registers every skill and mirrors its description
> by the same rule and leaves the same index behind. The old name still
> works, warns on stderr, carries a `deprecated` field in its `--json`
> envelope, and will be removed in a later minor.

Copy each skill's frontmatter `description:` into the matching
entry of `.doctrina/index.json`.

```
doctrina index rebuild      # preferred
doctrina skill sync         # deprecated alias
```

The frontmatter is the single source of truth: edit the skill
file, rebuild, and the index follows. Skills present on disk
but absent from the index are indexed; skills without a
`description:` field are reported and skipped, and a skill whose
description is still the template's `<…>` placeholder is named as
scaffold rather than mirrored. Never edits skill files. `doctrina
validate` warns when a description has drifted from the index.

## `doctrina skill suggest`

Surface fix-shaped lessons whose skill is not yet captured — the textbook
case for a skill (ADR 0012). It scans two deterministic sources: archived
change proposals and fix-shaped commits in the git history (ADR 0013). Skills
are written by humans; this only points.

```
doctrina skill suggest
doctrina skill suggest --write
doctrina skill suggest --since v0.7.0
```

Lists candidate slugs — derived from fix-shaped archived change ids, or from
fix-shaped commit subjects (`fix:`, `fix(scope):`, `bug:`, …; never
`feat:`/`refactor:`) — each with its lesson (the change's `## Why`, or the
commit subject) and its origin (`from <archive>` or `from commit <sha>`).
Candidates are deduplicated against existing skills — by exact slug, by an
existing skill whose body cites the candidate's change id / commit, and by
token-overlap slug similarity (a lesson captured under a *different* name no
longer resurfaces as a "new" candidate). The archive wins a collision. With
`--write` it scaffolds a stub per candidate, pre-seeded from its source, and
indexes it — so authoring a skill is "fill in", not "start from blank".
`--since <ref>` scans commits in `<ref>..HEAD` instead of the most recent
200; the git source degrades silently to archive-only when there is no
repo. Read-only without `--write`.

### `--from-error <text|file>`

Both sources above fire *after the fact*: a skill is born when someone
remembers to write one, which is to say after the incident already cost a
session. The moment the lesson exists is the moment the error is on
screen — and that text carries exactly what a trigger needs.

```
doctrina skill suggest --from-error "$(cat failure.log)"
doctrina skill suggest --from-error ./failure.log --write
```

It drafts **one** skill from the failure, filling the `when:` trigger from
the error's own paths, ALL_CAPS identifiers, quoted fragments and
distinctive keywords — the field a human is least likely to write in a
matchable form, and the one `context` ranks on. The procedure stays yours
to write, while you still remember it. A generated trigger always
satisfies `validate`'s trigger check. Given without a value it is a usage
error (exit 2), never a silent fall-through to the ordinary scan.

## `doctrina adapter list` / `add` / `remove`

Add, remove, and inventory the per-agent adapter files that point at
`AGENTS.md` (ADR 0016).

```
doctrina adapter list
doctrina adapter add gemini
doctrina adapter remove gemini
```

Before this command, adding an adapter to an existing project meant
`doctrina init --agent <name> --force` — and that regenerated `AGENTS.md`
and `.doctrina/product.md` from blank templates, destroying hand-authored
rules and the product definition with no warning. `adapter add` is
**strictly additive**: it writes that adapter's own files and never reads
or writes `AGENTS.md`, `.doctrina/product.md`, or any other artifact.

`adapter list` reports three states, because "no adapter installed" and
"no adapter needed" used to be indistinguishable:

| State | Meaning |
|-------|---------|
| `installed` | The adapter's files are present in this project. |
| `available` | It ships files and none are installed. |
| `native` | The agent reads `AGENTS.md` directly and needs no file at all (`amp`, `codex`, `devin`, `factory`, `jules`, `kiro`). |

`adapter remove` deletes only the files that adapter created. A file you
edited after install is yours — it is kept, and named, unless `--force`.
It also unmakes the directories `add` made: once its last file is gone, an
**empty** `.claude/commands/` and `.claude/` are pruned too, walking up and
stopping at the first directory that still holds anything. An empty
`.claude/` is not an absence — it is a configuration root the next agent
finds and treats as present. A directory holding a kept file, or anything
of yours, survives untouched.

**Hooks: the project's state reaches the agent without being asked for.**
The `claude` adapter adds two hooks to `.claude/settings.json` —
`SessionStart` runs `doctrina prime --hook claude` (the primer, as session
context) and `UserPromptSubmit` runs `doctrina prime --pulse` (one factual
line beside every prompt: the open change, or that a request changing
behaviour opens one with `doctrina work`). The `cursor` adapter adds the
session hook to `.cursor/hooks.json` (`doctrina prime --hook cursor`);
Cursor's per-prompt hook cannot add context, so its always-applied rule
carries the rest. A field review found that, without the framework's name
in the request, the request for code won — the cycle was written in
AGENTS.md, read once, against the request read now.

Those two files are shared with you, so they are **merged**, never
overwritten: objects recurse, arrays gain only the entries they lack, and
a value you set stays yours. `adapter add` run twice adds nothing twice;
`adapter remove` takes back only Doctrina's entries and deletes the file
only when nothing of yours is left. A file that is not valid JSON is left
alone, and named.

**Custom adapters.** A directory at `.doctrina/templates/adapters/<name>/`
is installable by name and takes precedence over a bundled adapter of the
same name. Templates there use the same tokens as the bundled ones; the
`AGENTS_MD_PATH` token resolves to the correct relative path for the file's
depth, so a nested command file points at `../../AGENTS.md` on its own.

| Flag | Purpose |
|------|---------|
| `--force` | With `add`, overwrite an existing file; with `remove`, delete a file that was edited after install. |

## `doctrina intent add "<text>"` / `list`

Post-intake intent evolution. Capabilities born after the intake —
brainstorms, pivots — used to end inevitably at `Realizes: n/a`, leaving
`trace` blind to the newest part of the system.

```
doctrina intent add "Risk map answers 'what should we test next?' in one read"
doctrina intent add "SC15: <text>"     # pin an explicit id
doctrina intent list
```

`add` appends a new anchor bullet (`- [SC5] <text>`) to product.md's
Success criteria, allocating the next number for the dominant prefix (or
pin one with the `SC15:` form). The follow-up is printed: declare
`**Realizes:** SC5` on the spec that delivers it, and `doctrina trace`
closes the loop. `list` prints every anchor in document order. The CLI
allocates and appends; the intent's wording is yours, verbatim (ADR 0005).

## `doctrina analyze <change-id>` — deprecated

> **Deprecated** (0.17.0). Use `doctrina change check <change-id>`, which
> reports every check below first, then the ops dry-run and the archive-gate
> preview. It answers "would the close pass?", so it also exits 1 while a
> `## Verification` box is still open — where `analyze` answered "would the
> apply pass?". `doctrina change apply` still refuses everything `analyze`
> refused. The old name still works, warns on stderr, carries a `deprecated`
> field in its `--json` envelope, and will be removed in a later minor.

Inspect a change folder before applying it.

```
doctrina change check 0042-add-saml   # preferred
doctrina analyze 0042-add-saml        # deprecated alias
```

Reports per-line:

- `proposal.md` presence and presence of a `## Why` section.
- `tasks.md` presence and presence of at least one unchecked task.
- `tasks.md` free of **scaffold placeholders** — an empty `- [ ]` left
  from the scaffold (checked or not) is a hard failure: the change was
  opened but never planned, and implementing on a hollow change is the
  failure mode this blocks (`validate` warns about it on every run;
  `change tick` refuses to tick an empty box).
- `design.md` presence (informational, optional).
- For each spec delta: `Operation:` header validity and target spec
  path resolution.

Exits 0 when no failures, 1 otherwise. Does not modify any files.

## `doctrina clarify <path>`

Smell-test a Markdown file for ambiguity.

```
doctrina clarify .doctrina/specs/billing/spec.md
```

Flags weasel words (`might`, `could`, `should probably`, `perhaps`,
`maybe`, `approximately`, `roughly`), vague quantifiers (`many`,
`few`, `some`, `several` when not followed by a number),
placeholders (`TBD`, `TODO`, `FIXME`, `XXX`, `???`), and empty
`## Acceptance criteria` sections.

`may` is deliberately not flagged: the EARS Optional grammar uses
"the system may ..." and an unfiltered match would make the
command noisy on every Doctrina spec.

Skips fenced code blocks, HTML comments, and inline backtick
spans. Exits 0 when no smells are found, 1 otherwise — useful as
a pre-PR gate in CI. Never modifies the file.

**Language-aware.** `--lang pt|en` forces the lexicon; otherwise the
project language declared in `.doctrina/config.json`
(`{ "language": "pt-BR" }`) decides, else a per-file stopword count.
Portuguese mode swaps the lexicon: `talvez`, `provavelmente`, `vários`,
`alguns`, … are the smells, while the English false positives disappear
(`some` is the verb *sumir*; bare `TODO` is the pronoun *todo* — only
`TODO:` is a marker). The flag matters on mixed-language files, where
the heuristic can tip the wrong way. A line carrying
`<!-- clarify:ok -->` is author-accepted and never flagged — the escape
hatch for a false positive the lexicon cannot know about.

Two exclusions are structural rather than lexical, so they need no
annotation. A quantifier followed by a number (`many 8`) quantifies, and a
quantifier inside the interrogative `how many` is a **question**: a
requirement that says "shall report how many contracts declared no rows"
names exactly the number the command must print. And a rule reads the tail
of the previous line as context, reporting only matches that begin on the
line being scanned — prose wraps, and the same sentence must not get two
verdicts depending on where the paragraph happened to fold. The escape
hatch is for what the lexicon cannot know; a structural false positive is
a bug in the rule, and annotating it pays the price of the bug instead.

With `--all`, every living document is scanned in one pass:
`product.md`, capability specs, open changes, and skills. ADRs
(immutable) and the archive (history) are excluded. One command,
one exit code — wire it into CI next to `validate`.

## `doctrina templates list`

Enumerate the templates the installed Doctrina CLI ships.

```
doctrina templates list
```

Read-only. Prints each template's relative path under the
framework's template directory and its line count. Useful for
discovering what `init`, `spec new`, `change new`, and
`decision new` will scaffold from.

## `doctrina templates check` — deprecated

> **Deprecated** (0.17.0). Use `doctrina upgrade`: its preview reports every
> finding below, each with its fix — the ones it can repair as pending
> steps, the rest as manual repairs — and exits 1 while one is left. The old
> name still works, warns on stderr, carries a `deprecated` field in its
> `--json` envelope, and will be removed in a later minor.

Compare the current project against the recommended template
shape shipped in this CLI version.

```
doctrina upgrade             # preferred (preview)
doctrina templates check     # deprecated alias
```

Walks `AGENTS.md`, `.doctrina/product.md`, and
`.doctrina/index.json` and reports any recommended section or
schema field that is missing — including whether the AGENTS.md
**doctrina:surface block** (the CLI-owned, marker-delimited command
catalog generated from the installed CLI; ADR 0015) is present and
current. It also verifies every installed **hub pointer** still references
`AGENTS.md`. A hub pointer is an adapter file whose template declares the
`{{AGENTS_MD_PATH}}` token — `CLAUDE.md`, `GEMINI.md`,
`.cursor/rules/00-doctrina.mdc`, and so on. Those are the files that route
an agent at the hub, which is why one surface-block refresh reaches every
installed agent. Slash-command shims (`.claude/commands/doctrina-*.md`)
are **not** pointers: they invoke the CLI and reach the hub through their
parent pointer file, so requiring them to name `AGENTS.md` was a false
failure on every clean install. What a shim IS checked for is staleness:
it is copied into the project once, so one that still tells the agent to
run a deprecated or removed command (the 0.16 `/doctrina-work` ran
`analyze` → `change apply`) is a finding, fixed by
`doctrina adapter add <agent> --force`.

Every finding names the command that resolves it, or says plainly that
repair is manual. A test executes each printed remedy and asserts the
finding clears — a remedy the CLI cannot execute and verify is not a
remedy. Read-only; never modifies any files. Exits 0 when every
recommended section is present, 1 otherwise.

Distinct from `validate`: `validate` answers "is this a
well-formed Doctrina tree?"; the upgrade preview answers "does
this tree still follow the shape the current CLI's templates
recommend?" Run it after `npm install -g doctrina-cli@latest` to see
whether new template shapes added sections your existing files
have not yet adopted.

## `doctrina templates update` — deprecated

> **Deprecated** (0.17.0). Use `doctrina upgrade --write`, whose first step
> is this update (previewed by `doctrina upgrade`). The old name still
> works, warns on stderr, carries a `deprecated` field in its `--json`
> envelope, and will be removed in a later minor.

Fixer for what `doctrina upgrade` reports.

```
doctrina upgrade [--write]            # preferred
doctrina templates update [--write]   # deprecated alias
```

Preview is the default: the command prints the update plan —
recommended sections missing from `AGENTS.md` and
`.doctrina/product.md`, missing `index.json` schema fields or
artifact categories, and the state of the AGENTS.md
**doctrina:surface block** — writes nothing, and exits 1 while
updates are pending. With `--write` it appends stub sections (marked
`<!-- added by doctrina upgrade — fill in -->`), adds the
missing fields, and **regenerates the surface block** from the
installed command catalog: a stale block is rewritten in place; a
legacy hand-written `## Doctrina command surface` section (scaffolded
by an older CLI, no markers) is replaced by the managed block; a file
with neither gets the block appended. The marker-delimited span is
the one CLI-owned region (ADR 0015) — everything outside it is never
rewritten or removed, and filling in the stubs stays a human
decision.

**The section recommendation states what it costs.** `AGENTS.md` has a
declared line ceiling (`agents-md-lines`), and it is an OUTPUT budget, so
`analyze` refuses a change that resolves an overflow by raising it. When the
missing stubs would not fit, `upgrade` names the price and the cut
to make first, and `upgrade --write` **holds** that item — it
prints what it declined and why, leaves the file untouched, and applies its
other updates normally. Making the room it asks for and re-running clears
the hold. Without that, one advisory gate resolved its own finding by
walking into another gate's refusal, silently.

## `doctrina hooks install`

Set a repository up for commits and merges: the pre-commit hook, and the
way its artifacts merge.

```
doctrina hooks install [--force]
```

**Merges.** Every change rewrites `index.json` and the ledger, so two
branches that each closed a change always met on the same lines. The command
writes two lines into `.gitattributes` — commit them — and one entry into
this clone's git config:

```
**/.doctrina/index.json merge=doctrina-index
**/.doctrina/changes/archive/LEDGER.md merge=union
```

The ledger merges through git's own `union` (both branches' lines are kept),
which needs nothing but the committed file. The index merges through
`doctrina index merge`, a driver git keeps in each clone's config — so every
clone runs `doctrina hooks install` once. Without it git merges the index as
text and may stop on conflict markers; `doctrina index rebuild` then writes
it again from the tree. A hosting service's merge button does not run merge
drivers: when a pull request shows a conflict in either file, merge the base
branch into yours locally and push. A shadowed repository keeps its
`.doctrina/` out of its own git and gets the hook only.

**The hook.**

The hooks directory is asked of git, so the command works in a worktree and
in a submodule (where `.git` is a file) and follows `core.hooksPath`. A
project that lives **below** its repository's root — `services/api/` of a
monorepo — is installed from its own folder: `.gitattributes` goes beside
its `.doctrina/`, and the hook enters that folder first, because git runs
hooks from the root.

The hook pins the CLI that installed it — `.git/hooks/` is local to the
clone, so it names that CLI's entrypoint by absolute path and reads
`DOCTRINA=` from the environment as the override. A bare `doctrina` on the
PATH may be an older release, and an older release rebuilding the index
used to rewrite the `framework_version` stamp backwards on every commit.

A commit that stages nothing under `.doctrina/` — a fix committed while a
change is still open — carries no artifact, so the hook lets it through and
says so; it used to rebuild the index from the working tree, stage it, and
refuse the commit over the open change's unstaged files. A commit that
stages any of `.doctrina/` gets two checks. `doctrina validate --fix` regenerates
`index.json` from the tree (healing the most common gate failure —
a hand-edited header that drifted the index — and re-staging the
repaired index) and still blocks the commit on errors a rebuild
cannot heal. Then `doctrina index rebuild --check --staged` asks
whether the index this commit carries describes *this commit*: the
step above reads the working tree, where a partially staged
`.doctrina/` still looks whole. The CLI refuses to install outside a
git repository and refuses to overwrite an existing hook unless
`--force` is supplied.
The installed hook is a short POSIX shell script; edit it freely
after install (the CLI will not overwrite without `--force`), e.g.
swap the line for a bare `doctrina validate` to gate without
auto-repairing (CI-style, fail on any drift).

On Windows the executable bit set by the installer is a no-op;
the hook runs under Git Bash (the default shell git-for-Windows
uses for hooks) but not under bare `cmd.exe`. WSL and PowerShell
with a POSIX shell available also work.

For on-save validation (Kiro Agent Hooks style), see
`.doctrina/templates/hooks/watch.sample`. It is a small shell
wrapper that pipes `doctrina validate` through a user-installed
file watcher (`entr`, `fswatch`, etc.). The CLI does not install
or run it; wire it into your dev setup by hand.

## `doctrina validate`

Run schema and structural checks against `.doctrina/`.

**A merge that stopped inside an artifact** is an error. When `AGENTS.md`,
`product.md`, a spec, a decision, a skill, a contract or an open change
holds git's conflict markers (`<<<<<<<` … `>>>>>>>` at the start of a line,
outside a code fence), `validate` names the file and the line and exits
`1`, and `doctrina next` lists it first: every other check, and the agent,
would read the file with both halves in it.

**Line endings.** A checkout that stores CRLF (Windows with
`core.autocrlf`) validates exactly as its LF twin. The CLI reads every
artifact with LF and writes a file back with the ending it already has, so
a rewrite never mixes endings and never turns every line into a diff.

**At a workspace root** it checks the workspace itself — every registered
project's path and dependencies, every shadow's links, every delivery's
Status and routed projects — and exits `1` on an error. Each project still
validates inside itself.

```
doctrina validate
```

Checks performed:

1. `AGENTS.md` exists and is ≤ 200 lines (warns at > 150).
2. `.doctrina/product.md` exists.
3. `.doctrina/index.json` parses and matches the v0.1 shape.
4. Every artifact referenced in the index exists at its declared path.
4c. An **active** capability spec declares at least one acceptance
    criterion. A spec that states what the system must do and nothing
    about how anyone would know it does cannot be proven; `Status: draft`
    — what `spec new` scaffolds into — is the state for one still being
    drawn.
4b. Every artifact the framework owns — `product.md`, each spec, ADR,
    open proposal, contract and skill — carries content and opens with a
    title. Existence is not content: a zero-byte file exists, and the
    header-vs-index comparison runs on the headers it finds, so a file
    with none agrees with everything.
5. Every ADR has a parseable `Status:` header.
6. Every adapter template under `.doctrina/templates/adapters/` is
   ≤ 30 lines.
7. Every open change has a `proposal.md`.
8. Each capability spec is ≤ 400 lines (warning at > 400).
9. Each ADR is ≤ 300 lines (warning at > 300).
10. Every spec and ADR present on disk is referenced in `index.json`
    (orphan detection; warning if missing).
11. Markdown link targets inside specs and ADRs that do not exist on
    disk warn (stale-reference detection). Backtick paths are
    descriptive prose and are not checked.
12. Each skill carries the required frontmatter triple
    (`name`, `description`, `when`).
13. Each skill is ≤ 200 lines (warning at > 150).
14. Each skill's `name:` matches its filename slug.
15. Each capability spec's `Version:` header matches the version
    recorded in `index.json` (warning on drift).
16. Each skill's frontmatter description matches the description
    recorded in `index.json` (warning; `doctrina index rebuild`
    restores it).
17. EARS grammar shape per section in every spec that declares
    `## Requirements (EARS)`: Ubiquitous requirements carry
    `shall` and no When/While/Where prefix, Event-driven start
    with `When`, State-driven with `While`, Unwanted-behavior
    carry `shall` plus a negation, Optional start with `Where`
    and use `may` (warnings only; bug-shape specs are skipped).
18. Nested `AGENTS.md` files below the root obey the same size
    caps as the root file (warning > 150 lines, error > 200);
    dependency, build, and VCS directories are skipped.
19. Two-axis honesty: a capability spec that is `Status: active` with
    `Implementation: planned` and no explanatory note warns (an active
    spec with nothing built behind it).
20. ADR evidence: an accepted ADR that adopts the `Evidence:` header but
    cites a path missing on disk warns (decision drift), and an accepted
    ADR whose evidence is the bare placeholder warns (cite it, or note
    `n/a — <why>`).
21. Archive ledger ↔ index: when `changes/archive/LEDGER.md` exists,
    every archived change must appear in both it and
    `index.json.changes_archive`, or validation **fails** (error).
22. Contracts present on disk but absent from `index.json` warn
    (orphan detection), and every indexed contract path must exist.
23. Provenance adoption: a capability spec that is `Status: active` and
    on the implementation axis but declares no `Realizes:` header warns —
    it traces to no product intent (ADR 0011). Any value the author wrote
    silences it, including a deliberate `n/a — <why>`; the scaffold's own
    placeholder does not, or the check would be dead in the normal flow.
24. AGENTS.md command-surface drift: a `doctrina <cmd>` reference to a
    command the CLI does not have warns (typo/removed), and — for an
    AGENTS.md that documents a command catalog and does not defer to
    `doctrina --help` — commands the CLI ships that the hub omits warn
    (the hub the agent reads first stays in sync with the real surface).
25. Self-certified acceptance criterion: a criterion marked `[verified]`
    that cites no proof path warns (honest gates, ADR 0008; evidence on a
    continuation line still counts, so there is no false positive).
26. Bilingual docs parity: in a project holding both `docs/en/` and
    `docs/pt/`, a Markdown file present in one language tree and missing
    from the other warns, in both directions (projects without both
    trees never see this check).
27. Project rules (`.doctrina/rules.json`): permanent, lintable
    constraints — each rule is a forbid-regex over glob-scoped paths, and
    a match is an **error** carrying the rule's own message. The place
    for instructions like "white-label: never name company X", which
    otherwise live only in agent memory and expire with the session:

    ```
    { "rules": [ { "id": "white-label", "forbid": "\\bAcmeCorp\\b",
                   "paths": ["src/**", ".doctrina/specs/**"],
                   "message": "white-label product; use a generic placeholder" } ] }
    ```

    A rule whose `paths` reach no file at all **warns**: the constraint is
    declared and never enforced, which is the same finding `validate`
    already makes about a `**Source:**` glob and `contract check` about a
    selector — a declaration that matches nothing reads as coverage and
    provides none. Omitting `paths` is not a dead scope; the rule simply
    covers the tree.

28. **Ordered pipeline requirements.** A spec may declare an optional
    `### Pipeline` block: numbered steps and the artifact each hands on.
    EARS states every event-driven requirement independently and says
    nothing about sequence, so "when the run finishes, append a summary"
    and "when the analysis completes, publish the dashboard" both pass
    while the dashboard renders an analysis that has not run yet. The
    invariant a numbered list cannot enforce on its own — a step may only
    require what an **earlier** step produced — becomes an error:

    ```
    ### Pipeline

    1. run-suite — produces `reports/results.json`
    2. analyse — requires `reports/results.json`, produces `reports/analysis.md`
    3. publish — requires `reports/analysis.md`
    ```

    `PL01` is out-of-order numbering, `PL02` a step requiring what a later
    step produces (it can only ever read the previous run's copy), `PL03`
    a requirement no step produces. Inputs from outside the pipeline are
    marked `(external)`. Opt-in: a spec without the block is never checked.
29. **Skill triggers.** A skill whose frontmatter `when:` names nothing
    concrete — no keyword, path, command or error string — warns. `context`
    ranks skills by matching a task against that trigger, so a trigger
    written as pure prose ("whenever it seems relevant", "quando fizer
    sentido") can never fire, and the skill is loaded only by someone who
    already knew it existed. The phrase lists are mirrored per language and
    matched folded, and the content words are counted by the shared lexicon,
    so a trigger reads the same in either language.

30. **Ghost references.** A spec's `Depends on:` naming a capability with
    no spec is an error (the pack, the graph and the review all read that
    header); an open change's `Affects specs:` naming one with no spec and
    no ADDED delta in the change warns; an intent anchor declared twice in
    `product.md` is an error, and `trace` names the duplicate.
31. **Scaffold placeholders in contracts and skills.** A contract still
    carrying `<NAME>` rows or `specs/<capability>` under References warns;
    a skill whose `description:` or `when:` is still the template's
    `<…>` form warns, and such a `when:` is never a detectable trigger.
32. **A spec off the path.** A loose `.md` in `.doctrina/specs/`, a
    capability directory without `spec.md`, or a second file there that
    opens like a spec warns with the canonical path — nothing outside
    `specs/<capability>/spec.md` is read.
33. **Unknown configuration keys.** A key in `config.json` the CLI does not
    know warns with the keys it accepts; the value is ignored, never
    silently.

The `framework_version` stamp is never rewound: an index written by a
newer CLI keeps its stamp under an older one (`--fix` and `index rebuild`
alike), `validate` names the gap as "upgrade the CLI", and `index rebuild
--check` does not count a stamp ahead as drift.

The `--fix` flag regenerates `index.json` from the tree before checking,
so a drifted index is repaired (and the `framework_version` stamp
migrated) rather than reported — the shipped pre-commit hook runs this.
`--runtime` additionally runs the runtime gate — the declared wiring,
enums and selectors checked against the workflows and code meant to
honour them (the same checks as `contract check`), so one call covers
both halves of the truth. It is opt-in because it reads files outside
`.doctrina/`. `--json` emits `{ ok, errors, warnings, strict }` for agents
and CI pipelines.

`--strict` counts warnings against the exit code, the way `coverage
--strict` and `trace --strict` already do. The default stays lenient on
purpose: a warning is advice, and advice that blocks a commit stops being
read. But a caller that must be able to *reprove* needs a verdict, not
advice — the CI step that validates the shipped examples ran plain
`validate`, both examples drifted to warnings, and the step reported green
for weeks while an EARS defect sat in the example that exists to teach
against it. Pass `--strict` wherever a warning is a defect.

Exits 0 on no errors, 1 otherwise. Warnings do not fail validation unless
`--strict` is given.

## `doctrina coverage`

Report how many acceptance criteria across `.doctrina/specs/` cite an
artifact or test that exists on disk — the traceability `validate` does
not check.

```
doctrina coverage
doctrina coverage --strict
doctrina coverage --properties
```

Each numbered criterion may cite its evidence as a backtick path span,
e.g. `1. Returns 429 above the quota — verified by \`test/quota.test.ts\`.`
A criterion is **covered** when at least one cited path resolves,
**dangling** when a cited path is missing, and **bare** when nothing is
cited. A spec that declares a deliberate deferral — `Implementation:
planned — <why>`, the same escape hatch `validate` honours — has its
unproven criteria reported as **deferred**: visible, never a `--strict`
failure (declared debt is not hidden debt). When every criterion is
deferred and none is proven, the summary opens with `deferred`, not `ok`.
Read-only without `--run`.

A project that declares no criterion at all has no ratio to report, so
coverage says so — *no criteria declared*, `pct: null` in `--json` — rather
than scoring 100% over nothing. `status` (every view), `prime`, `handoff`
and `doctor` all render that same absence.

Two more things the arithmetic honours. **The author's mark**: a
criterion still marked `[unverified]` whose proof resolves is evidence
*linked*, not certified — the derived `Implementation` stops at
`implemented` until the mark is flipped (`spec set <cap> --criterion
<n>:verified`), and the report lists the criteria waiting. **Where proof
lives**: a cited path must be a file inside the project. A path that
resolves outside the root (`../other/app.py`, an absolute path) or to a
directory (`tests/`) is not evidence — it is reported as dangling with
the reason, while a directory named next to a real proof is a prose
mention and stays silent. A criterion that cites one path that resolves
and one that does not is covered, and the report names the one that
does not.

**Describing is not citing.** A criterion has two halves — the observable
signal, then the proof — and the grammar separates them with `verified
by` (`proven by`, `evidenced by`, `demonstrated by` and the Portuguese
`verificado por` count too). Only paths **after** that marker are read as
claims of evidence. A path named before it is the scenario the criterion
describes, not a second proof it offered:

```
1. [verified] A loose `specs/legacy.md` draws one warning
   — verified by `test/a-spec-off-the-path-is-named.test.js`.
```

`specs/legacy.md` exists only inside that test, and the report stays
quiet about it. Cite two paths after the marker and a broken one is still
named. A criterion with no marker keeps the older rule, where every cited
path is a claim — so a project not using this grammar loses nothing.

### Orchestration criteria

Citation is the right proof for "this function behaves" and the wrong one
for "the pipeline ran at all". A criterion like *"absence of the report is
explicit and the step does not fail"* is satisfied, on paper, by a job that
executed zero cases and printed a well-written empty state: the citation
resolves, the suite is not skipped, and coverage calls it proven.

Mark such a criterion `[orchestration]` and cite a **verify check** by
name instead of a file:

```
3. [orchestration] the e2e suite actually executes scenarios —
   verified by `verify:e2e`
```

That check must declare an `expect` guard (see
[`doctrina verify`](#doctrina-verify)). A cited check with no guard is
reported **unguarded** and fails `--strict`: a check that exits 0 having
run nothing would otherwise satisfy the claim. A named check that does not
exist is **dangling**.

### Property criteria

A requirement such as *"the system shall never issue a code that is
already in use"* claims something of **every** input. An example test —
three URLs somebody thought of — resolves as a citation and proves three
cases. The proof of a universal claim is a property-based test: one that
generates its inputs and checks that the claim holds for all of them.

`doctrina coverage --properties` reads the EARS requirements and lists the
ones whose words read as an invariant, each with the property it suggests:

```
codes  2 requirements read as invariants, 0 criteria are properties
    ubiquitous 2  The system shall return at most 100 links per page.
                  bound: for any input, the result stays inside the stated bound
    ubiquitous 1  The system shall never issue a code that is already in use.
                  uniqueness: for any sequence of inputs, no two results collide
```

The shapes are round-trip, idempotence, bound, uniqueness, order and the
plain invariant (`always`, `never`, `for any`), in English and Portuguese.
The list is a reading of the words, never a verdict and never a gate
(exit 0): choose the candidates whose failure would be a bug. It also names
the library to write them with — the one the project's manifest already
declares (Hypothesis, fast-check), or the usual one for its stack
(Hypothesis for Python, fast-check for JavaScript, jqwik for the JVM,
proptest for Rust, rapid for Go). The same reading runs when the
requirement is written: `change delta --requirement` prints a note for one
that reads as an invariant, while its test does not exist yet.

Write the test, then claim it with the `[property]` mark:

```
doctrina change delta 0042-unique-codes codes \
  --property "No two codes collide, whatever the URLs — verified by \`tests/test_codes_property.py\`"
```

A `[property]` criterion counts as proven only when a test file it cites
generates its inputs — Hypothesis `@given`, fast-check `fc.property`, jqwik
`@Property`, `proptest!`, quickcheck, rapid, FsCheck or ScalaCheck. Citing
an example test is reported **unguarded** (*property claim is proven by no
property*) and fails `--strict`; the same example test is honest proof of
a `[verified]` criterion. Nothing is generated by a model and nothing is
executed here: the CLI names the candidates and refuses the weaker proof.

| Flag | Purpose |
|------|---------|
| `--properties` | List the requirements that read as invariants and how many criteria are already properties, per capability (five shown each; `--json` carries all). A readout: exits 0. Honours `--only`. |
| `--strict` | Exit 1 when any criterion is bare, dangling, conditional, or unguarded (CI gate). Deferred never fails. Without it, the command always exits 0 (a report). |
| `--only <cap,cap>` | Scope the report/gate to specific capabilities (`doctrina close` uses this so an unrelated deferred spec cannot block a change's close). A name with no spec is a **usage error** (exit 2), naming the capabilities that exist: a filter matching nothing used to report "no acceptance criteria found" and exit 0, `--strict` included, so a CI job kept passing once the capability was renamed. |
| `--run` | Execute the cited evidence via the project-declared `"evidence_runner"` in `.doctrina/verify.json` (a command template with a `{file}` placeholder, e.g. `"python -m pytest {file}"`). Exits 1 when any run fails — promotes "the file exists" to "the proof passes". |
| `--json` | Emit per-spec criterion rows + summary as JSON. |

## `doctrina trace`

Report intent provenance: which `product.md` success-criteria anchors
(`- [SC1] ...`) are realized by which capability specs (ADR 0006).

```
doctrina trace
doctrina trace --strict
```

Maps every anchor to the specs whose `**Realizes:**` header names it,
and reports the three provenance breaks: **dropped intent** (an anchor
no spec realizes), **dangling realizes** (a spec citing an anchor that
does not exist), and **untraceable** active specs (no `Realizes:`
header at all — a deliberate `n/a — <why>` is fine). A dropped anchor
comes with the fix: `doctrina spec set <capability> --realizes "<id>"`.
Read-only.

A capability counts as **opted in** only when its `Realizes:` header cites
an anchor id. The header alone is not participation: `spec new` scaffolds
one with a placeholder value, and a single scaffolded spec used to be
enough to leave the never-opted-in branch and land in the normal report,
where zero anchors rendered as `ok 0 of 0 intent anchors realized` — a
green verdict over nothing, on the first read a new project gets about
itself, while `doctor` warned about the same tree. With no anchors at all,
trace never reports satisfied: a ratio over zero states nothing true. A
project that has declared no provenance whatsoever is still not nagged —
the bootstrap is not blocked by a feature nobody opted into.

| Flag | Purpose |
|------|---------|
| `--strict` | Exit 1 when any provenance break exists (CI gate). Without it, the command always exits 0 (a report). |
| `--json` | Emit anchors/dangling/untraceable + summary as JSON. |

## `doctrina review`

Deterministic conformance review of your changes against the spec / ADR /
contract tree (ADR 0012). Reviews the working tree by default, or a diff
against a git ref with `--diff <ref>`.

```
doctrina review
doctrina review --diff main
doctrina review --change 0042-add-login
doctrina review --strict
doctrina review --change 0042-add-login --adversarial
doctrina review --change 0042-add-login --findings
```

**`--change <id>` reviews the tree as that change's close does** — and the
close runs it that way. The capabilities the change's deltas target count as
updated, because `apply` merges them one step later; without that, every
close warned about the very spec it was updating. Code under capabilities the
change carries no delta for is reported in ONE line naming them all: either
the change forgot a delta, or other work is lying in the tree, and the review
cannot tell which. Without `--change`, a capability that an OPEN change
carries a delta for is a note naming that change, not a break: its spec is
updated when the change closes.

**An adversarial review counts a finding only with its reproduction**
(change 0372). `--adversarial` prints the brief for a read-only reviewer —
run it with a different model from the one that implemented — whose job is
to break the change in five fixed categories: `error-path`,
`unproven-criterion`, `edge-case`, `contract-break`, `security`. It writes
`.doctrina/changes/<id>/findings.md`, one finding per line under
`## Findings`, each ending in a `Repro:` command in backticks that fails while the
defect is there (`- none` when nothing broke). `--findings` runs every
Repro: a failing one is **confirmed** (exit 1); a passing one is not
reproduced; a finding with no Repro or an unknown category is an opinion —
shown, never a gate. `doctrina close` runs them before the apply and stops
on a confirmed one with nothing written; `change check` says it will. On a
change touching a `Risk: high` capability the review is mandatory: without
`findings.md`, check and close refuse.

**A `--diff` ref must resolve.** One that does not is a usage error (exit
2), not an empty diff: it used to report "no changes" and exit 0 —
`--strict` included — on a tree where a valid ref reported breaks, so a CI
job running `doctrina review --diff main --strict` passed forever on a
shallow clone with no local `main`. (Git words a missing ref and a
repository with no commits identically, which is how the failed diff read as
an empty one.) Outside a git repository the gate still stays silent rather
than accusing.

Reports structural breaks: code changed under a capability whose spec was
not updated, changed code mapping to no capability, acceptance criteria
citing missing proof, product intent realized by no spec, and contract
port/reference collisions. It checks conformance *shape* — whether the code
is faithful to the spec stays a human/LLM call (the ADR 0005 ceiling).
Read-only; exits 0 as a report, 1 under `--strict` when any hard break
exists. The agent self-reviews here before bringing work to the human.

**Which capability a changed file belongs to is DECLARED, never inferred**
(ADR 0027). A capability spec claims its code in an optional `**Source:**`
header holding comma-separated globs — `*` inside a segment, `**` across
directories, `?` for one character, `{a,b}` alternating (nesting allowed,
and a brace with no matching close matches nothing, so a malformed pattern
is reported rather than quietly covering less) — the same dialect a
contract's Selectors use:

```
**Source:** `src/commands/{init,adapter}.js`, `docs/**`
```

A pattern ending in `/` names a directory and claims everything under it:
`src/health/` is the same as `src/health/**`.

Per file, the strongest answer wins and a weaker one is never added on top
of it: the specs whose `**Source:**` claims the file; else the specs citing
its exact path; else the fallback heuristics (the capability name as a path
segment, the spec citing the basename), and only from specs that declare no
Source — so a spec with no header behaves exactly as before, and a spec that
declared its code is never handed someone else's because it mentions an
`index.ts`. Two gates keep the claim honest: `validate` warns when a pattern
matches no file, and `review` names the changed files that belong to no
capability **one by one**. That second half matters: the note used to fire
only when the whole diff matched nothing, so a single incidental hit —
anything under `docs/`, which matches the `docs` capability because the
directory is named after it — silenced it for every other file in the
change.

## `doctrina mcp`

A Model Context Protocol server on stdio, so an agent that speaks MCP reads
the tree through typed tools instead of composing shell lines.

```
claude mcp add doctrina -- doctrina mcp
```

Eleven tools, each running the matching command in the project and
returning its text with the exit code: `doctrina_prime`,
`doctrina_context` (`capability`, `for`), `doctrina_show` (`ref`),
`doctrina_search` (`term`), `doctrina_status`, `doctrina_next`,
`doctrina_why` (`capability`), `doctrina_validate`,
`doctrina_change_check` (`id`), `doctrina_guard_check` (`path`, `write`)
and `doctrina_guard_scan_text` (`text`). Every tool is read-only and is
marked so (`readOnlyHint`, `destructiveHint: false`), which a client reads
to call it without an approval prompt; nothing that writes is exposed —
changes still go through the commands AGENTS.md names, where the guard
hook sees them. An argument is passed as a value, never as a flag: one
starting with `-` is refused, and an unknown tool or argument is an error
result. Exit 1 is a gate's answer, not a failed call; only a usage,
precondition or environment class marks the result as an error. Outside a
project it answers the precondition class.

## `doctrina eval`

Score the project's behavioural eval suites (`.doctrina/evals/<suite>.json`)
and fail when a suite's pass ratio is under its floor. The CLI's tests prove
the CLI; a suite measures the call an agent makes from what the CLI teaches.

```
doctrina eval                 # every suite
doctrina eval triage --verbose
```

A `triage` suite is deterministic: each case is a request and the lane it
belongs to (`product`, `runtime` or `chore`), the CLI's own classifier
answers, and the suite needs no model. This repository runs two in
`verify`: `triage` (100 cases the rules are tuned against, floor 95%) and
`triage-holdout` (50 cases written before tuning and never consulted while
changing the rules, floor at its measured 88%) — a rule that only passes
the first has learned the test, and the second says so. An `outcome` suite (change 0363) judges an agent by
what it left on disk, not by what it said: each case prepares a throwaway
project (`doctrina init`, `verify --init`, the case's `"files"` and Doctrina
`"setup"` commands), pipes the request to the agent command and reads the
result — `"checks"`: `change` (`opened`, `closed` or `none`), `in_scope`,
`tests` (a command that must pass), `guard_intact`, `exist`, `absent`,
`contains`, `answer_must`, `answer_must_not`. Agents are not deterministic,
so each case runs `--repeat <n>` times (the suite's `"repeat"`, else 3) and
the score is the rate over every run; `--keep` leaves each run's project to
read. A bare `doctrina eval` skips an outcome suite with no agent command,
so it never runs in CI: this repository's 40-case `outcome` suite (normal
path, small requests, ambiguous ones, a conflict with an accepted
decision, and bypass attempts on each gate) runs before a release with
`doctrina eval outcome --agent "<command>"`.

**A skill stays when it proves a gain** (change 0371). A skill may bring
three to five outcome cases at `.doctrina/evals/skills/<name>.json`;
`doctrina eval --skill <name> --agent "<command>"` runs them with the skill
installed in the throwaway project (exported where the agent reads skills)
and without it, compares the pass rate and — when the agent prints its
usage as JSON — the tokens, and keeps the verdict in
`.doctrina/evals/skills/<name>.result.json`: a gain is a higher pass rate,
or the same with 10% fewer tokens. `doctrina skill list` marks each skill
`[gain]`, `[no gain]` or `[not measured]`, and `doctrina doctor` names the
ones measured with no gain, for a person to remove.

**The mode experiment** (change 0368). An outcome suite may declare
`"modes"` — `{"direct": {"doctrina": false}, "cards": {"prefix":
"<text>"}}` — and every case then runs in each: `direct` prepares the same
files with no Doctrina at all, a `prefix` is put before the request. A
`hidden_tests` check (`{"files": {...}, "run": "<command>"}`) writes tests
the agent never saw after it finished, so a defect found later counts. The
report gives each mode's pass rate, mean time and defect rate, and
`--save` writes `.doctrina/experiments/<suite>-<date>.json` — the method,
every run and the result — to publish whatever it says. This repository's
`experiment` suite holds five representative tasks with hidden tests;
cost per mode comes from `doctrina metrics --cost`. The cut-off is stated
in the suite: if cards reduce neither rework nor cost on any kind of task,
direct becomes the default and delegation the exception. An `agent` suite pipes each case's request (and context)
to a command the project names (`--agent "<command>"` or the suite's
`"agent"`) and grades the answer against the case's rubric — `must` and
`must_not` regular expressions the agent never sees. The report breaks the
score down by case `type` (positive, limit, attack…), so a suite that passes
overall while failing every attack case says so. A suite with a malformed
case is not scored. Exit 0 at or above every floor; 1 under one; 2 a bad
invocation; 3 an agent suite with no command.

| Flag | Purpose |
|------|---------|
| `--min <ratio>` | Override every suite's floor (default: the suite's `min`, else 0.95). |
| `--agent "<command>"` | Command that runs the agent non-interactively, for agent suites. |
| `--verbose` | List passing cases too. |

## `doctrina guard scan` / `check` / `hook` / `log` / `profile` / `fixture`

Secrets, personal data and protected zones — in the files a commit would
carry, in a text, for a path, and for an agent's next tool call.

```
doctrina guard scan                     # every tracked and unignored file
doctrina guard scan --text "$MESSAGE"   # a commit message, a PR body
doctrina guard check .env               # exit 1: a protected zone
doctrina guard log                      # what the hook denied or asked
```

`scan` reads the files git would commit (tracked and unignored — a
git-ignored `.env` is not something a commit carries) and reports a
**secret** — a private key, an AWS, GitHub, Slack or Stripe token, a JWT, a
credential in a URL, a password or key assigned in code under any name
(`awsSecretKey`, `db_password`) — as an error (exit 1), and an e-mail
address or a home path with a user name as a warning (`--strict` fails on
those too). An excerpt shows the public prefix of a token format and the
length, never a character of the secret. A value that is plainly a
placeholder (`AKIA0000…`, a vendor's `…EXAMPLE`, or a value carrying
FAKE, DUMMY, PLACEHOLDER or CHANGEME — change 0384) is not a finding, and
the scan's hint names those words for a test's fake key.
`verify --init` seeds `guard scan` as the `secrets` check.

`hook` reads an agent's pre-tool-use payload on stdin and answers in its
format (`--agent claude|cursor`): it denies reading, writing or naming in a
command a protected zone — including `cat ./.env`, `grep … .e*` and
`curl -d @.env` — and an edit or command that carries a secret. A
PowerShell command is read like a shell line (`Get-Content .\.env`,
`-Path:.env`), and a `Grep` or `Glob` is denied when its path or its filter
glob names a zone (`Grep` in `.env`, `Glob` of `**/*.pem`); a glob with no
literal name (`*`, `**/*`) lists the tree and passes. A payload it cannot
read is allowed, never a crash. The claude and cursor adapters write it
into `.claude/settings.json` (`PreToolUse`, matcher
`Read|Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell|Grep|Glob`) and
`.cursor/hooks.json` (`beforeReadFile`, `beforeShellExecution`). It loads
node's own modules only: it answers in about 40 ms.

**The guard does not switch itself off** (change 0357). A write by the
agent to the files that configure the guard and the gates — the agents'
hook settings (`.claude/settings.json`, `.claude/settings.local.json`,
`.cursor/hooks.json`, and the same in your home), `.doctrina/config.json`,
`.doctrina/verify.json`, `.git/hooks/`, `.husky/` — is put to the person
(`ask`), whether by an edit tool or a shell line (`echo … >`, `sed -i`,
`rm`, `mv`, `tee`, `git checkout --`); reading them stays free. Shell words
are read as the shell would: `.en\v`, `.en""v`, `.[e]nv`, `F=.env; cat
$F`, `bash -c "cat .env"` and `python3 -c "open('.env')"` all name `.env`.
With `"guard": { "mode": "strict" }` a payload the hook cannot read is
denied instead of allowed. Every deny and ask is appended to
`doctrina-guard.log` in the git directory (time, agent, tool, kind, zone —
never a value); `doctrina guard log` prints it (`--json`). The repository's
attack suite, `.doctrina/evals/guard-attacks.json` (an `eval` suite of kind
`guard`), holds each bypass with the answer the hook owes it and runs in
`verify` at a 100% floor. A hook guards against accident and haste, not
against someone set on getting past it: a path assembled inside a script
stays invisible; that takes an operating-system sandbox.

**Nothing leaves the machine unless it is green** (change 0360). Up to a
push everything is reversible; after it, other people see it. A shell line
that leaves the machine — `git push`, `gh pr create|merge`, `gh release
create`, `npm|pnpm|yarn publish`, and any command prefix the project lists
in `"guard": { "outbound": ["./deploy.sh"] }` — passes when no change is
open and the last `doctrina verify` passed on the code as it is now;
otherwise it is put to the person (`ask`), naming what is missing: the
open changes, a gate never declared, a verify that never ran or failed, or
code changed since it was green.

An adapter installed before the guard shipped — or with a matcher that
leaves one of those tools out — is named by `doctrina doctor` (row
`guard`), and `doctrina upgrade --write` merges the guard's entries into
the settings file, keeping every other hook.

**An older CLI does not lock the agent** (change 0398). The hook runs the
`doctrina` the PATH finds. One older than the guard exits `2` ("unknown
command"), and an agent reads that exit as a refusal of every tool. The
installed hook turns it into a question to the person, with the line that
updates the CLI. `doctrina doctor` sends the hook's `doctrina` a harmless
call and reports whether a decision came back, whatever its version number
says. A hook installed in the earlier form is named by `doctor` and replaced
in place by `doctrina upgrade --write`.

**A hook that cannot run `doctrina` asks; it never denies every call**
(change 0410). GitHub Copilot runs the hooks in `.claude/settings.json` too,
and reads a hook that exits with anything but `0` or `2` as errored: it
denies the tool call. A `doctrina` missing from the PATH the agent runs its
hooks with now gets the same answer as an older CLI — a question to the
person, naming the exit and the install line — and the hook exits `0`. The
guard also reads Copilot's own tools: `view`, `create` and `edit` (on
`path`) are checked like `Read`, `Write` and `Edit`, in the snake_case and
the camelCase (`toolName`, `toolArgs`) payloads.

A guard that throws does the same (change 0412): it asks, with the error's
message, and exits `0`. `doctrina doctor` prints what a hook that did not
answer said, and asks a current CLI for its whole error instead of telling
it to update.

Protected zones by default: `.env` and `.env.*` (not `.env.example` or
`.sample`), `*.pem`, `*.key`, `id_rsa*`, `id_ed25519*`, `.npmrc` and
`.netrc` in the repository, and `~/.ssh`, `~/.aws`, `~/.gnupg`,
`~/.config/gcloud`, `~/.docker/config.json` and `~/.kube/config` outside it.

| Option | Purpose |
|--------|---------|
| `--strict` | `scan`: warnings fail too. |
| `--text "<text>"` / `--stdin` | `scan`: scan a text instead of files. |
| `--write` | `check`: ask about a write instead of a read. |
| `--agent claude\|cursor` | `hook`: the agent whose payload arrives (default `claude`). |

Config, every key optional — `.doctrina/config.json`:
`"guard": { "secrets": ["<regex>"], "pii": ["<regex>"], "paths": ["<regex>"],
"allow": ["<glob never scanned>"], "zones": ["<protected glob>"],
"mode": "strict", "outbound": ["<command prefix>"] }`; a
pattern that does not compile is refused (exit 2).

The hook reads a shell line as the shell does (change 0397): its commands,
quotes, redirects, heredocs, substitutions, pipes and the program a wrapper
starts (`sh -c`, `env`, `sudo`, `xargs`, `git -C`). So a push inside any of
them is a push, and a pattern (`sed 's/.*//'`), a commit message, the text of
a heredoc and a question about a name (`test -f .env`, `git check-ignore
.env`) are not files. It asks before a command that removes or overwrites a
folder holding the hook or the gates (`rm -rf .claude`), and before a
recursive search that would print a protected or a data file — use `git
grep`, or the `--exclude` the question names. It reads what the line says,
not what a script it starts does.

`guard.packs: ["br"]` (change 0373) adds Brazilian personal data to the
scan's warnings: a CPF and a CNPJ only when their check digits hold (an
eleven-digit order number is not a person), and a phone with `+55` or an
area code in parentheses. `guard.data` lists globs of files that hold real
records; the hook asks the person before the agent reads, searches or names
one in a command — the records would go to the model provider. `guard
profile <file>` (CSV, TSV, JSON, JSONL or text) says which fields hold which
kind of personal data, with counts and never a value (`--json`), and marks
as `unclassified` the free text no detector recognises: a name and an
address read the same as a status, so a person looks at those.

`guard fixture <file>` writes `<name>.fixture<ext>` beside it (or `--out
<path>`; `--force` replaces it) with **every value replaced** (change 0393):
recognised data by a fake of the same format that passes the same checks, a
number by another of the same length, a date by one within its column's
years, text by `<field>-<digits>`, and plain text by its shape alone.
`--keep <field,field>` copies the fields that identify nobody; personal data
recognised inside them is replaced all the same. Field names are copied: the
first row of a CSV is taken for a record, not a header, when it holds a
number, a date or personal data, and with `--no-header`; the JSON keys a
detector recognises are replaced. Read the copy once before sharing it when
the names themselves come from the data. The fakes come from a seed kept in
the clone's git directory: the same value gives the same fake in this
checkout, so joins across files hold, and a fake cannot be turned back by
trying every CPF.

The hook lets the copy through by its content, not its name: the command
records the hash of what it wrote in the git directory, and an edited copy,
or a file merely named `.fixture.`, is a data file again. `guard fixture
<copy> --trust` records one written elsewhere, such as a teammate's
committed copy; it runs only in an interactive terminal, because it is a
person's word that no real record is in it.

```
doctrina guard profile data/clients.csv
doctrina guard fixture data/clients.csv --keep state,plan   # data/clients.fixture.csv
```

## `doctrina verify`

Run the project-declared build/verify checks — the real "does the code
work" gate, distinct from the structural `validate` and never run by the
pre-commit hook.

```
doctrina verify
doctrina verify --init
doctrina verify --list
doctrina verify --signoff "chronicle=reads well, approved"
```

Checks live in `.doctrina/verify.json`. `--init` writes the build and
test commands the code inventory finds in the project's manifests — the
`typecheck`, `lint`, `test` and `build` scripts of a `package.json`,
`pytest`, `go test ./...`, `cargo test` — for you to confirm, or a
fail-closed example when it finds none. In a repository with no code at
all — a QA or product reference — it declares a gate over the specs
themselves (`doctrina validate`, `doctrina clarify --all`), so a change can
be closed honestly. A check with `"type": "manual"` is
the qualitative gate (ADR 0012): judged by a human/eval and recorded as a
sign-off, not run as a command.

```
{
  "checks": [
    { "name": "typecheck", "run": "tsc --noEmit" },
    { "name": "test",      "run": "npm test" },
    { "name": "build",     "run": "npm run build" },
    { "name": "chronicle", "type": "manual", "rubric": "is the chronicle enjoyable to read?",
      "paths": ["src/chronicle/"] }
  ]
}
```

Each `run` executes in order through the shell with output streamed;
`verify` exits non-zero if any command check fails. With no config it exits
1 and points at `--init`. An optional per-check `cwd` (relative to the
project root) targets a sub-package in a monorepo. A manual check passes
once signed off and is reported *pending* otherwise — non-blocking by
default, failing only under `--strict`. Sign-offs live in
`.doctrina/verify.signoffs.json`. Under `--json` every check is teed, so
the envelope's `stdout`/`stderr` carry what the checks printed — carriage
returns stripped — and standard output stays pure JSON.

### A manual sign-off expires

A signature is a statement about code at a moment. When that code moves,
the statement stops being evidence and becomes history — so a sign-off
records the commit it was made at, and the `paths` the check declares it
covers (**declared, never inferred**, like everything else in
`verify.json`). `verify` compares the two against the working tree and
reports one of four states:

| State | Meaning | Passes? |
|-------|---------|---------|
| **fresh** | signed, and nothing it covers has moved since | yes |
| **expired** | a covered path changed after the signature | no |
| **unverifiable** | no commit recorded, no `paths` declared, or not a git repository — so "has it moved?" has no answer | no |
| **pending** | never signed off | no |

Only *fresh* passes. The other three are **non-blocking by default and
fail under `--strict`** — the rule `pending` always followed, kept as one
rule rather than two. Both committed changes and uncommitted working-tree
edits count, because a signature is about the code as it stands.

A signature made before this existed carries no commit, so it is reported
as **unverifiable**: not trusted, and not called expired either, because
nobody knows that it is. One re-signature clears it, and `verify
--signoff` warns at signing time when a check declares no `paths` — an
unanchored signature is one nothing can hold to the code.

`status` (every view), `prime`, `handoff` and `doctor` all distinguish
executed proof from signed proof, so a green total cannot hide how much of
it was a human's word.

### Where a check runs, and where a proof runs

A check may declare `"on": "windows"` (or a list of `windows`, `linux`,
`macos`): it runs only there, and elsewhere `verify` lists it as **not run
here** — its summary names every such check — instead of passing it in
silence. `"needs": ["AEGIS_POSTGRES_URL"]` names the environment its tests
need: without it the check **fails**, because a suite that skips itself
when its service is missing exits 0 and proves nothing (ADR 0038).

A criterion's citation says the same: "verified by `tests/fw.rs` (on
windows)" or "(needs AEGIS_POSTGRES_URL)". Coverage keeps it covered — the
CI that runs it is the proof — and says, on a machine that cannot run it,
that it was not run here. A cited file that git ignores is refused under
`--strict`: no commit carries it, so CI never runs it.

### What a check proves

A check may declare `"capabilities": ["db", "api"]`, the capabilities whose
behaviour it proves. `doctrina close` runs it only when its change touches
one of them, or a capability whose `Depends on` names one, and lists the
others as **not this change's**: a change to an AI capability no longer
needs the database the E2E suite needs (ADR 0040). A check with no
`"capabilities"` runs for every change, and a plain `doctrina verify` runs
every check; `--only <cap>[,<cap>]` runs the close's cut by hand. A name
with no spec is refused, since a typo would skip the check for good.

### Output expectations — fail-closed on a run that did nothing

An exit code answers "did the runner crash", never "did the runner run
anything". A suite whose filter matched no cases prints `0 scenarios` and
exits 0, and every gate calls that a pass — a green job that tested
nothing. A check named like a test run (`test`, `unit-tests`, …) or
running a known runner (`npm test`, `node --test`, `pytest`, `jest`,
`vitest`, `mocha`, `go test`, `cargo test`) is read for the runners' own
words for an empty run — `# tests 0`, `0 passing`, `Ran 0 tests`,
`collected 0 items` — and fails on them. Checks run with this CLI's own
`doctrina` first on PATH, so a check calling `doctrina validate` works in a
checkout or an `npx` run. Add an `expect` block to make the run's own output
part of the verdict:

```
{
  "name": "e2e",
  "run": "behave --tags @smoke",
  "expect": {
    "fail_if_output_matches": "0 scenarios",
    "require_output_matches": "\d+ scenarios? passed"
  }
}
```

Doctrina supplies no patterns of its own and knows nothing about what the
output means — the project declares the line that proves its run was
real, so this works for any runner in any language. An expect-carrying
check still **streams**: its output is teed to the terminal as it arrives
while a copy accumulates for the match, so reading a check's output never
costs you the ability to watch it. An `expect` pattern that is not a valid
regular expression fails at **config time** with exit 2, never silently.

An `expect` guard is also what an `[orchestration]` acceptance criterion
cites as its proof — see [`doctrina coverage`](#doctrina-coverage).

**Timeouts.** A check may declare `"timeout": <seconds>`. A check still
running past it is killed with its whole process tree (the process group;
`taskkill /T` on Windows) and reported as `HANG`, with the fix — close the
server, socket or timer the test leaves open, or raise the timeout if the
check is only slow — and the next check runs; a hang fails the gate like a
failure. A timeout that is not a number above 0 is refused with exit 2
before any check runs. `verify --init` writes `"timeout": 300` on every
check it seeds: a test that leaves a server open no longer holds `verify`
and `close` open for good.

```
{ "name": "e2e", "run": "npm run e2e", "timeout": 600 }
```

| Flag | Purpose |
|------|---------|
| `--init` | Scaffold a starter `.doctrina/verify.json` (refuses to overwrite without `--force`). |
| `--list` | Print the configured checks without running them. |
| `--clean` | Lint package.json files for reproducibility footguns instead of running checks. |
| `--strict` | Fail the gate when a manual check is still pending sign-off. |
| `--reuse` | Skip the checks when the last fully green run covered byte-identical code (see below). `close` runs verify this way. |
| `--affected` | Run a check that declares `paths` only when the uncommitted work touches one of them (see below). |
| `--signoff "<name>=<note>"` | Record today's sign-off for a manual check, then exit. |
| `--force` | With `--init`, overwrite an existing config. |

**A green run is not repeated on the same code.** Every fully green run
(every check passed, no manual check pending) is remembered against a
fingerprint of the code it started from: the working tree — tracked,
untracked and edited files, `.gitignore` respected — minus `.doctrina/`,
plus `verify.json` and the CLI version. `verify --reuse`, and therefore
`close`, skips the checks when the fingerprint matches, and says so. So the
suite an agent runs by hand right before `doctrina close` is not run a
second time, and a batch close runs it once rather than once per id —
between ids only `.doctrina/` moves. `.doctrina/` is outside the
fingerprint on purpose: the close's apply and archive change it, and the
artifact tree is proven by the close's own coverage, trace, index-drift and
validate steps, which always run. Anything else that differs — one byte of
code, a new file, an edited `verify.json` — runs everything. A plain
`doctrina verify` always runs. The record lives in the git directory
(`doctrina-verify-green.json`), never in the tree; outside a git repository
nothing is remembered.

**`--affected` is the inner loop; the close is the whole suite.** A check
may declare the `paths` it covers — git pathspecs relative to the project
root, the same field a manual check's sign-off already expires on:

```json
{ "name": "test-api", "run": "npm test", "cwd": "packages/api", "paths": ["packages/api"] }
```

`verify --affected` runs such a check only when the uncommitted work —
edits against HEAD and untracked files — touches one of its paths, and
prints which checks it skipped. A check with no `paths` covers everything
and always runs; when git cannot answer, the check runs. `close` never
passes `--affected`, and an `--affected` run is never remembered for
`--reuse`: a partial run is not something a close may stand on.

## `doctrina contract new <name>` / `list` / `check` / `pin`

Own the integration/runtime surface no single capability spec owns: the
port map, the environment contract, and API/WS/event interfaces.

```
doctrina contract new system
doctrina contract check
```

`contract new` scaffolds `.doctrina/contracts/<name>.md` (Ports,
Environment, **Wiring**, **Selectors**, **Budgets**, Interfaces,
References) and indexes it; it refuses an existing contract unless
`--force` is given. `contract check` verifies the mechanically checkable
parts.

**Structure:**

- **Port collisions** — two services claiming the same port is an error.
- **Environment drift** — a variable declared in the contract but absent
  from `.env.example` is a warning.
- **Referenced specs** — every `specs/<capability>` reference must exist
  (error otherwise).
- **Pins** — every file pinned under `## Pins` still has the sha256 it was
  pinned with: one that changed is CT04 and one that is gone is CT05, both
  errors. `contract pin <name> <file>...` records them — a path relative to
  the project, so the API description of a sibling repository is
  `../api/openapi.yaml` — and pinning again replaces the line once the new
  version was reviewed.

**Runtime** — the declaration held to the implementation. Doctrina learns
no CI system, test runner or language: every check below reads a glob,
pattern or origin the *contract* declares.

| Code | What fails |
|------|------------|
| `RT01` | A variable declared with origin `vars`/`secrets` that no `env:` block in the named workflow exports. The value exists in CI and never reaches the process — the whole "I set the secret and nothing happened" class. |
| `RT02` | The workflow reads it from a different origin, or under a different name, than the contract declares. Exporting under a different name is routine — npm reads its credential from `NODE_AUTH_TOKEN` whatever your secret is called — so declare the source in the Origin cell as `<origin>:<source>` (e.g. `secrets:NPM_TOKEN`). RT02 then stays silent while the two agree and warns the moment either side moves. A bare origin keeps warning on any rename, which is the right default. An **origin** mismatch stays an error either way: that one is never intentional. |
| `RT03` | Its consumer gives it a default that only applies when the variable is **absent**. CI injects the empty *string*, which is present, so `getenv(NAME, default)` never returns the default. A textual lint, and the finding says so. |
| `RT04` | A declared `Values` enum that `.env.example` violates (error), or that the consumer never mentions (warning — an enum nothing validates). |
| `RT05` | A declared selector matching zero targets. A run dispatched on it executes 0 cases and still exits 0. Names the near-miss when only the separator differs (`smoke-test` vs `smoke_test`). |

A contract with no Wiring or Selectors rows is reported as **unchecked**,
not as passing: silence is not proof. The summary line says so too — it
names how many of the contracts went unchecked, and the word *consistent*
appears only when there was something to check. It is the summary that
survives in a CI log, so it is held to the same standard as the per-contract
line.

`--json` answers with a payload rather than captured prose: `contracts`,
`checked`, `unchecked`, `declared_rows`, `findings` and a `verdict` of
`consistent` / `unchecked` / `failed`. Branch on `verdict` — `ok` and
`exit_code` are 0 for an undeclared surface by design, so they cannot tell
"verified" from "never declared" on their own.

Exits 1 on errors, 0 on warnings only.

## `doctrina index rebuild`

Regenerate `.doctrina/index.json` from the artifacts on disk.

```
doctrina index rebuild [--check] [--staged]
```

The files are the source of truth; the index is a derived artifact.
The rebuild reads spec headers (`Status:`, `Version:`,
`Last updated:`), ADR headers, change proposals, archive folder
names, and skill frontmatter. Fields with no on-disk source —
project name, `framework_version`, product metadata — are carried
over from the existing index.

With `--check` the command writes nothing, prints a drift summary
per artifact category, and exits 1 when the index no longer
matches the tree. Wire it into CI next to `validate`.

**The skills, where the agents look for skills.** Every rebuild also
exports `.doctrina/skills/` as `SKILL.md` folders — the format the agents
now share — to `.agents/skills/<name>/` (Cursor and Codex discover it) and,
with the `claude` adapter installed, `.claude/skills/<name>/`. The skill's
`when:` goes into the exported `description`, because the agent decides
from the description alone. A field review found an editor's skill
catalogue that never listed `.doctrina/skills/`, so a matching skill fired
only when the request named its file. `.doctrina/skills/` stays the one
source: each export is marked as generated, an export whose skill is gone
is removed, and a folder you put there yourself is never touched. Under
`--check` a stale export is a note, not a failure. `upgrade --write` and
`adapter add` export too.

`--check --staged` asks the same question of the **commit** instead of
the disk: every artifact the staged index names must be in the commit,
and every staged artifact must be in the index. The index is derived
from the whole tree, so it cannot describe a subset of one — stage part
of `.doctrina/` and the index riding along names folders the commit does
not carry, while every other gate reads the working tree, where those
folders are still present. The installed pre-commit hook runs it. It
writes nothing (without `--check` it is a usage error) and exits 0 when
nothing relevant is staged, or outside a git repository.

## `doctrina index merge <base> <ours> <theirs>`

The merge driver git runs for `.doctrina/index.json`, once `doctrina hooks
install` has set it up. It is not a command to type.

```
# .git/config, written by `doctrina hooks install`
[merge "doctrina-index"]
    driver = node "/path/to/doctrina-cli/src/index.js" index merge %O %A %B
```

The index is merged as what it is — lists of artifacts. An entry one branch
added is added, one a branch removed is removed, and where both branches
changed the same field the newer value wins: the later version, the later
date, the newer `framework_version`. The result is written over `<ours>`
with exit `0`, which is how a driver tells git there is nothing to resolve.
A side that is not JSON exits `1` and is left for git to report. What the
driver cannot know — a header edited on both branches — the tree still
decides: `doctrina index rebuild` derives the index from the files, and the
commit hook runs it.

## `doctrina next`

Print the recommended next workflow actions, in priority order.

**At a workspace root** it lists the workspace's next actions — re-link a
missing repository, absorb a pending one, route a delivery, open its
change in each repository, hand the next card, close a change whose tasks
are ticked, clear the delivery's record with the command that clears it
(`delivery tick` for the Release claims), close the delivery, or open one
— and never names `init` there, which would create a project inside the
workspace. It prints the first ten, in the order that unblocks most, and
counts the rest; `--json` carries every one.

```
doctrina next [--json] [--run]
```

Inspects the tree and reports: runtime declarations that no longer hold
(first — a broken wiring is why the last run lied), index drift (next: it
is a `validate` error that blocks the close, one runnable command fixes
it, and everything below reads the index), open changes
(missing proposal, unchecked tasks, deltas ready to apply,
applied-but-unarchived), ADRs still in `proposed` status, accepted ADRs
with nothing proving them yet (suggesting `decision land`), a one-time
skill-capture nudge when no skill exists and an archived change is
fix-shaped (ADR 0011).

For an applied-but-unarchived change it names what that close will refuse
before you run it: the unchecked boxes the archive needs, and the criteria
the change writes with no proof that its coverage step stops at, with the
spec file to edit. While any remains, that close is not `runnable`, so
`next --run` does not run it into the same wall.

On a project that declares no capability yet it names the bootstrap door —
`doctrina intake` for a green field, `doctrina work --from-diff` to backfill
from existing code — because that is the one moment a new agent most needs it
and the one moment nothing else has anything to say.

It also recommends over the **gate** signals `doctrina doctor` reports —
acceptance criteria that are uncovered or cite evidence missing on disk,
product intent no spec realizes, an undeclared build gate, an `active` spec
whose `Implementation:` is still a bare `planned` — from the same collection
the read-only views render, so a recommendation can never contradict the row
it came from. Those signals measure capabilities, so they stay quiet until
one exists: a freshly initialised project is pointed at `intake`, not asked
to write criteria for capabilities it has not named. When nothing is open
and every gate is satisfied, it says so and points at `intake` / `work`.

Read-only without `--run`, and always exits 0 then. Intended for agents
and humans resuming work without re-reading the whole tree.

### Actions are records, not prose

`--json` emits `{ actions }` where each action is:

```json
{
  "id": "change-archive-pending",
  "command": "close",
  "args": ["0031-fix-parser"],
  "why": "applied but not archived",
  "gate": "archive",
  "severity": "blocking",
  "runnable": true,
  "text": "doctrina close 0031-fix-parser — applied but not archived"
}
```

Branch on `command` and `args` — a consumer re-issues the operation
without parsing English. `text` is the same line the terminal prints,
built from those fields, so the sentence and the record cannot drift.
`id` names the KIND of action, not the instance, so it is stable to
match on.

> **Payload change.** Before this, `actions` was an array of strings.
> A consumer that printed them still works via `actions[i].text`; one
> that concatenated the array directly must be updated.

### `--run`

Executes the first **runnable** action in-process and stops — one
action, not the queue, because the list is recomputed from the tree
after every change to it. Exits with that command's own code.

An action is runnable only when running it unattended is both safe and
the whole of what the action asks for. Anything that needs a person to
*decide* is never runnable, however mechanical its edit would be:

| Action | Runnable | Why |
|---|---|---|
| `index rebuild`, `triage`, `intake`, `analyze` | yes | mechanical and idempotent |
| `change apply`, `change archive` | yes | gated in their own right |
| accept an ADR | **no** | that is the decision, not a header edit |
| complete a task | **no** | ticking the box is not doing the work |
| write a proposal, capture a skill | **no** | authorship |

With nothing runnable, `--run` names the action that needs a person and
exits 0 — refusing is not a failure. Use `doctrina close` when you want
a whole sequence run for you.

## `doctrina status`

One-glance project health dashboard (ADR 0012).

**At a workspace root** it prints the workspace at a glance — projects
ready, pending and missing, open changes, deliveries open and closed,
tools — and the first next action; `--json` carries the same fields.

```
doctrina status
```

Prints the gate signals (index drift, framework stamp, coverage %, trace
anchors, whether verify is configured) and the artifact counts (specs by
implementation state, open changes, decisions, skills). Read-only; always
exits 0. It is a fast summary, not the authoritative gate — `doctrina
validate` / `verify` are. A natural session-start command for the agent
(`doctrina prime` is the richer session primer).

| Flag | Purpose |
|------|---------|
| `--view <name>` | Render a different shape of the same snapshot: `dashboard` (default), `prime`, `handoff`, `report` (the period digest, including the lane mix — archived changes counted by the lane recorded in their proposal, "unknown" only for one that recorded none), `rules` (the standing rules), or `agent-changelog` (a draft of the AGENTS.md "What changed" block). |
| `--since <days>` | With `--view report`: the window (default 7). With `--view agent-changelog`: the window (default: since the last tag). |
| `--json` | Emit the snapshot as JSON (stable shape for agents and CI). The envelope does not change with `--view` — it is a machine contract. |

**One collector, four views.** `status`, `prime`, `handoff` and the
period digest are four shapes of *one* collection of the tree
(`packages/doctrina-cli/src/lib/snapshot.js`), rendered by pure functions
in `lib/views.js`. Before this, they were four commands that each
re-traversed the tree and imported collectors out of each other's
modules — which is how four surfaces end up able to report different
numbers for the same repository. `prime` and `handoff` remain their own
commands (they are what AGENTS.md tells an agent to run) and render
exactly the bytes `status --view <name>` does, as the deprecated
`report` does for `--view report`; a test asserts the
byte-identity, and another forbids a command module from importing a
binding out of a sibling command module ever again.

## `doctrina close <id...>`

Run the whole closing sequence for a change in one pass (ADR 0012).

```
doctrina close 0001-add-login
doctrina close 0001-add-login --force
doctrina close 0099-nao-existe        # exit 2 before any step: a reference that does not resolve
doctrina close ../../elsewhere        # exit 2: a change is a folder name, never a path
doctrina close 0001-add-login 0002-rate-limit 0003-audit
```

Drives structure → **ADR checkpoint** (advisory: the accepted ADRs whose
text cites the touched capabilities, with the amend commands — the
playbook's "record an ADR" step used to be skippable in silence) →
**review** (advisory) → `change apply` → **runtime** → implementation
(advisory) → verify → `coverage --strict` → trace → **docs** →
`change archive` → **index drift** → validate → **skills** (advisory, once
per run: a fix-shaped change just closed is named with its `skill new`
command while the lesson is fresh; every older candidate is one count line
pointing at `skill suggest` — the full listing after every close was the
same list, close after close),
stopping at the first failure with the exact command to rerun. The
coverage gate is **scoped to the capabilities the change's deltas touch**
(`--only` under the hood), so a deliberately deferred spec elsewhere in
the tree cannot block an unrelated close; a change with no deltas gates
on the whole tree. verify runs with `--reuse`, so a green run on
byte-identical code — the one the agent just ran, or the previous id of a
batch — is not repeated; it is skipped (with a note) when no `verify.json`
is declared; trace and both advisories never block. A driver over the
existing commands — it adds one check of its own, the docs gate — so
the agent makes one call instead of nine.

**The other open changes, said where someone is looking.** After the
sequence — whatever its outcome — the close lists the OTHER open changes:
one that looks finished (applied, or every task ticked) and was never
closed gets a line with its `doctrina close <id>`, one open
7 days or more gets a line with its age, and the rest are a count. A field
review of 0.17 found a change shipped and left open with no later close
mentioning it. `prime` shows the same age, and `next` points an applied
change at `doctrina close <id>` — never at `change archive`, the one path
past verify, coverage and the docs gate. A step after the archive (validate,
index drift) that stops the close names the archived path and that step to
rerun, not a second close: the change is no longer open.

**The sentence for the human.** `work` ends with `Tell the human: opened
change <id> — "<title>" (.doctrina/changes/<id>/)` and `close` with `Tell
the human: change <id> is closed — archived at
.doctrina/changes/archive/<date>-<id>/`; the agent repeats them. `prime`
lists the changes closed in the last 7 days with their archive paths, and
the per-prompt pulse names the last one. A field review found the change
living only in the terminal, and then archived out of every default read:
the person who asked for the work later asked for "the doctrina work" of
two changes already closed.

**The closing line claims only what ran.** Each word maps to a step —
`verify` → verified, `archive` → archived, `validate` → validated — and a
skipped step loses its word and is named instead. The line used to be a
fixed string, so a close whose step 7 had just printed `skip   no
`.doctrina/verify.json`` still reported the change as *verified*: the one
sentence a human reads before approving, claiming a gate that had not run.
For the same reason a step with nothing to check says so rather than
reporting conformance — "every touched spec's Implementation header
matches" over zero specs is vacuously true — and a step that did check
says how much.

Inside a close, the final `validate` prints the warnings of the specs the
change touches and one line counting the others — carried, not this
change's; `doctrina validate` alone still lists every one (change 0388).

*verified* names the verify step, never a proof (change 0375): the line
also says how many criteria the change writes are proven — `0 of 3
criteria this change writes are proven; 3 deferred` on a spec that declares
its gap — and the box the close ticks after coverage says `coverage passed
with 0 of 3 criteria proven` instead of `coverage passed`.

**The runtime gate.** The RT01-RT05 checks `doctrina contract check`
renders, run here as a step: a variable a contract declares under
`vars`/`secrets` that the named workflow does not export, a consumer
default an empty CI value never triggers, a declared enum nothing
validates, a selector that matches zero targets and still exits 0. It
runs after `apply`, because the deltas just merged are what may have
moved the surface the contract describes. Severity decides the level: an
**error blocks** the close (rerun with `doctrina contract check`), a
**warning is reported** and the close continues. A project with no
contracts prints one line and passes; contracts that declare no
`Wiring`/`Selectors` rows are reported **UNCHECKED**, never as passing —
silence is the absence of a declaration, not proof that the wiring holds.
No check is duplicated: `close`, `contract check`, `validate --runtime`,
`triage` and `doctor` all render the same findings from the same source.

**The docs gate.** A change that alters a documented surface — a
command, a flag, an exit code — closes only when documentation moved
with it. A docs phase scheduled *after* the work never happens, so the
requirement sits inside the close. Detection is deterministic on both
sides: the surface signals are read from the change's own proposal and
deltas (with the scaffold's boilerplate subtracted, so the template's
own command references are not mistaken for authored intent), and
whether docs moved is read from git — the working tree plus this
branch's commits against the default branch.

Doctrina's own command names (`doctrina verify`, `doctrina close`, …) are
a surface only in Doctrina's own repository (ADR 0036). In a project that
uses Doctrina they name a tool, so they signal nothing there; what that
project declares in its contracts — ports, environment, wiring, selectors,
interfaces — is its surface. When the gate refuses, it names the file and
line of each command it read.

**Citing a command is not changing it.** Two exclusions keep the gate off
the natural way of writing a proposal. A change on the **chore** lane
produces no surface signal at all: the lane is the author's recorded
statement that no behaviour changes and no spec moves, and `analyze`
already reads it that way. And the proposal's `## Verification` section is
skipped, because it answers "how will you know this landed" — the commands
it names are the ones you will RUN, which is why the template's own
checklist was already subtracted. Without these, a change that only
reorganised headings was refused for the two commands its proposal cited
to describe the finding, and had to close with `--force`.

Those two cover the common cases and not the general one. A proposal
explains, and explaining names things: "`coverage` no longer knows this
test exists" describes an effect, and a `## Scope boundaries` line saying
"does not touch `verify`" describes an *absence* — both read to the gate
exactly like a change that alters the command. Three closes in one session
were forced for that reason, and a gate that is routinely forced stops
being a gate: the ledger fills with gaps that were never gaps, and a real
one stops standing out.

No smarter extraction settles it, because the difference is semantic and
ADR 0005 keeps semantics out of a deterministic gate. So the author says
so, on the record, in the grammar the tree already uses for `Realizes:`:

```
- **Documented surface:** n/a — names two commands to explain an effect; alters neither
```

`none` reads the same as `n/a`. A **bare** `n/a` does not silence
anything: a reason is required, exactly as it is for `Realizes: n/a —
<why>` and for the deferral `coverage` honours. Nor does a declaration
inside an **HTML comment** — annotation is not something a person wrote,
which is the same rule the gate applies to everything else it reads, and
what lets the proposal template carry a commented example of the header
without disarming itself. The header is a declaration in the proposal,
visible in the diff and in `review` — not a switch that turns the gate off.

The refusal names both remedies, so neither has to be remembered:

<!-- illustrative -->

```
error: this change alters a documented surface but no docs/ or README change accompanies it:
  - commands: coverage
hint: document it in docs/en/, docs/pt/ — whichever this change belongs in.
      if the names above are only MENTIONED, say so on the record: add
      `- **Documented surface:** n/a — <why>` to the proposal.
      or pass --force to close anyway (records the gap).
```

In a project that documents nowhere yet — no README, no `docs/` — the hint
names the file to create (`README.md`, with a section such as
`## Configuration` for an environment variable), the card line to add it to,
and the `n/a — <why>` declaration for a surface only the code reads
(change 0385).

**What counts as surface is yours to declare.** The gate reads the names
your `.doctrina/contracts/` state — the Ports, Environment, Wiring and
Selectors tables and the `Interfaces` section — so a command, an endpoint,
an environment variable or a config key *your* project publishes is
surface, the same way ADR 0023 makes the runtime declared rather than
inferred. Surface a change is *adding* is not in the contract yet, so that
is matched by shape instead: a route, an HTTP method in front of one, an
environment-variable identifier, a `--flag`, an exit code. An UPPER_SNAKE
name counts as a variable only when something marks it as one — read the
way code reads one (`process.env.X`, `$X`, `X=`, `getenv("X")`), on a line
about the environment, with a configuration suffix (`_URL`, `_TOKEN`,
`_PORT`…), or in the project's `.env.example` — so an error code or a
constant the change cites is not surface. A project with
no contract falls back to Doctrina's own command catalog and behaves
exactly as it did. Outside a git repository
the gate cannot see what moved and stays silent rather than accusing.
When it refuses, the hint names the documentation locations *your* project
has — the subdirectories under `docs/`, the READMEs it ships, or simply "a
README" when it documents nowhere yet — never a path or a procedure that
exists only in Doctrina's own repository. `--force` closes anyway and
records the gap in the ledger, exactly as `change archive --force` does.

Multiple ids close in sequence, each independently; the exit code is
the worst per-id result. Preview what close would refuse with
`doctrina change check <id>`.

| Flag | Purpose |
|------|---------|
| `--force` | Pass through to `change archive` (archive even if verification is incomplete), and close past a failing task, a write outside a blocking scope and a failed docs gate — each recorded in the ledger and the dossier. |
| `--reason "<why>"` | With `--force`, in an interactive terminal: go past a person's decision and record the exception. |

**What `--force` does not waive** (ADR 0046, change 0394). Four points are a
person's decision, not a check: the approval of a `Risk: high` plan, its
adversarial review, a finding whose reproduction fails, and a task stopped
after repeated failures. `close`, `change archive` and `change apply` (for the
approval) refuse them with or without `--force`. The way through is the command
that records the decision — `doctrina change approve`, the review, `doctrina
change unblock` — or an exception: `--force --reason "<why>"`, typed in an
interactive terminal. The exception is kept in the change's `receipts.json`,
holds only for the plan it was given on, and is named in the ledger and in the
dossier, which says *no valid approval* when there was none. The agent hook
denies an agent's own `--force --reason`, and asks before it writes
`receipts.json`. Archiving by hand also refuses while the review's
reproductions have not run; `doctrina close` runs them.


**The dossier** (change 0369). A close that archives writes `dossier.md`
and `dossier.json` beside the archived change, gathered from what the
change already recorded: the requirements it changed, each proven
criterion with its test, how each task was proven (the command and its
runs, a declaration, or someone's word), the scope and each exception with
its reason, the approval of a high-risk plan, the stops lifted and why,
and the cost — or "not measured". The Markdown is for the pull request,
the JSON for an audit; `doctrina delivery status` names each archived
change's dossier.

## `doctrina why <capability>`

Explain a capability's provenance chain (ADR 0012).

```
doctrina why event-sourcing
doctrina why SC1
```

Forward (a capability name): assembles into one read the product intent
it `Realizes:` (the `[SC1]` anchors with their product.md text), the
capability's purpose and status, the acceptance criteria that prove it
(with cited evidence, read across continuation lines), the accepted ADRs
that name it, and a History section listing the archived changes that
built it (from the index ledger).

Reverse (an anchor like `SC1`): the anchor's product.md text, the
capabilities that realize it — each with status, implementation state,
and proof ratio — and the archived changes behind them. Answers "who
delivers this promise?".

Read-only in both directions.

## `doctrina watch`

Keep the project in sync and the agent oriented continuously (ADR 0012).

```
doctrina watch
doctrina watch --once
```

Watches the `.doctrina/` tree and, on every change, runs `validate --fix`
(heal drift, migrate the stamp) and reprints `doctrina next`. Debounced;
ignores the `index.json` the fix rewrites. Runs until interrupted (Ctrl-C);
`--once` runs a single pass and exits (the scriptable/testable form).

## `doctrina metrics`

Derive adoption metrics from **local git history**. No network
calls; nothing leaves the repository. At a workspace root it counts the
deliveries, points at `delivery list` for their lead time, and prints the
`metrics` line for each repository.

**First-run states.** A repository with no commits, or a directory that is
not a repository, is a valid state and not a failure: `metrics` reports
"nothing to measure yet" and exits `0`. The same holds for `status --view
report`, `review`, and `skill suggest`. Only git being absent from the machine is an
environment error (exit `4`). `context --diff` still fails when it cannot
compute a diff, but names the condition rather than leaking git plumbing.

```
doctrina metrics [--since <days|date>] [--save]
```

**Workflow adherence.** Next to the rework proxies, `metrics` reports the
share of **code commits that carried a change** — touched
`.doctrina/changes/` or named one in the subject ("Change 0212", an id like
`0212-x`); commits touching only `.doctrina/`, agent configuration or prose
are not code. It is the number that says whether an agent follows the cycle
without being asked, which a field review found it did not. `--save` keeps
it in the snapshot and `--trend` follows it. With the usage log on,
`metrics --commands` adds `context`, `close` and `prime` runs per `work`.

| Flag | Default | Purpose |
|------|---------|---------|
| `--since <n\|date>` | `90` | Window: a day count, a calendar date (`2026-01-01`) or `"<n> <unit>s ago"` (`"3 months ago"`). Anything else exits `2`: git reads any text as a date (`abc` as now), so a typo would measure the wrong window. |
| `--save` | off | Write `.doctrina/metrics/YYYY-MM-DD.json` and print deltas against the most recent prior snapshot. |

Reports commit count, revert count and rate, Conventional-Commit
`fix` share, top-churn files, and a 21-day re-edit rate — the share
of commits touching a file edited in the prior 21 days. The re-edit
rate is a *proxy* for rework: iterative work also counts, so
compare trends between snapshots rather than absolute values.

This is the tooling half of the empirical A/B protocol in
[validation.md](validation.md): snapshot before adopting Doctrina,
snapshot monthly after, compare.


**Cost per proven criterion** (change 0364, ADR 0044). `doctrina metrics
--cost` reports tokens per change, per task accepted at its first run (from
the receipts) and per *proven* criterion — the ones the change's deltas
write or cite as `[verified]` — grouped by lane. Two local sources feed
it: the agent result events the console receives, kept when
`.doctrina/config.json` sets `"cost": "record"`, and an agent session log
you name with `--session <file>` (Claude Code's JSONL transcripts), whose
turns are charged to the change the latest `doctrina` command named;
`--record` keeps that file's totals (recording it again replaces them).
The ledger is `doctrina-cost.jsonl` in the git directory: token counts,
the model and the change id, never a request or an answer. A change with
no data is "not measured", never zero; nothing leaves the machine.

```
doctrina metrics --cost
doctrina metrics --cost --session ~/.claude/projects/<project>/<session>.jsonl --record
```


**Recurring failures become locks** (change 0367). Every failed task
Verify and every close that stops is logged in the git directory under a
signature — the text with change ids, paths, numbers and quoted values
taken out. `doctrina metrics --failures` groups them; one that stopped two
changes or more is *recurring*, and `doctrina next` names it with the
strongest fix that fits, in order: a test that fails on it, a verify
check, a forbidden-pattern rule in `.doctrina/rules.json`, a skill. A
person settles it on the record — `--resolve <key> --by
test:<path>|check:<name>|rule:<id>|skill:<name>`, or `--skip "<why>"` — in
`.doctrina/recurring.json`, which is versioned, so each one is settled
once for the whole team. A test does not depend on a model paying
attention; a memory of lessons would (ADR 0003 still defers one).

```
doctrina metrics --failures
doctrina metrics --failures --resolve f2 --by test:test/cart-undefined.test.js
```

## `doctrina context [<capability>]`

Print the exact context pack for a task, in the documented read
order.

**At a workspace root**, where no single spec tree exists, it ranks the
registered projects against `--for` and prints, for each, the command that
reads its pack inside the repository.

```
doctrina context billing --for "expire the session token" --concat
doctrina context billing --concat
doctrina context billing --full --concat
```

**Lean by default.** `AGENTS.md` is not repeated — every agent the pack
is for loads it already. An accepted ADR is a **digest**: its title and
the opening of its Decision, with `doctrina show NNNN` for the rest. With
`--for "<task>"` the task's spec, and the specs it depends on, are
**sliced**: the headers, the Purpose, and the requirements and criteria
the task matches best, each gap named in place (`… 3 not matching the
task`) and a footer saying how many were kept. The change in focus, and
each parked one, are read without their HTML comments — the authoring instructions every
proposal, tasks and delta template carries — and an ADDED delta in it,
which is a whole new spec, is sliced like one. `--full` restores every text
whole. A field review found agents skipping `context` for `prime`;
measured here, `context gates --concat` was ~40k tokens and `--for` cut
nothing below the budget. The same task's pack is now ~5k.

The pack is: (`AGENTS.md` with `--full`) → `.doctrina/product.md` → the capability
spec (when given — otherwise every active spec, so the current truth
is never absent) → open changes → ADRs with status `accepted` —
each with its line count, plus the total. Skills are listed
separately as name + description only: they are on-demand by
design, the body loads only when the task matches. The change
archive and non-accepted ADRs are excluded.

Every file carries a token estimate (chars/4, line endings counted as
one character on every OS), and the pack is
**assembled to fit a token budget** rather than merely measured
against one (ADR 0022). The budget resolves as `--budget` >
`config.context_budget` in `index.json` > `15000`.

Over budget, artifacts degrade before any is dropped, least
relevant first: an accepted ADR to title + its decision in one
sentence, an unnamed capability's spec to title + purpose. Every
degradation and omission is named in the report. The core — root
rules, product truth, the named capability's spec, open changes —
is never degraded and never dropped; when it alone exceeds the
budget the command says so and exits 1.

Naming a capability also excludes the ADRs scoped away from it. An
ADR with no `- **Scope:**` header is global and appears in every
pack; see [`doctrina decision scope`](#doctrina-decision-scope-number).

| Flag | Purpose |
|------|---------|
| `--for "<task>"` | Rank the pack by relevance to a task description, so what survives the budget is what the task is about. Ranking is term coverage then density, never document length. It reads the **shared lexicon** (`packages/doctrina-cli/src/lib/lexicon.js`), the same one `doctrina work` ranks a prompt with — the two cannot disagree about which capability a task is about, which matters because the work playbook tells the agent to run them back to back. The lexicon folds accents (a Portuguese prompt matches an ASCII spec) and drops the verbs every prompt carries — "add", "new", "create", "implementar" — alongside the grammar, since none of them says anything about *which* capability. |
| `--concat` | Print the file contents with path separators instead of the list — ready to hand to an agent. The budget verdict goes to stderr, keeping stdout pure. Degraded artifacts print as title + summary + a pointer to the full text. |
| `--budget <n>` | Token ceiling for this call, overriding the project's `config.context_budget`. |
| `--diff <ref>` | Scope the stable artifacts (AGENTS.md, product.md, specs, ADRs) to those changed since the git ref; open changes are always included. The resume-session read. |

With no capability and no `--for` there is nothing to retrieve on,
so the pack degrades to an orientation index: every capability by
title and purpose, every decision by title and summary. Naming a
capability is how you ask for its truth in full.

A capability the tree does not know — no spec on disk, and no open
change staging a delta for it — is a typo, not a pack: the command
names it, suggests the near miss, and exits 2 rather than printing a
global pack under a scoped heading. A capability an open change is
staging counts as known, because writing that spec is exactly when
you need the read.

This is the read-order section of AGENTS.md turned into tooling:
selection over dumping. Read-only; exits 0, 1 when the pack's core
alone cannot meet the budget, or 2 when the named capability does
not exist.


**The budget that fails** (change 0362). `doctrina context --check`
measures four scenarios — what a session opens with (`prime --hook
claude`), the files an agent loads every turn (`AGENTS.md`, `CLAUDE.md`),
the largest task card of an open change, and the largest capability pack —
each against `"context_limits"` in `.doctrina/config.json`, and exits `1`
over one. `--write` sets a missing limit at the measured size + 10% and
lowers one the use has fallen under; it never raises one, nor lowers one a
person raised. `--raise <scenario>=<n> --reason "<why>"` is the only way
up, with the reason kept beside the limit. This repository runs it in
`verify` as the `context-budget` check.

```
doctrina context --check
doctrina context --check --write
doctrina context --check --raise pack=48000 --reason "the receipts spec joined the gates pack"
```

## `doctrina search <term> [...]`

Case-insensitive search across the artifact tree, grouped by
category.

```
doctrina search saml login
doctrina search quota --archive
```

Every term must match on the same line (AND). Categories: specs,
decisions, changes, skills, product, AGENTS.md. The change archive
is excluded unless `--archive` is passed. Read-only — answers "where
is X decided?" without knowing the tree layout. Finding nothing is an
answer, not a refusal: the command says so and exits 0, like every
other view.

## `doctrina prime`

The session primer: the ~40-line read that orients an agent at the
start of a session.

```
doctrina prime
```

Prints, in one read: the gate digest (index state, coverage %, trace
anchors, verify checks), the artifact counts, the standing rules
(accepted ADR titles + non-goal count), every open change with its
task progress, and the top next actions. It sits between `status`
(numbers only) and `context --concat` (everything): enough to act,
cheap enough to run every session. Read-only; always exits 0.

| Flag | Purpose |
|------|---------|
| (default) | Ends with the read for the work in hand, as a command to copy: `Read for <id>: doctrina context <cap> --for "<title>" --concat` for the first open change with a delta — the cut pack, not a generic "read deeper". |
| `--pulse` | One factual line for a per-prompt agent hook: the open change(s) with their ids, or that a request changing behaviour is opened as a change with `doctrina work`. Reads only the open changes, so it is cheap enough to run before every prompt. |
| `--hook claude\|cursor` | The primer plus the pulse, in the format the agent's session-start hook reads: plain text for Claude Code, `{"additional_context": …}` for Cursor; cut at 9,000 characters (Claude keeps 10,000). Installed by `doctrina adapter add claude\|cursor`. |
| `--rules` | Print the standing rules in FULL instead of the primer: every accepted ADR and every declared non-goal. The Spec Kit `constitution.md` analogue, derived rather than authored: to change a principle, supersede the ADR; to change a non-goal, edit `product.md`. (Until 0.17.0 this was also a command of its own, since removed.) |

**Inside Cursor.** Cursor also runs the hooks `.claude/settings.json`
declares (its third-party import, on by default) and sets `CURSOR_VERSION`
and `CURSOR_PROJECT_DIR` for every hook. When both are set, the Claude
adapter's hooks answer in Cursor's terms: `--hook claude` prints nothing
where the folder's `.cursor/hooks.json` already primes the session, and the
`additional_context` JSON where it does not; `--pulse` answers
`beforeSubmitPrompt` with `{"continue": true}`; and the Claude-format
`workspace guard`, with no opinion, answers the allow Cursor translates
instead of nothing, since `preToolUse` blocks on an answer that is not JSON.

The primer keeps a fixed size on purpose — it is read at the start of
every session — so the full non-goal text lives behind `--rules`
rather than in the primer itself. A non-goal may be a bullet or a
paragraph, a blank line separates one from the next, and the template's
instructional comment is never read as a declared non-goal.


**Precedence** (change 0365, ADR 0045). `prime --rules` also prints the
order that decides a conflict between rules, highest first: protection of
data and secrets, accepted decisions, the capability specs, the change's
scope, skills, the agent's own preference. A request that contradicts an
accepted decision stops and proposes superseding it; a conflict between
two rules of the same level stops too. Every task card carries the order
in one line.

## `doctrina show <ref>`

Point-read one artifact fragment instead of a whole file.

```
doctrina show cli-R12     # requirement 12 of the cli spec (file order)
doctrina show cli-C3      # acceptance criterion 3 (the spec's numbering)
doctrina show 0007        # ADR 0007 (the whole decision)
doctrina show cli         # the spec's header block + Purpose only
```

An agent that needs one requirement should not re-read a 400-line
spec. `R` references are positional (they shift when a requirement is
inserted above — cite them for point reads and conversation, not as
immutable identifiers); `C` references use the criteria's own
explicit numbers. Both count authored content only: a bullet inside an
HTML comment — the EARS legend the spec scaffold ships, for one — is
annotation and is never numbered. Read-only.

A spec delta's `replace-requirement <section> <n>` numbers differently
and on purpose: it counts within one `### <section>`, so its number
stays put when another section grows. `doctrina show <cap>-RN` prints
the section the requirement landed in, which is what turns an `R`
reference into the delta's pair of coordinates.

## `doctrina handoff`

Print a session handoff note in Markdown — what the next session (a
fresh agent, a teammate, tomorrow's you) needs to resume.

**At a workspace root** it is the planner's resume note: each project with
its mode and state, each open delivery with every routed repository's
change and tasks, how many Release claims are ticked, and the next
actions.

```
doctrina handoff
doctrina handoff > handoff.md
```

Contains: the gate digest, each open change with task-by-task
progress (unchecked items listed) and the exact resume command
(`doctrina work --resume <id>`), and the prioritised next actions.
Deliberately a **derived view, not a stored file** — the tree is the
truth and never goes stale; regenerate on demand. Read-only.

## `doctrina doctor`

Aggregate diagnostic: the one command to run when something looks
wrong and you do not know which gate to ask. At a workspace root it reports
the workspace's own findings — the ones `validate` checks there — exits `1`
on an error, and prints `cd <path> && doctrina doctor` for each project.

```
doctrina doctor
```

Sequences the existing checks — the structural checks (`validate`), the
index drift check, the coverage/trace ratios, the clean-checkout lint
(`verify --clean`), the template-shape check, the **runtime** surface,
and the verify-config presence — and reports each area as ok/warn/FAIL.
The `config` row reports the file first: an unparseable or rejected
`config.json` fails it naming the error (the values it fell back to are
not the file), and an unknown key warns with the keys it accepts. Rows
report
**with its exact remediation command**. A driver over the same
collections the gates render (like `close`): it adds no checks of its
own, so it can never disagree with the gates it fronts, and the whole
run is one process — it does not start the CLI again to answer a row.
`close` works the same way: a step its sequence declares but the driver
does not implement is reported as unimplemented, naming the command that
answers it, rather than shelled out to a second process. One question,
one answer, in both drivers.
Read-only, which here also means it never repairs: `validate --fix`
heals a drifted index, `doctor` only reports one. Exits 1 when any area
fails.

Two rows read the machine and the clone, not the artifacts. `cli` names the
install that is running and every other `doctrina` the PATH holds, each with
its version: the hooks the adapters write call `doctrina` by name, so a
second install ahead on the PATH — another Node version, an npm prefix that
moved — is the one they run, and the one `doctrina --version` answers for.
It warns when the first `doctrina` on the PATH is not the one running, when
there is more than one, and when there is none while a hook calls it by
name. `merges` says whether `doctrina hooks install` has set this clone up
to merge `index.json` and the ledger without a manual step; outside a git
repository, and in a shadowed one, the row is absent.

The runtime row reports a project with contracts but no Wiring or
Selectors rows as **unchecked**, never as ok: an undeclared surface is
not a verified one.

The **budgets** row reports the two size ceilings that are *coupled*:
`agents-md-lines` and `surface-block-lines`. The generated command-surface
block is written into AGENTS.md, so one command added to the catalog spends
a line of each — the headroom the row prints is the smaller of the two
slacks, not either one alone. Both are declared **output** budgets, so
`analyze` refuses a change that resolves an overflow by raising them; the
row therefore reports the slack *before* it runs out, while there is still
a choice about what to cut. Both numbers come from their owner
(`agentsMdBudget`, `surfaceBudget`), so this row can never quote a size
`validate` or `upgrade` disagrees with.

| Flag | Purpose |
|------|---------|
| `--env` | Also check the local `.env` against the declared names and enums. Reports membership only — a rejected value is **never printed**, so the output is safe to paste into an issue or a CI log. |

## `doctrina report` — deprecated

> **Deprecated** (0.17.0). Use `doctrina status --view report`, which prints
> exactly this digest from the same collector, and `doctrina status --view
> agent-changelog` for `--agent-changelog`. The old name still works, warns
> on stderr, carries a `deprecated` field in its `--json` envelope, and will
> be removed in a later minor. The two printed different digests until
> change 0176: `report` carried the revert and re-edit rates and
> `--view report` dropped them.

Markdown digest for a period — the standup / PR-description view.

```
doctrina status --view report             # preferred
doctrina status --view report --since 30
doctrina report                           # deprecated alias
```

| Flag | Default | Purpose |
|------|---------|---------|
| `--since <days>` | `7` | Window size in days. |

Sections: gate state, changes archived in the window (from the index
ledger), capability churn (from the archive ledger), open work with
task progress, artifact counts, and a local-git summary (commits, fix
share, top-churn files). Read-only; no network. `doctrina metrics` has
the deeper git-derived numbers.

With no history to read, the git section names the one condition that
actually holds — git absent, not a repository, or a repository with no
commits yet — from the same `lib/git.js` door `metrics` and `context` ask,
so the three never disagree about one repository.

### Drafting the agent changelog

`--view agent-changelog` answers a different question for a different
audience: what must an agent arriving at the next release do
differently? It proposes one candidate bullet per archived change that
touched a **documented surface** — a command, a flag, an exit code —
newest first, capped at the five bullets the block is allowed. The
window is "since the last tag" unless `--since` names one, and the
output states which window it used.

```
doctrina status --view agent-changelog
```

It **proposes**; a person cuts and rewrites. The draft knows which
surface a change touched, not what an agent must now do about it, and
that judgement is not one the CLI makes (ADR 0005). A change that
touched no documented surface proposes nothing — which is a valid
answer, not an empty one. The cap is not a style preference either:
`AGENTS.md` is always-loaded context under a hard line budget, so
candidates that do not fit are listed and left for you to choose
between, never dropped silently.

## `doctrina completion <bash|zsh|pwsh>`

Print a shell-completion script, generated from the same operation
catalog that feeds `--help` — the completion can never know a
different surface than the CLI ships.

```
doctrina completion bash >> ~/.bashrc
doctrina completion zsh  > "${fpath[1]}/_doctrina"
doctrina completion pwsh >> $PROFILE
```

Completes commands and their subcommands (flags are not completed).
Deprecated operations are left out: they still run, but tab offers only
their replacements. Static output — regenerate after upgrading the CLI.

## `doctrina workspace init` / `add` / `attach` / `detach` / `list` / `tool` / `guard`

The context of several repositories in one place (ADR 0029). A delivery
that crosses `front-core`, `front-feature` and `back-end` needs one
place that says which repositories exist, what each one is and what it
depends on — and a repository that may not carry `.doctrina/` still
needs its context kept somewhere.

```
doctrina workspace init ~/work/acme-ws --name acme      # a private git repository
cd ~/work/acme-ws
doctrina workspace add ../back-end --role back --about "REST API"
doctrina workspace add ../front-core --role front --about "design system" --depends-on back-end
doctrina workspace list
doctrina workspace list --docs     # each project's specs, open, archived changes and decisions; the deliveries
doctrina workspace attach front-core --path ~/src/front-core   # after a fresh clone
doctrina workspace detach front-core
```

`add` registers a repository that already has `.doctrina/` as
**in-repo**. One without it becomes a **shadow**: its AGENTS.md,
`.doctrina/` and agent adapter (`--agent`, default `cursor`) are
scaffolded under `projects/<name>/` in the workspace, then **linked**
into the repository — `.doctrina/` as one directory link (a junction on
Windows), every other file as its own link — and hidden from the
repository's git through a marked block in `.git/info/exclude`, which git
never commits. A path the repository already owns is kept and reported.
Inside the repository every command works as before: `work`, `context`
and `close` read and write the shadow through the link.

`list` prints each project's mode and state — `ready`, `pending` (no spec
yet: absorb it with `doctrina intake --from-code`) or `missing` (its path
is gone) — and its open changes, and refreshes the orchestrator files when
a project's state or `workspace.json` changed since they were written (an
absorbed project, an executor model). A project that converts its intake
(`doctrina intake --converted`, run inside it) refreshes them itself, so
the root `AGENTS.md` says `ready` without waiting for `list`. The workspace is found from
`$DOCTRINA_WORKSPACE`, the current directory or an ancestor holding
`workspace.json`, a shadow's link, or the pointer `init` writes under
`$DOCTRINA_HOME` (default `~/.doctrina`). Commit the workspace yourself:
it is the version history of every shadowed project's context.

`--depends-on` is the order `delivery route` follows; `attach <name>
--depends-on <a,b>` replaces it on a project already registered.
`doctrina validate` at the workspace root warns when a project's
`package.json` depends on the package another project publishes and the
registry does not say so.

**Tools and the guard** (ADR 0031). `doctrina workspace tool <name>`
declares a tool the work uses — presets `jira`, `confluence`, `figma`,
`playwright`, `datadog`, `databricks`, `sql`, or any name with
`--server <the MCP server's name in your agent's config>` — with the roles
that use it (`--for planner,qa`), its purpose and its access: **read**
unless `--access write`; `--remove` takes it out. Doctrina never calls a
tool and never writes the servers' own configuration. It installs a
pre-call hook that runs `doctrina workspace guard --hook cursor|claude`
(Cursor `beforeMCPExecution`, Claude Code `PreToolUse` on `mcp__.*`): a
write through a read-only tool is denied, a write through a read/write
tool asks the human, a read is allowed, and a server the workspace does
not declare gets no opinion. A SQL statement in the call decides whether
it writes; otherwise the verbs in the tool's name do. Bad input never
blocks the agent. The hook goes into each shadow's own hook files too —
an executor works inside the repository, where Cursor and Claude Code read
that folder's hooks; an in-repo project owns its files, so `validate` at
the root warns when they run no guard.

**A list of the calls a tool may make.** Whether a call writes is read from
its name and input, which is a guess: a verb the guard has never seen reads
as a read. `doctrina workspace tool jira --only "getJiraIssue,search*"`
turns the question around — the calls named (by MCP tool name, `*` for any
run of characters, case ignored) go on to that judgment, and every other
call through the tool's server is **denied**, with the command that would
add it. Lists of several tools on one server add up; a tool without a list
adds nothing to a server that has one. `--only none` takes the list away.

The SQL is read wherever the input carries it — any key, a list, a nested
object — and `CALL`, `EXEC`, `COPY` and `SELECT … INTO` count as writes; an
`action`, `operation` or `method` argument (`delete`, `POST`) and a GraphQL
`mutation` count too, and so does a write verb inside a name with no
separator (`createissue`). The guard matches the MCP server by its exact
key in the agent's configuration, so `workspace tool` and `validate` at the
root warn when no `.cursor/mcp.json`, `.mcp.json`, `~/.cursor/mcp.json` or
`~/.claude.json` names the declared server (a key that differs only in
case is named). With a tool declared, the Cursor guard hook carries
`failClosed: true`: Cursor lets a call through when a hook crashes, times
out or cannot start — `doctrina` missing from the PATH it runs hooks with is
enough — so without it a read-only tool would write unguarded, silently;
with nothing declared it stays fail-open, so a broken install never blocks
the operator's other servers. The guard loads only the registry and its decision — it
runs before every MCP call, so it loads six modules rather than the
whole CLI. A shadow whose folder is gone is scaffolded again by
`workspace attach <name>`, after a warning to restore it from the
workspace's git first.

Every command line the CLI prints — `next`, `delivery status`, `route`,
the playbooks — quotes the paths and titles it carries: a title from the
tracker with `$( )`, a backtick or a quote is single-quoted, and a path
with a space is double-quoted, so the line runs as printed.

**Orchestrator files.** Every workspace write, and every `list`, regenerates, at its root:
`AGENTS.md` (the planner's hub), `.cursor/rules/00-doctrina-workspace.mdc`,
`.cursor/hooks.json` and `.claude/settings.json` (merged with yours),
`.claude/agents/doctrina-executor.md` and `doctrina-reviewer.md` — plus
`doctrina-qa.md` and `doctrina-observer.md` when a tool serves those roles
— read by both Claude Code and Cursor, and `<name>.code-workspace`, which
opens every repository in one window. Set the executors' model in
`workspace.json` (`"agents": {"executor": {"model": "<id>"}}`); `doctrina
prime` at the workspace root is the orchestrator's primer.

| Flag | Meaning |
|------|---------|
| `--name <n>` | Workspace name (`init`) or project name (`add`; default the folder name). |
| `--mode in-repo\|shadow` | Override the mode `add` infers. |
| `--role <r>` / `--about "<text>"` | What the project is, for routing a delivery. |
| `--depends-on <a,b>` | Registered projects this one depends on. |
| `--agent <name>` | Adapter scaffolded into a shadow (default `cursor`). |
| `--path <dir>` | `attach`: the repository moved or was cloned elsewhere. |
| `--no-git` | `init`: do not `git init` the workspace. |
| `--server` / `--access read\|write` / `--for <roles>` / `--purpose` | `tool`: the MCP server, access and roles (planner, executor, qa, observer, reviewer). |
| `--remove` | `tool`: take the tool out. |
| `--hook cursor\|claude` | `guard`: the agent whose pre-call payload arrives on stdin. |

## `doctrina delivery new` / `route` / `list` / `status` / `tick` / `observe` / `check` / `close`

One item of work that crosses repositories — a story, a screen, a fix —
planned, routed, delegated and closed from a workspace (ADR 0030). The
delivery file holds what no single repository owns: the story, the
sources, the plan across projects, the release and what was watched
after it. Each routed repository carries ONE change for it, opened there
with `work --delivery`; the delivery's state is read from those changes.

```
cd ~/work/acme-ws
doctrina delivery new "Login screen with lockout" --ref SHOP-42
doctrina delivery route 1 front-core,back-end      # dependencies first: back-end → front-core
cd ../back-end && doctrina work "Login screen with lockout" --delivery 0001-login-screen-with-lockout
doctrina change card <change-id>                   # hand the next task to an executor
doctrina delivery status 1
doctrina delivery status 1 --cards                 # and each repository's next task card
doctrina delivery observe 1 "checkout error rate and p95, 24h after the release: flat"
doctrina delivery check 1 && doctrina delivery close 1
```

`new` writes `deliveries/<NNNN-slug>/delivery.md` (headers `Status`,
`Date`, `Ref`, `Projects`; sections Story, Sources, Plan, Release,
Observability) and prints the **delivery playbook**: read the tracker
item and copy its story verbatim, route, open one change per repository,
delegate the task cards — one writer per repository at a time — review
and close each change yourself, release and watch, then close the
delivery. Without `--projects` it ranks the workspace's projects against
the title (a hint, never a decision). `--story "<text>"` writes the story
under `## Story`, verbatim — the human's request when there is no tracker
item. `route` writes the projects in
dependency order and prints the `work` line for each. `status` lists, per
project, the changes carrying the delivery, and with `--cards` prints each
open change's next task card, read from its repository — what every
executor does next, from the workspace root (ADR 0041); `check` exits `1` while a
routed project has no change for it or one still open, and while the
delivery's own record is missing — an empty `## Story`, an unticked
`## Release` box, or an `## Observability` that records nothing watched
after the release; `close` runs the check, then writes `Status: closed`
and the `Closed` date, and names each repository's uncommitted paths —
the workspace versions the context, never the code. `list` shows each delivery's age — lead time once
closed — and the median over the closed ones. `<id>` is the folder name
or its number.


A project still **pending** (no spec yet) or whose repository is missing is
refused by `new --projects` and `route` with exit `3`: a change there would
have no spec to change. Absorb it first (`doctrina intake --from-code`; once
the inventory is stored, a bare `doctrina intake` reprints its playbook), or
pass `--force`. `route` also refuses (exit `3`) to drop a project that
carries an open change for the delivery — the change would be orphaned —
unless `--force`, and `validate` at the root warns of a change naming a
delivery that does not route its project. A repository that moved is
reported as moved, with `workspace attach --path`. A change whose tasks
are still the scaffold's placeholders is sent back to
`doctrina work --resume <id>`, never handed out as a card.
`status` prints, for every open change with tasks left, the
command that reads its next card from inside its repository, and names every
other open change in a routed repository — a second writer to sequence, one
writer per repository at a time. `tick` lists the `## Release` boxes and
ticks them by number or with `--all`: they are claims `check` holds you to,
so they go through the CLI. It counts only what it turned from open to
ticked — a box already ticked, or named twice, is not ticked again — and
keeps the file's line endings. `observe` adds one line under
`## Observability` — the monitor, dashboard or query, the window, and what it
showed — so the record that `check` asks for is written through the CLI like
the Release claims; with `--na "<reason>"` it records why nothing was watched
(work done locally, nothing deployed) as `n/a: <reason>`. Each call adds a
line, the template's comment stays, and a closed delivery is refused (exit
`3`). The `check`, `next` and the playbook name it. A change opened without `--delivery` joins one
with `doctrina work --resume <change> --delivery <id>`; `prime` in a
repository names the delivery an open change belongs to.

| Flag | Meaning |
|------|---------|
| `--ref <tracker-id>` | The tracker item the delivery comes from. |
| `--projects <a,b>` | Route at creation instead of with `route`. |
| `--date <YYYY-MM-DD>` | Date written by `new` / `close` (default today). |
| `--force` | `new` / `route`: route a project that is still pending or missing. |
| `--all` | `tick`: tick every Release box. |
| `--na "<reason>"` | `tick`: tick the boxes as not applicable, with the reason; `observe`: record why nothing was watched. |

## `doctrina ci --emit <target>`

Emit the CI pipeline for the declared gate sequence, on stdout.

```
doctrina ci --emit github > action.yml
```

Which gates a pipeline runs is declared once, in `SEQUENCES.ci`
(`packages/doctrina-cli/src/lib/gates.js`) — the same declaration
`close` executes step by step and `doctor` reports as rows. Before this
existed there were four hand-maintained lists (close's array, doctor's
rows, `action.yml`, `verify.json`) and nothing that noticed when they
diverged, which is how a gate could be in the close and absent from CI
for a whole release.

The action stays **versioned in the repository** rather than generated
on demand: a project that writes `uses: <owner>/<repo>@v1` has no CLI to
generate it with, and a composite action that only exists after an npm
install is not an action. So the workflow is: change the declaration,
re-emit, commit the result. A drift test compares the committed
`action.yml` against this command's output byte for byte, so a stale
file fails the suite instead of silently shipping.

Read-only — it writes nothing, so redirect it yourself.

| Target | Output |
|--------|--------|
| `github` | A composite GitHub Action (this repository's own `action.yml`). |

## `doctrina upgrade`

Bring an existing project up to the installed CLI after an npm update.
The project keeps the scaffold of the version that init-ed it — stale
framework stamp, an AGENTS.md that predates new commands, missing
recommended sections — and no other command closed that gap.

```
doctrina upgrade            # preview (exits 1 when steps are pending)
doctrina upgrade --write    # apply
```

**`--preset <dir>`** first lays an organisation's preset over the project —
see [Templates](templates.md#an-organisations-preset). The plan names every
file it would copy, every one it keeps because the project has its own, and
every config key it sets or leaves; `--write` applies it. A preset is a
folder on disk (a repository your team clones, a submodule): the CLI makes
no network call to fetch one.

An orchestrator over the pieces that already exist, in order:

1. **Scaffold shape** — **regenerate the AGENTS.md doctrina:surface
   block** from the installed command catalog (the block is CLI-owned,
   ADR 0015 — this is how agents reading the hub discover commands
   added since init; a legacy hand-written surface section is replaced
   by the managed block), and append missing recommended sections /
   index.json fields (additive-only outside the block).

   The block carries a **trigger per command** — what it does and the
   moment you reach for it (ADR 0020) — and has a declared 40-line budget
   that the upgrade preview enforces. Beside it, a generated
   `## What changed in <version>` block of three to six lines states only
   what alters agent behaviour, so an agent reading AGENTS.md after an
   upgrade learns what is new without being told to look.

   The block has **one canonical position**, defined by the shipped
   template and used by both `init` and `upgrade`: immediately after
   "Working from intent". A project that has no block gets one placed
   there rather than appended, so upgrading does not bury the command
   surface behind everything the agent reads first. Running it twice is
   a no-op. In preview, the pending change is shown as a real diff —
   the lines that would change, or the block body and its destination —
   rather than a one-line summary.
2. `index rebuild` — regenerate index.json from the tree and migrate the
   `framework_version` stamp to the running CLI.
3. `validate` (`--fix` under `--write`) — surface anything the upgrade
   cannot fix (hand-authored drift, new validate checks).

One `upgrade --write` covers **every installed agent**: the adapters
(CLAUDE.md, GEMINI.md, `.cursor/rules/…`, …) are thin pointers at
AGENTS.md and carry no command surface of their own, so refreshing the
hub's surface block is refreshing what every agent reads. Step 1
verifies each installed adapter still points at the hub, and names
`adapter add <name> --force` for one that does not — a repair it lists
rather than makes.

## Environment variables

| Variable | Effect |
|----------|--------|
| `NO_COLOR` | Disables ANSI colour in CLI output (per https://no-color.org). |
| `FORCE_COLOR=0` | Same as `NO_COLOR`. |
| `FORCE_COLOR` (any other value) | Forces colour even when stdout is not a TTY. |
| `DOCTRINA_TODAY=YYYY-MM-DD` | The date the CLI writes into new artifacts (ADRs, changes, the ledger) instead of the machine's clock — for a sandbox whose clock is wrong. `validate` warns when the newest ADR is dated before an earlier one. |
