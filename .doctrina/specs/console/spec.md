<!-- delta body below -->

# Spec — Console

**Capability:** console
**Status:** active
**Implementation:** implemented
**Realizes:** n/a — internal framework capability; product success criteria measure adopting-team outcomes, not the tool's own surface
**Depends on:** cli, insight
**Source:** `packages/doctrina-cli/src/commands/ui.js`, `packages/doctrina-cli/src/lib/{console-model,console-view,console-state,console-prefs,console-room,agent-bridge}.js`, `scripts/console-audit.py`, `packages/doctrina-cli/src/lib/agent-bridge.js`
**Last updated:** 2026-11-13
**Version:** 0.10.0

## Purpose

Define the console: the interactive window `doctrina ui` opens for the
human at a terminal. It shows the gates, the conversation and the open
work, runs any Doctrina command typed after `/`, and hands a request typed
in the person's own words to the AI agent they already use, through that
agent's own non-interactive command line (ADR 0032).

The commands the console runs, and what they print, belong to the specs
that own them; this spec owns the window, what is typed into it, and how
an agent is found, started and relayed.

## Requirements (EARS)

### Ubiquitous

- The system shall derive every frame of the console from one state object, with exactly the rows and columns the terminal has, leaving the last cell of the last row empty.
- The system shall show the gates across the top, the conversation as the body, a panel of the open work with its stage, the next step and the recently closed changes beside it, and the line being typed at the bottom.
- The system shall read the panel and the gates from the tree through a process of its own, when the console opens and after every command and every answer, and shall keep nothing about the project between runs.
- The system shall run each command typed after `/` as the same CLI in a process of its own, without colour, and show its output as printed.
- The system shall choose the agent in this order: the one `DOCTRINA_AGENT` names, the one the person chose in this directory before while it is still installed, the one whose IDE terminal this is, the one the project has an adapter for, then the order of the catalog — Claude Code, Cursor, GitHub Copilot, Codex, Gemini CLI, opencode — and then the agents the person declared.
- The system shall hand a request to an agent on its standard input where the agent reads one, and otherwise as a single argument, followed by the model the person chose — named the way that agent names one — and then the arguments `DOCTRINA_AGENT_ARGS` holds.
- The system shall put the consoles opened for the same work in one room — the workspace when the directory is its root or one of its registered repositories, the directory itself otherwise — kept as files under `$DOCTRINA_HOME`, in a folder created for the person alone, opening no port and starting no daemon.
- The system shall show each line a command prints with its own indent, wrap once the prose the command had already wrapped, and continue a wrapped line under the text it continues — past a list marker, at the column of a description.
- The system shall show a notice on the bottom line apart from the key hints, alone when both do not fit.
- The system shall wrap again, from one frame to the next, only the entries of the conversation that can still change, so a frame of a long conversation is drawn in milliseconds.
- The system shall show the verify gate as the result of the last run of `doctrina verify` in this checkout — passed, the checks that failed, changed since when the code it ran on has moved, or not run — never as the number of checks.

### Event-driven

