---
name: a-print-mode-agent-is-approved-from-the-console
description: "Give an agent started in its non-interactive mode a way to be approved from the console — refused calls listed as rules, /allow, the conversation resumed — instead of a refusal the person cannot act on. Use when: The task changes how the console starts an agent, reads its result or denials, adds an agent to the catalog, or touches /allow."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/a-print-mode-agent-is-approved-from-the-console.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — a-print-mode-agent-is-approved-from-the-console

## When to use this skill

- An agent is added to the catalog in `lib/agent-bridge.js`, or the
  command line of one changes.
- The console's handling of an agent's result, refusals or session
  changes (`agentEvent` in `lib/console-model.js`).
- Someone proposes a "skip permissions" or "yolo" flag so the agent
  "just works".

## The failure this prevents

An agent in print mode (`claude -p`, `copilot -p`, `codex exec`) cannot
ask the person anything. Every call outside its settings is refused. The
console only said "add a rule in the agent's settings", so the agent was left to
edit files and run `doctrina` and nothing else — no test run, no `git`, no
`ls` — and the person judged the console unusable: "I can't use the LLM
through it" (change 0265). The opposite fix, a flag that skips the
approvals, is forbidden by the console spec.

## Procedure

1. Read the refusals from the agent's own result. Claude Code's
   `stream-json` result carries `permission_denials`; turn each into the
   rule that lets it through with `permissionRule` — the exact command for
   Bash (`Bash(npm test)`, never a prefix), the domain for WebFetch, the
   tool name otherwise.
2. Mark an agent whose command line takes approved rules with
   `allows: true` and receive them in `args(prompt, { allowed })`:
   Claude Code adds them after `--allowedTools`, Copilot inside
   `--allow-tool=`. An agent that cannot take them stays `allows` unset —
   the console then names its own settings instead.
3. In the console, show each refusal once, numbered, and the `/allow`
   line; `/allow <n>` keeps the rule per directory (`$DOCTRINA_HOME`,
   never the project) and, with a session, asks the agent to go on in the
   same conversation.
4. Test with a fake agent that refuses until its argv carries the rule
   (`test/o-console-rola-aprova-e-completa-flags.test.js`), and run
   `python3 scripts/console-audit.py` — the scenario "a refused call is
   approved from the console" drives the whole loop on a pty.
5. Check no command line carries an approval-skipping flag: the tests
   grep for `dangerously`, `bypassPermissions`, `--yolo`,
   `skip-permissions`.

## A refusal that is not a call: Cursor's Workspace Trust (change 0270)

`cursor-agent -p` in a folder it has not trusted runs nothing: it prints
the folder, "Pass --trust, --yolo, or -f if you trust this directory" and
exits 1. The console showed that advice and "Cursor exited 1", and the
person had no answer to give.

1. Recognise the refusal in the agent's own words (`parseCursor`, and
   stderr in `agentExit`) and turn it into the rule `trust`.
2. An agent that takes a fixed set of approvals lists them:
   `allows: ["trust"]`. `args` gets only those (`--trust`), and
   `/allow <rule>` for anything else names the agent's own settings.
3. The request it refused never started, so there is no session to
   resume: `/allow 1` asks the same request again.
4. Of the three flags it advises, pass only the one that answers the
   question asked. `--yolo` and `-f` approve every command — the fake
   agent in `test/o-console-confia-a-pasta-para-o-cursor.test.js` fails
   the test if it ever sees them.

## Anti-patterns

- A refusal shown with no way to act on it from where the person is.
- Approving a prefix (`Bash(npm:*)`) for one refused `npm test`: it would
  also approve `npm publish`.
- Writing the approval into the project's `.claude/settings.json`: the
  console never writes an agent's settings into the project.
- Shipping an agent "from its documentation" without ever seeing what
  its refusals look like: run it once for real (`--real-agent`).
- Following an agent's own advice to pass `--yolo`/`-f` because it is the
  shortest way past a refusal.
