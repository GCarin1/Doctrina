# Change 0264-console-audit-fixes — Console audit fixes

- **Status:** applied
- **Applied:** 2026-11-30
- **Date:** 2026-11-30
- **Owner:**
- **Lane:** product
- **Affects specs:** console, workspace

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

The console was audited through a real pseudo-terminal, as a person uses it, and with the real Claude Code binary. The earlier tests drive the model and an in-process screen, and none of these showed there:

1. The agent the console starts did not find `doctrina` when the console was not opened from a `doctrina` on PATH (`npx doctrina-cli`, a devDependency, a checkout): Claude Code spent six turns and a `find /` before answering "command not found". With an older copy first on PATH, the agent ran another version than the console.
2. At a workspace root the console opened on `/work`, `/close` and `@spec:`, which fail there, and their error advised `doctrina init`, which a workspace root must never run.
3. Output the CLI had already wrapped at ~72 columns was wrapped again at the conversation's width, leaving a word or two on a line after every line below a 110-column terminal; every line also lost its own indent.
4. With `DOCTRINA_AGENT=none` the console blamed a PATH that held Claude Code, and listed four of the six agents of the catalog.
5. The help and `/agent` lists wrapped back to the margin instead of under their descriptions.
6. "press ctrl+c again to leave" was glued to the hints, cut short with "…".
7. An unknown command started a process that advised `doctrina --help`.

## What

- `lib/agent-bridge.js`: `withConsoleCli` writes a launcher for the console's own CLI under `$DOCTRINA_HOME/console-bin/` and puts it first on the agent's PATH; `commands/ui.js` starts every agent with it.
- `lib/console-view.js`: the opening banner follows the kind of directory; `reflow` joins prose already wrapped, `hangOf`/`indented` keep a line's indent and continue it under its text; a notice stands alone when it does not fit beside the hints; a tiny window says so in whole words.
- `lib/console-model.js`: the no-agent message names its real cause; an unknown command starts nothing and names the closest one.
- `lib/exit-codes.js`: `notADoctrinaProject` at a workspace root names the repository and `doctrina delivery new` instead of `doctrina init`.
- Specs `console` (minor) and `workspace` (minor); test `a-auditoria-do-console-pelo-terminal.test.js`; four project skills so the classes of defect found here are checked before the next one ships, and `scripts/console-audit.py`, the harness the audit ran.

## Scope boundaries

- What each command prints: the console shows it better, it does not rewrite it.
- Markdown tables in an agent's answer stay as the agent wrote them.
- The other messages that name `doctrina …` inside the console keep the CLI's wording.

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

<!-- doctrina:applied-deltas specs/console/delta.md=39a27dd8,19413ecd,69fe1b5b,1b039d2a,4f448857,34cbbfb4,d8068926,d90b5a5b specs/workspace/delta.md=4e6de0ae,c0b74326,d90b5a5b -->