- When `doctrina ui` runs in a terminal, or `doctrina` runs there with no arguments, the system shall open the console on the terminal's alternate screen and, on leaving, restore the terminal and exit 0.
- When `doctrina ui` runs without a terminal or with `--frame`, the system shall print one frame — sized by `--cols` and `--rows` when given — and exit 0, noting on stderr that the console is interactive when `--frame` was not asked for.
- When `doctrina ui --json` runs, the system shall emit the panel's state: the kind of directory (project, workspace or none), the gates, the open work with its stage, the next steps, the artifacts `@` completes, and the agents found.
- When the typed line starts with `/`, the system shall list the commands that match — the session loop first, then the console's own, then the others — complete the chosen one on tab, and on enter run it when it needs no argument.
- When the word under the cursor starts with `@`, the system shall list the specs, open changes, skills, decisions and contracts the index names, and complete the chosen one as `@kind:id`.
- When a command line carrying a mention is run, the system shall pass the mention as the id it names.
- When a line that is not a command is sent and an agent is selected, the system shall start that agent in its non-interactive mode with the line as the request, append the path of each artifact the line mentions, and show the agent's words, each tool call, each call it was refused and the duration as they arrive.
- When an agent reports a session id, the system shall pass it back on the next request so the conversation continues, until `/new` or a change of agent.
- When a request is sent and no agent is selected or found, the system shall say why — none selected, the agents switched off by `DOCTRINA_AGENT` while one is installed, or none of the catalog's binaries on PATH, each named — and name `/work` as the way to open the change by hand.
- When esc is pressed while a command or an agent runs, the system shall interrupt that process and say so in the conversation.
- When the terminal is narrower than 84 columns, the system shall fold the panel into one strip under the gates.
- When the console runs at a workspace root, the system shall show the projects with their state and the open deliveries in place of the open changes.
- When `/agent` is run with no name, the system shall list every agent it knows, installed or not, each with the path it was found at or the binaries it looked for, and complete a name typed after `/agent` from that list.
- When `/model <name>` is run, the system shall pass that name on the command line of the agent in use from the next request, keeping one model per agent; `/model default` shall remove it, and `/model` alone shall show the model chosen or the one the agent reported, the names the agent is known to accept, and where the agent lists the models of the account.
- When an agent, a model or an approval is chosen, the system shall keep it in `$DOCTRINA_HOME/console.json` under the directory the console was opened in, writing only what this console changed since it last read the file, so two consoles in one directory keep each other's choices.
- When `$DOCTRINA_HOME/agents.json` declares an agent, the system shall offer it beside the catalog, passing the request where its arguments hold `{prompt}` and on standard input when they hold none, and shall name and skip a declaration that is wrong.
- When a console opens, the system shall enter the room under the name of its repository — the workspace name, as the planner, at a workspace root; a number added when the name is taken — and rewrite its card while it runs; a console that closes shall leave the room, and one whose card is ten seconds old shall no longer be listed.
- When `/send <name> <request>` is run, the system shall put the request in that console inbox, and with `all` in the inbox of every console that is listening, and name the consoles that are open when none has that name.
- When a request from another console arrives and this console is listening with an agent selected, the system shall show which console sent it, hand it to the agent with the instruction to do the work here, and send the last message of the agent back as the report, with whether the turn succeeded and how long it took.
- When a request arrives at a console that is not listening or has no agent, the system shall refuse it and send the reason to the console that asked.
- When a report or a refusal arrives, the system shall show it in the conversation with the console it came from.
- When `doctrina ui --send <name> "<request>"` runs, the system shall hand that console the request and wait for its report, exiting 0 when the agent finished, 1 when it failed, was refused or did not report within `--timeout` seconds, 2 when no request was given, and 3 when no such console is open or it is not listening.
- When `doctrina ui --peers` runs, the system shall list the consoles open in the room with their role, agent, state and directory, and exit 0.
- When a request typed in a console is handed to its agent while other consoles are listening, the system shall tell the agent which consoles are open and the command that hands one a task.
- When an agent is started, the system shall put first on its PATH a `doctrina` that runs the same CLI the console runs.
- When the console opens at a workspace root, the system shall offer the commands of deliveries and not a project's `/work`, `/close` or mentions; where there is no project, `/init` and `/onboard`.
- When a command typed after `/` is not one the CLI knows, the system shall start no process and name the closest command and `/help`.
- When the mouse wheel turns over the console, the system shall scroll the conversation three lines a notch, stop at its first line, and give the mouse back to the terminal on leaving.
- When an agent's turn reports calls it was refused and the agent takes approvals from the console, the system shall list them numbered as permission rules, and `/allow <n>`, `/allow all` or `/allow <rule>` shall add them to that agent's allowed rules for the directory, passed on its command line from then on, telling the agent of a conversation what was approved so it goes on.
- When the word being typed after a command starts with `-`, the system shall list that command's flags as its own `--help` names them, and complete the chosen one on tab.
- When a line starts with `doctrina` followed by nothing, a command or a flag, or starts with `--`, the system shall run it as the command it names and show it as it was typed; a line in which `doctrina` is followed by other words is a request.
- When an agent is looked for on Windows, the system shall take only a file PATHEXT names, start the program and script a `.cmd` launcher names directly, and pass through cmd.exe, every argument escaped, only a launcher it cannot read.
- When esc interrupts an agent on Windows, the system shall end the agent's whole process tree.
- When the terminal delivers the wheel as a burst of arrows — on Windows, where the console asks for alternate scroll — the system shall scroll a line for each arrow of the burst, and keep a single arrow for the input history.
- When an agent is started on Windows, the system shall give it the console's `doctrina` both as a `.cmd` and, for Git Bash, as an extensionless script.
- When Cursor refuses to run in a folder it has not trusted, the system shall list the refusal as the numbered rule trust, and /allow shall keep it for the directory, pass it as Cursor's --trust and send the refused request again, never passing --yolo or -f.
- When verify or the console writes the launcher of its own CLI, it shall write it only when its content differs, through a temporary file renamed into place.

### State-driven

- While a command or an agent is running, the system shall accept typing and hold the line until that process ends.
- While a console is answering a request another console sent, the system shall keep any further request waiting in the order it arrived, and shall still run the commands of the console that start no process.

### Unwanted-behavior (must-not)

