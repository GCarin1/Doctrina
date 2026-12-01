# Change 0302-first-contact-messages — first-contact messages

- **Status:** applied
- **Applied:** 2026-12-01
- **Date:** 2026-12-01
- **Owner:**
- **Lane:** product (uncertain — a record, nothing to act on; signals: spec)
- **Affects specs:** authoring, gates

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

first-contact messages from the round-4 dogfood: intake names src/ instead of 0 candidate areas; verify --init says a seeded test check over no test file will fail; intake --converted refuses a template product.md; spec set refuses an uncited [verified] and cites the test it is given; change tick names the Verification claims it ticked; a hand-written launcher is read as the CLI it runs

## What

- `commands/intake.js`, `lib/code-inventory.js`: the summary line names the fallback folders (`fallbackAreas`); `--converted` refuses a product.md whose Vision, Problem and Target users are unwritten.
- `commands/verify.js`: `--init` warns of a test-shaped seeded check over no test file, with the `expect` example.
- `commands/spec.js`, `lib/spec-ops.js`: `--criterion <n>:verified` refuses an uncited criterion; `<n>:verified:<path>` cites it (`citeCriterion`).
- `commands/change.js`: `tick` names the Verification claims it ticked.
- `lib/install.js`: a launcher's unquoted `src/index.js` path is read.
- Two tests that converted over an empty product.md now write its Vision.

## Scope boundaries

- No command to fill spec or product sections by flag: agents write the files; noted as a later idea.
- `change tick --all` still ticks the Verification boxes; it says what they claim.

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

<!-- doctrina:applied-deltas specs/authoring/delta.md=4c44cd38,f97b2dd2,b237e84f,432bc368,8866cf45,d90b5a5b specs/gates/delta.md=8e10d878,4a7d7c3e,cce5061a,d90b5a5b -->
