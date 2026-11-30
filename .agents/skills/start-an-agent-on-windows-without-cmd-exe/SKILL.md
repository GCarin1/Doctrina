---
name: start-an-agent-on-windows-without-cmd-exe
description: "Find and start an agent (or any program) on Windows the way Windows installs it — PATHEXT, `.cmd` launchers read and run directly, cmd.exe only with escaped arguments, the process tree killed — and prove it on the Windows CI job. Use when: The task finds a binary on PATH, spawns an agent or another CLI, interrupts a child process, or writes a launcher, in code that runs on Windows."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/start-an-agent-on-windows-without-cmd-exe.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — start-an-agent-on-windows-without-cmd-exe

## When to use this skill

- Code in `lib/agent-bridge.js` (`findOnPath`, `agentInvocation`,
  `resolveLauncher`, `withConsoleCli`) or `commands/ui.js` (spawn,
  interrupt) changes.
- Any new `spawn` of a program found on PATH, or a launcher Doctrina
  writes for someone else to run.
- A report from a Windows user that "the agent does nothing".

## The failure this prevents

The console was built and audited on Linux. On Windows (change 0266):
npm installs `claude`, `claude.cmd` and `claude.ps1` side by side, and
`findOnPath` tried the extensionless name first — a script for Git Bash
that Windows cannot run, so Claude Code never started. Cursor's agent is a
`.cmd` and takes its prompt as an argument, which the console refused
rather than hand to cmd.exe. Through `shell: true` the arguments went
unquoted (a rule with a space split, `&` or `|` ran), and esc killed
cmd.exe while the agent behind it kept running. The `doctrina` launcher
given to the agent was a `.cmd` only, which the Git Bash Claude Code runs
commands in does not find by its bare name.

## Procedure

1. Finding a program on Windows: only names PATHEXT lists — never the
   bare name (`findOnPath` with `platform: "win32"`). Remember the
   filesystem there is case-insensitive and PATHEXT is upper case; test on
   Linux with lower-case extensions.
2. Starting a `.cmd`: read it with `resolveLauncher` and start what it
   names (node + script, or an `.exe`) with `shell: false`. Never
   `shell: true` with a person's text in the arguments.
3. A launcher that cannot be read: `cmd.exe /d /s /c "<line>"` with
   `windowsVerbatimArguments: true`, the command escaped with
   `cmdCommand` and each argument with `cmdArgument` — twice when the
   launcher passes `%*` on. Newlines cannot cross cmd.exe: flatten them.
4. Interrupting on Windows: `taskkill /pid <pid> /T /F` — a signal ends
   only the process started.
5. A launcher written for an agent: `.cmd` for cmd/PowerShell AND an
   extensionless `#!/bin/sh` script with forward-slash paths for Git Bash.
6. Prove it where it runs: the Windows-only test in
   `test/o-console-no-windows.test.js` starts a real fake agent behind an
   npm shim and behind a cmd.exe-only launcher and checks the request
   arrives byte for byte. The CI matrix has `windows-latest`; read that
   job's result, not only Linux's. The pty audit
   (`scripts/console-audit.py`) cannot run on Windows — say so when a
   change is Windows-sensitive and nobody ran it there.

## Anti-patterns

- `spawn(file, args, { shell: process.platform === "win32" })`.
- Refusing a case on Windows "for safety" without a way forward: the
  person only sees an agent that does nothing.
- Taking the first file named like the binary: on Windows the first is
  often the wrong one.
- Calling a Windows fix verified because the Linux tests passed.
