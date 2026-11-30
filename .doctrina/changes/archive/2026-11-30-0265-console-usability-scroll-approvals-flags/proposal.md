# Change 0265-console-usability-scroll-approvals-flags — Console usability: scroll, approvals, flags

- **Status:** applied
- **Applied:** 2026-11-30
- **Date:** 2026-11-30
- **Owner:**
- **Lane:** product (confident; signals: allow)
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

After change 0264 the console rendered well and still failed the person using it, as the person who uses it put it: no scroll, no LLM, no commands with `--`. Reproduced on a pty and with the real Claude Code:

1. The console holds the alternate screen, so the terminal's own scrollback is out of reach, and without mouse reporting a terminal turns the wheel into ↑/↓ there — which walked the input history. Only pgup/pgdn scrolled.
2. An agent in non-interactive mode cannot ask. Every call outside its settings — a test run, `git`, `ls` — was refused, and the console only said "add a rule in the agent's settings": the console offered no way to approve one.
3. Nothing named a command's flags, and a line typed as in the terminal (`doctrina status --json`, `--help`) went to the agent as a request.

## What

- `commands/ui.js`: mouse reporting (SGR 1000/1006) on entering, off on leaving; the scroll clamped to what the frame can show; the approved rules on the agent's command line and in the saved choices; a command's `--help` read once for its flags.
- `lib/console-model.js`: the wheel as keys; numbered refused rules and `/allow` (`<n>`, `all`, `<rule>`, `clear`), resuming the conversation; the flag list after `-`; a line starting with `doctrina` or `--` run as the command and shown as typed.
- `lib/agent-bridge.js`: `permissionRule`; `allows` and `allowed` for Claude Code (`--allowedTools`) and Copilot (`--allow-tool`).
- `lib/console-prefs.js`: approved rules kept per directory and agent; `lib/console-view.js`: the frame returns its scroll limit, the flag list's title.
- Spec `console` (minor); test `o-console-rola-aprova-e-completa-flags.test.js`; three new scenarios in `scripts/console-audit.py`; skill `a-print-mode-agent-is-approved-from-the-console` and a usability checklist in `audit-the-console-through-a-real-terminal`.

## Scope boundaries

- No flag that skips an agent's approvals; no rule written into the project's agent settings.
- Agents whose non-interactive mode reports no refusals (Cursor, Codex, Gemini, opencode) keep their own settings as the place to allow a call.
- Text selection keeps the terminal's own modifier (shift, ⌥ on macOS); the console draws no selection of its own.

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

<!-- doctrina:applied-deltas specs/console/delta.md=80567bd2,bfa7d56a,4ab8458a,84db339b,d958750a,a50d47c1,b33f5a78,d90b5a5b -->
