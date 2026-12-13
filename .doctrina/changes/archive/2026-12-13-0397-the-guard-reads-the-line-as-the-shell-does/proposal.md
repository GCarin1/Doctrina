# Change 0397-the-guard-reads-the-line-as-the-shell-does — The guard reads the line as the shell does

- **Status:** applied
- **Applied:** 2026-12-13
- **Date:** 2026-12-13
- **Owner:**
- **Lane:** product
- **Affects specs:** safeguards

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

The hook cut a command at every space, semicolon and newline and asked of each
piece whether it named a file. It was wrong both ways. A push behind `git -C`,
inside `sh -c` or in a Python call went out unasked, nothing asked before the folder that installs
the hook was removed, and a recursive grep printed the `.env`. And it
refused ordinary work: a `sed` pattern, a commit message that mentions a file,
documentation written through a heredoc. This session alone was stopped four
times by the second kind, and a guard that stops ordinary work is one people
switch off.

## What

- lib/shell-line.js reads a line into commands, words, redirects, heredocs and substitutions and says what each argument is; the hook decides from that instead of from the pieces of the text; the attack suite gains the gaps and the false alarms found.

## Scope boundaries

- What a script does once started is not read: the hook sees the line, not the process.
- A line whose quotes do not close is read the cautious way, as before.

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each criterion this change writes cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] in a spec that declares `Implementation: planned — <why>` (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/safeguards/delta.md=9b93d4ed,5b162c02,c2a6177d,531c533d,780b20cb,230b6964,d90b5a5b -->
