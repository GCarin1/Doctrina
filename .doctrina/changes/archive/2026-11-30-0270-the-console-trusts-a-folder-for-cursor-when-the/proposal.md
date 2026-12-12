# Change 0270-the-console-trusts-a-folder-for-cursor-when-the — The console trusts a folder for Cursor when the person approves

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

Cursor in print mode refuses a folder it has not trusted (Workspace Trust Required, exit 1); the console shows its advice to pass --yolo and offers no way to approve. The console recognises the refusal and the person trusts the folder with /allow, kept per directory, passed as Cursor's --trust; never --yolo or -f.

## What

- `lib/agent-bridge.js`: `parseCursor` reads Cursor's Workspace Trust refusal as the rule `trust`; Cursor's spec takes `allows: ["trust"]` and passes `--trust` once approved.
- `lib/console-model.js`: an agent may take a fixed list of approvals; the trust refusal (stdout or stderr) is listed numbered; `/allow 1` keeps it per directory and asks the refused request again.
- Console spec: one event requirement and one criterion. Docs EN/PT (`cli-reference`), skill `a-print-mode-agent-is-approved-from-the-console`.

## Scope boundaries

- Cursor's own command approvals stay in its settings; the console never passes `--yolo` or `-f`.
- **Documented surface:** n/a — names Cursor's flags to explain the refusal; no Doctrina command or flag changes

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

<!-- doctrina:applied-deltas specs/console/delta.md=9d13cbe0,112543ac,d90b5a5b -->