- The system shall not pass an agent any flag that skips its approvals, and shall not let a shell read a typed request as commands.
- The system shall not start an agent for anything but a request a person typed into the console.
- The system shall not read which agent to use from a file of the project.
- The system shall not take a binary named `agent` for Cursor's where neither Cursor's terminal nor a `.cursor/` directory is present.
- The system shall not write the agent or the model a person chose into the project.
- The system shall not hand on a request that was handed over: the agent serving it is not told of the other consoles, and `doctrina ui --send` refuses to run under it.
- The system shall not act on a message found anywhere but in its own inbox, nor write a message to an inbox whose name is not a console id.
- The system shall not allow an agent a call no person approved in the console, nor keep an approval in the project.
- If an agent fails on an HTTPS certificate it cannot verify, then the system shall name the remedy — the network's root certificate in NODE_EXTRA_CA_CERTS — and shall never advise turning verification off.
- If DOCTRINA_HOME lies inside the project the command runs in, then the launcher shall not be written inside the project.

## Acceptance criteria

The console is v0 spec-compliant when:

1. [verified] A chunk of terminal input is read as keys — arrows in both modes, a modifier, control keys, a bracketed paste as text, and a sequence cut by the chunk boundary completed by the next — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
2. [verified] The `/` list offers the session loop first, then the console's own commands, then a later word of a name, and never a match inside a word; enter runs a command that needs no argument and completes one that does; the arrows, tab and esc move, take and close the list — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
3. [verified] `@` completes an artifact the index names; in a command it becomes the id, in a request the agent receives the file it names and, for a skill, the instruction to follow it; a mention typed whole is sent with the line, and an e-mail address is not a mention — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
4. [verified] A request with an agent selected asks it and marks the console busy; a second one is typed but not sent until the first ends; esc interrupts; with no agent the console says where a request can go; the agent's tool calls, words, refused calls and duration land in the conversation and its session id is kept — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
5. [verified] Every frame is exactly the window's rows and columns at six sizes and four inputs, with the last cell of the last row left empty; the panel shows the open change's stage and task bar and the next step as it is typed in the console; under 84 columns it is one strip; the cursor follows the typed line across a wrap; a running job is named on the input box — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
6. [verified] Each agent's command line is the documented one with the session resumed, `DOCTRINA_AGENT_ARGS` appended, Claude's and Gemini's prompt on stdin, and no flag that skips approvals for any agent; a `.cmd` launcher that cannot be read runs through cmd.exe with every argument escaped and the prompt never unescaped; Cursor's and Codex's stream events are read as text, tool calls, sessions and results — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
7. [verified] The agent found first follows `DOCTRINA_AGENT`, then the IDE's terminal, then the project's adapter; `none` finds no agent; a bare `agent` binary is Cursor's only where Cursor is in use; a file that cannot be executed is not an agent — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
8. [verified] `ui --json` reports the kind, gates, open work with its stage, next steps, mentions and agents; `ui --frame` prints exactly the rows asked for; `ui` in a pipe prints one frame and a note; `doctrina` alone in a pipe prints the help; a directory with no project yields a frame that names `/init` — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
9. [verified] In a terminal the console runs `/next` and shows what it prints, sends two requests in one conversation with the session resumed on the second, starts a new one after `/new`, interrupts an agent that never ends, and on `/quit` exits 0 having restored the terminal — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
10. [verified] `/agent` lists the installed agents with their path and the others with the binaries looked for, switches to an installed one saving the choice, and refuses one that is unknown or not installed; `/model` shows, sets, keeps per agent and removes a model, names an agent that takes none, and both arguments are completed from a list — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
11. [verified] The model reaches each agent's command line the way that agent names one, before the person's own flags; GitHub Copilot is started with write and `doctrina` allowed and no session, opencode with no model flag; the model an agent reports is shown until one is chosen — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
12. [verified] An agent declared in `agents.json` is found, started with its arguments, session and model, and takes the request on stdin when its arguments hold no `{prompt}`; four wrong declarations are each named; the choice of agent and model is kept per directory, reaches a real session's agent, and a file broken by hand loses the choice without stopping the console — verified by `packages/doctrina-cli/test/o-console-da-um-rosto-ao-doctrina.test.js`.
13. [verified] A room is one folder per directory with cards and inboxes the person alone can read; two consoles in one directory get different names; a message is read once, oldest first, and a file that is not a message is dropped; a stale console is removed with its mail, and an id that is a path reaches no inbox — verified by `packages/doctrina-cli/test/os-consoles-se-comunicam.test.js`.
14. [verified] `/peers` lists each console with its role, agent, model and state; `/send` keeps the request as typed, reaches one console or all, and names what is open when the name is wrong or the console is not listening; the name is completed from a list; the header counts the consoles and the panel lists them; the agent is told who is open unless the request came from one — verified by `packages/doctrina-cli/test/os-consoles-se-comunicam.test.js`.
15. [verified] A request from another console starts the agent with its origin, a second one waits and starts when the first is reported, a failed turn is reported as failed and a long last message is cut; a console that is not listening or has no agent refuses with the reason, and stopping to listen sends back what was waiting; the commands of the console still answer while it works — verified by `packages/doctrina-cli/test/os-consoles-se-comunicam.test.js`.
16. [verified] With a planner at a workspace root and a console in one of its repositories, each sees the other; a request sent by the planner runs in the repository and its report returns; `ui --send` waits for the report and speaks as its console, refuses under a served request, exits 3 for a console that is not open and 2 with no request; two requests are answered in order; leaving empties the room — verified by `packages/doctrina-cli/test/os-consoles-se-comunicam.test.js`.
17. [verified] An agent started with no `doctrina` on PATH runs the console's own version through its launcher, which goes first on PATH under the key the platform spells and quotes what it runs; a workspace root opens on deliveries and a directory with no project on `/init`; prose already wrapped is wrapped once while a break that fits, a list, a table and a lead-in are kept; a wrapped line continues under its text; a notice stands apart from the hints; an unknown command starts nothing and names the closest one; a tiny window says so whole — verified by `packages/doctrina-cli/test/a-auditoria-do-console-pelo-terminal.test.js`.
18. [verified] The wheel is read from a mouse report, a click is not a key, and a report cut by a chunk boundary waits; the wheel scrolls three lines and, spun past the top, one notch down leaves it; a refused call is numbered once as an exact rule, `/allow 1` keeps it, tells the agent and resumes, and it reaches Claude Code's `--allowedTools` and Copilot's `--allow-tool` while an agent that takes none gets nothing; a rule typed by hand, the list and `/allow clear` work; a command's flags come from its `--help` once and tab completes one; `doctrina status --json` and `--version` run as commands shown as typed, and a request starting with a dash stays a request — verified by `packages/doctrina-cli/test/o-console-rola-aprova-e-completa-flags.test.js`.
19. [verified] On Windows npm's extensionless script beside `claude.cmd` is not taken; npm's shim, a launcher with its own `node.exe` and one naming an `.exe` are each started directly, Cursor's prompt passed whole and a rule with a space kept one argument; a launcher that cannot be read goes through cmd.exe with each metacharacter escaped twice; the agent's `doctrina` is a `.cmd` and a Git Bash script; the console asks a Windows terminal for alternate scroll, a burst of arrows scrolls and a single arrow is history; and on Windows a real agent behind each kind of launcher receives the request as typed — verified by `packages/doctrina-cli/test/o-console-no-windows.test.js`.
20. [verified] `doctrina me ajude a criar o login` goes to the agent while `doctrina next`, `doctrina status --json`, `doctrina --version` and `doctrina` alone are commands; the lines kept between frames equal the lines drawn from nothing after each of 120 appended entries of every kind at two widths; a frame of 20,000 entries draws in under 40 ms; two consoles in one directory keep each other's approval and model, and a removal is kept — verified by `packages/doctrina-cli/test/a-segunda-auditoria-do-console.test.js`.
21. [verified] With no run the gate is not run; after a failing `doctrina verify` it names the failed check, in `ui --json` too; a green run on this code is passed, and a file written after it makes it changed since — verified by `packages/doctrina-cli/test/hooks-verify-e-criterios-inspecionados.test.js`.
22. [verified] Cursor's Workspace Trust refusal, on stdout or stderr, is listed as trust and its --yolo advice is not shown; /allow 1 keeps it, passes --trust and asks the request again, and a second console in that folder starts trusted; a command rule is refused for Cursor, and no command line carries --yolo or -f — verified by `packages/doctrina-cli/test/o-console-confia-a-pasta-para-o-cursor.test.js`.
23. [verified] /allow --trust approves Cursor's trust as /allow trust does, and /allow lists it by its label; an agent's certificate failure, on stdout, stderr or in its result, is answered with NODE_EXTRA_CA_CERTS and a warning against NODE_TLS_REJECT_UNAUTHORIZED=0, and an unrelated failure is not — verified by `packages/doctrina-cli/test/o-console-confia-a-pasta-para-o-cursor.test.js`.
24. the launcher is not rewritten when right, and lands outside the project, verified by `packages/doctrina-cli/test/o-lancador-e-escrito-com-cuidado.test.js`

## Out of scope for this spec

- What each Doctrina command does and prints — covered by the spec that
  owns the command.
- What an agent does with a request, and what it may edit or run: its own
  settings decide (ADR 0032).
- A chat pane already open in an IDE: the console's conversation is a
  session of its own.
