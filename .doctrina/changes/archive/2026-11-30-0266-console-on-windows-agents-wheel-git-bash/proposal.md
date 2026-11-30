# Change 0266-console-on-windows-agents-wheel-git-bash — Console on Windows: agents, wheel, Git Bash

- **Status:** applied
- **Applied:** 2026-11-30
- **Date:** 2026-11-30
- **Owner:**
- **Lane:** product
- **Affects specs:** console

<!--
Optional, and usually absent. The closing docs gate reads COMMAND and FLAG
names out of the prose below and asks for documentation when it finds any.
It cannot tell a change from a mention: explaining an effect, or writing a
Scope boundaries line about what this deliberately does NOT touch, names
things just as loudly as changing them would.

When that happens, say so on the record instead of forcing the close:

- **Documented surface:** n/a — names two commands to explain an effect; alters neither

`none` reads the same as `n/a`, and a BARE one silences nothing — the
reason is the declaration.
-->

## Why

The person using the console runs Cursor and Claude Code on Windows, where the console did not start either. Read from the code, since the audit's pty runs on Linux:

1. npm installs `claude`, `claude.cmd` and `claude.ps1` side by side; `findOnPath` tried the extensionless name first — a script for Git Bash that Windows cannot run — so Claude Code never started.
2. Cursor's agent is a `.cmd` launcher and takes the prompt as an argument; the console refused that case rather than pass the prompt to cmd.exe.
3. Through `shell: true` the arguments of a `.cmd` went unquoted — an approved rule with a space split, a `&` or `|` ran — and esc ended cmd.exe while the agent behind it went on.
4. Node's raw console input on Windows carries no mouse report, so the wheel reporting of change 0265 does not reach it there.
5. The agent's `doctrina` launcher was a `.cmd` only; Claude Code on Windows runs its commands in Git Bash, which does not find a `.cmd` by its bare name.

## What

- `lib/agent-bridge.js`: `findOnPath` takes only PATHEXT names on Windows; `resolveLauncher` reads a `.cmd` for the program and script it runs; `agentInvocation` starts them directly, or through `cmd.exe /d /s /c` with `cmdCommand`/`cmdArgument` escaping when the launcher cannot be read — no refusal, no `shell: true`; `withConsoleCli` also writes a Git Bash script on Windows.
- `commands/ui.js`: `windowsVerbatimArguments` for the cmd.exe line; `taskkill /T` on esc on Windows; `terminalModes()` asks a Windows terminal for alternate scroll (1007) instead of mouse reports.
- `lib/console-model.js`: a burst of the same arrow in one read is scrolling, one arrow is history.
- Spec `console` (minor: unwanted 1 and criterion 6 rewritten, four requirements); test `o-console-no-windows.test.js` with a Windows-only end-to-end case; docs EN/PT; skill `start-an-agent-on-windows-without-cmd-exe`.

## Scope boundaries

- Not exercised on a Windows machine by hand: the Windows-only test runs on the CI's Windows job; the pty audit cannot run there.
- PowerShell (`.ps1`) launchers are not run: npm writes a `.cmd` beside each.
- WSL is Linux: nothing here applies to it.

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] The affected spec's acceptance criteria are met and cite their evidence (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/console/delta.md=97f69e6d,ac4a44ed,c328e090,a35eefd7,ceedbc80,e3840d89,14308a5e,d90b5a5b -->
