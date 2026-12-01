# Change 0291-work-guesses-the-only-spec-and-ignores-a-one-word-title — work takes the only spec as its guess and a one-word title is no duplicate

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (confident; signals: new capability, spec)
- **Affects specs:** authoring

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

work misreads two cases: in a repository with one spec, a request that shares no term with it scaffolds no delta and says 'likely a new capability' (the workspace's web repository); and the duplicate check holds a new request because one archived change's one-word title (Release) is fully covered by a word of the prompt. A repository with a single spec takes it as the ranked guess, and a title of one term no longer counts as covered.

## What

- `commands/work.js`: the only spec as the marked guess, and its note. `lib/work-model.js`: title cover counts from two terms.
- The thin-prompt golden, recaptured. CHANGELOG. Authoring spec: one requirement, one criterion.

## Scope boundaries

- With two or more specs and no match, work still scaffolds nothing.
- **Documented surface:** n/a — names work to explain an effect; no command or flag changes

## Verification

<!--
How you will know the change is correctly applied. Use checkboxes: every
box here is a claim that must be PROVEN before the change is done.
`doctrina change archive` refuses to archive while any box below is
unchecked (pass --force to archive anyway and record the gap). Distinguish
"task marked done" from "verification passed" — link the evidence.
-->

- [x] Automated checks pass (`doctrina verify`, or the project's typecheck/test/build).
- [x] Each affected criterion cites the proof that exists — a test, a signed-off [manual] check — or stays [unverified] as declared debt (`doctrina coverage`).

## Open questions

<!-- List unresolved decisions. Empty if none. -->

<!-- doctrina:applied-deltas specs/authoring/delta.md=2eddacb4,6335a491,d90b5a5b -->
