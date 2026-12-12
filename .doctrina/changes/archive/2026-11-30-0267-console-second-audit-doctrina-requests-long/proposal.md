# Change 0267-console-second-audit-doctrina-requests-long — Console second audit: doctrina requests, long conversations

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

A second audit of the console, after changes 0264–0266, on the paths a short session never takes. The harness passed whole; the real Claude Code went through a refusal, `/allow 1` and the command it then ran. Three defects remained:

1. A request in the person's own words that starts with the word "doctrina" — "doctrina me ajude a criar o login" — ran as the command `/me` (the terminal-style line of change 0265 took every `doctrina …`).
2. Every frame wrapped the whole conversation again: 46 ms a frame at 5,000 entries, 186 ms at 20,000 — every key and spinner tick of a long session with an agent.
3. Two consoles open in one directory each saved the kept choices from their own copy: a model chosen in one wiped an approval just made in the other.

## What

- `lib/console-model.js`: `doctrina` followed by other words than a command or a flag is a request.
- `lib/console-view.js`: `conversationLines` keeps the wrapped lines of every entry but the trailing run of command output and wraps only that tail again; `transcriptLines` takes the lines already drawn.
- `lib/console-prefs.js`: `saveConsolePrefs(…, base)` writes only what this console changed since it read the file (`mergePrefs`), and returns what it wrote; `commands/ui.js` keeps that base and adopts what another console kept.
- Spec `console` (minor); test `a-segunda-auditoria-do-console.test.js`; two scenarios in `scripts/console-audit.py`; a step in the audit skill.

## Scope boundaries

- What the console accepts as a command otherwise: `/…`, `--…` and `doctrina <command>` keep their meaning.
- The input history is still kept for the session only.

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

<!-- doctrina:applied-deltas specs/console/delta.md=dfa59aa8,ac691e2c,6f28096b,df3f2487,d90b5a5b -->
