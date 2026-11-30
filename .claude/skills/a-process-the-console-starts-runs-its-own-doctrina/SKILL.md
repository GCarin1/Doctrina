---
name: a-process-the-console-starts-runs-its-own-doctrina
description: "Start an agent, hook or child process from the CLI with the CLI's own `doctrina` first on its PATH, never trusting that `doctrina` on PATH is the running one. Use when: The task adds or changes code that spawns a process which may run `doctrina` itself — an agent from the console, a hook, a delegated or scheduled command — or a template that writes a command running Doctrina (the agent hooks of an adapter)."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/a-process-the-console-starts-runs-its-own-doctrina.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — a-process-the-console-starts-runs-its-own-doctrina

## When to use this skill

- Code calls `spawn`/`spawnSync`/`execFile` for a program that reads
  AGENTS.md or a playbook and will run `doctrina …` on its own — every
  agent the console starts, an IDE hook, a command handed to another
  console.
- A message or playbook printed for an agent tells it to run `doctrina`.

## The failure this prevents

The console runs its own commands as `process.execPath` + its own
`index.js`, so they always work. The agent it started inherited the PATH as
it was. Opened through `npx doctrina-cli`, a project's devDependency or a
checkout, there was no `doctrina` on that PATH: the real Claude Code spent
six turns and a `find /` before answering "command not found" (change
0264). With an older global copy first on PATH, the agent ran another
version than the console — the 0.20 that `doctrina --version` kept showing
after an upgrade is the same trap.

## Procedure

1. Build the child's environment with
   `withConsoleCli(env, { execPath: process.execPath, cli })` from
   `lib/agent-bridge.js`: it writes a launcher for exactly this CLI under
   `$DOCTRINA_HOME/console-bin/<hash>/` (`doctrina`, or `doctrina.cmd` on
   Windows) and puts that folder first on PATH, under the key the platform
   spells (`Path` on Windows).
2. Pass that environment to the spawn; keep adding the variables the child
   needs on top of it (`{ ...withConsoleCli(env, …), X: … }`), never the
   other way round, or the PATH is lost.
3. Test it the way the audit found it: a PATH with node and no `doctrina`,
   a child that runs `doctrina --version`, and an assertion on the
   console's version (see
   `test/a-auditoria-do-console-pelo-terminal.test.js`).
4. Run `python3 scripts/console-audit.py`: the scenario "the agent runs
   the console's own doctrina" keeps the machine's `doctrina` off PATH.

## The same trap in a hook (change 0269)

The hooks an adapter writes into `.claude/settings.json` and
`.cursor/hooks.json` called `doctrina` by name. A project that installed
Doctrina as a dependency, or ran it through `npx`, has none on the PATH:
every hook failed, `2>/dev/null || true` hid it, and the agent never got
the primer. A command written into a file someone else runs:

1. Use `{{DOCTRINA_RUN}}` in the template — `doctrinaRunner(projectRoot)`
   fills it from where the CLI writing it is installed (`doctrina`,
   `npx --no-install doctrina`, `npx --yes doctrina-cli@<version>`).
2. Never `|| true` alone: say in one line that it did not run, and how
   to see why.
3. Reinstalling must replace what an earlier version wrote
   (`retireDoctrinaHooks`), not add a second copy beside it.
4. Give `doctrina doctor` a way to see it (`hookRunnerProblem`).

## Anti-patterns

- `spawn(agent, args, { env: process.env })` for a process that will call
  `doctrina`.
- Fixing it in the instructions ("run npx doctrina-cli …"): the agent
  follows AGENTS.md, which says `doctrina`.
- Testing on a machine where `doctrina` is installed globally: the test
  passes for the wrong reason.
- A hook or template that runs `doctrina` by name and swallows its error.
