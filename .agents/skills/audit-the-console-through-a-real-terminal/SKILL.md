---
name: audit-the-console-through-a-real-terminal
description: "Drive `doctrina ui` through a real pseudo-terminal, with a fake and a real agent, before a console change ships — the tests drive the model, not what a person sees. Use when: The task changes anything under packages/doctrina-cli/src/commands/ui.js or src/lib/{console-model,console-view,console-state,console-prefs,console-room,agent-bridge}.js, or a command whose output the console shows."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/audit-the-console-through-a-real-terminal.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — audit-the-console-through-a-real-terminal

## When to use this skill

- A change touches the console: `commands/ui.js`, `lib/console-*.js`,
  `lib/agent-bridge.js`.
- A change alters what a command prints in a way the console shows
  (playbooks, help, error remedies), or how an agent is started.
- Before a release that carries console work.

## The failure this prevents

The console's tests feed keys to its model and read an in-process screen.
They passed while a person, in a real terminal, met seven defects (change
0264): the agent the console started found no `doctrina` at all and
spent six turns looking for it; a workspace root opened on commands that
fail there and advised `doctrina init`; every playbook came out in ragged
fragments; the no-agent message blamed the wrong thing; lists lost their
alignment; a notice was glued to the hints; a typo started a process.
None needs exotic input — opening the console in a workspace, a terminal
under 110 columns, `DOCTRINA_AGENT=none`, `npx doctrina-cli`.

## Procedure

1. Install the terminal emulator once: `python3 -m pip install pyte`.
2. Run the audit: `python3 scripts/console-audit.py`. It builds a
   throwaway project, workspace and fake agent, drives the real console on
   a pty (raw mode, resizes, ctrl keys, the agent process) and exits 1 when
   any check fails. The machine's own `doctrina` is kept off PATH on
   purpose — as under `npx`.
3. With Claude Code installed, also run `--real-agent` once: one small
   request to the real binary. It is the only check of what the real
   agent's stream, refusals and tool calls look like.
4. Read the frames, not only the verdicts: `--frames <dir>` writes the
   last frame of every scenario; `--show "<scenario>"` prints one. Look at
   widths below 110 columns, where the conversation is narrower than the
   CLI's own wrapping.
5. A defect found by eye becomes a scenario and a check in
   `scripts/console-audit.py` AND a test in
   `packages/doctrina-cli/test/` — the harness for the next audit, the
   test for CI (which has no pyte).
6. Prove the check catches it: run the harness against the code without
   the fix (`git stash push -- packages/doctrina-cli/src`, run,
   `git stash pop`) and see it fail.
7. Walk the person's job, not the screen. Change 0264 left a console that
   rendered well and still failed the person using it (change 0265): the wheel
   walked the input history, the agent was refused every command with no
   way to approve it, and a command's flags were nowhere to be found. Ask
   of every console change, with the harness or by hand:
   - Can the person READ back — wheel, pgup/pgdn — a long answer?
   - Can the agent DO the work — run a test, `git`, `ls` — once the
     person approves it from the console (`/allow`)?
   - Can the person FIND and type a command the way they know it — a
     flag after `-`, `doctrina status --json` typed as in the terminal?
   - Does each of these survive the real agent (`--real-agent`)?
8. Then the paths a short session never takes (change 0267): a session
   long enough to reach thousands of entries (does a key still show at
   once?), two consoles in one directory (does one wipe what the other
   saved?), and a sentence in the person's own words that looks like the
   console's syntax ("doctrina me ajude…", a line starting with `-`).
   Each new syntax the console accepts is checked against the requests that
   look like it.

## Anti-patterns

- Calling the console done because `node --test` is green: the model
  test cannot see a PATH, a resize signal, a real agent or the alternate
  screen.
- Auditing only at the default width of your own terminal. The defects
  of change 0264 showed at 100 columns and below.
- Auditing with `doctrina` on PATH: it hides the agent that cannot find
  the console's CLI.
- Testing the agent only with the fake one: the real Claude Code is what
  showed that a missing `doctrina` costs six turns and a `find /`.
- Judging the console by its frames: a frame that looks right says
  nothing about whether the person can scroll, approve or find a flag.
