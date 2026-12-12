# Change 0274-doctrina-help-prints-the-help-help-prints — doctrina help prints the help --help prints

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain)
- **Affects specs:** cli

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

doctrina help answers unknown command: an agent that types help, as most CLIs take it, has to discover --help per subcommand. Make doctrina help, doctrina help <command> and doctrina help <command> <subcommand> print the same help as --help.

## What

- `src/index.js`: `help` (`COMMAND_ALIASES` in `lib/commands.js`) rewrites to `--help` before dispatch; the top help names it.
- `scripts/check-docs.js` knows the alias. CLI spec: one requirement, one criterion. cli-reference EN/PT.

## Scope boundaries

- A subcommand's help is still its command's whole help, as `--help` prints it.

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

<!-- doctrina:applied-deltas specs/cli/delta.md=aa640f54,9a42e670,d90b5a5b -->
