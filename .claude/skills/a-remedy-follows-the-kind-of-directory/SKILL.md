---
name: a-remedy-follows-the-kind-of-directory
description: "Make every hint, remedy and suggested command depend on where it runs — project, workspace root, shadowed clone or no project — so none advises what that place forbids. Use when: The task writes or changes an error remedy, a `hint:`, a suggested next command, or what the console offers on opening."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/a-remedy-follows-the-kind-of-directory.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — a-remedy-follows-the-kind-of-directory

## When to use this skill

- A `PreconditionError`/`UsageError` gets a remedy, or a command prints
  "run X" / "next: X".
- The console's banner, panel or palette suggests a command.
- A new command is added that needs a project (it will raise
  `notADoctrinaProject()`).

## The failure this prevents

At a workspace root the console opened on `/work`, `/close` and
`@spec:` — commands that fail there — and their error said
"run doctrina init first", the one thing AGENTS.md and the workspace spec
forbid at a workspace root (change 0264). The remedy had been written for
the common case, a directory with no project, and was printed in every
other one.

## Procedure

1. Ask where the message can be printed: a project, a workspace root
   (`isWorkspaceDir(cwd)`), a clone of a shadowed repository, a directory
   with no project. Write what is TRUE in each.
2. For "needs a project", raise `notADoctrinaProject()` from
   `lib/exit-codes.js` — never a new string. At a workspace root it names
   the repository and `doctrina delivery new`; elsewhere `doctrina init`.
3. For the console, offer per `panel.kind`: deliveries at a workspace
   root, `/init` and `/onboard` where there is no project, a project's
   loop in a project (`banner()` in `lib/console-view.js`).
4. Test each kind: run the command in a workspace root and assert the
   remedy does not contain `doctrina init`
   (`test/a-auditoria-do-console-pelo-terminal.test.js` shows the shape).
5. Inside the console, prefer the console's words: an unknown command
   names `/help` and the closest command, not `doctrina --help`.

## Anti-patterns

- A remedy string written once and printed everywhere.
- Testing a message only in a fresh directory: the workspace root and the
  shadowed clone are where the wrong advice does damage.
- A console that suggests a command it never ran in that kind of
  directory.
