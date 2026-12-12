# Change 0269-hooks-find-doctrina-verify-gate-shows-the-result — Hooks find doctrina, verify gate shows the result, inspected evidence

- **Status:** applied
- **Applied:** 2026-11-30
- **Date:** 2026-11-30
- **Owner:**
- **Lane:** product
- **Affects specs:** gates, structure, cli, docs, validation, scaffolding, console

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

A person using Doctrina in a project of their own reported three defects; each was confirmed on the current code:

1. The hooks an adapter writes (`.claude/settings.json`, `.cursor/hooks.json`) called `doctrina` by name. Installed as the project's dependency, or run through `npx`, there is none on the PATH: the hooks did nothing, and `2>/dev/null || true` kept it silent.
2. The console showed `verify ✓ 3 checks` with verify failing: the ✓ meant the configuration was valid, the number was how many checks it declared.
3. `coverage --strict` counted "[verified] … — verified by `AGENTS.md`" as proven, because the file existed. They had to reword the criterion to get past it.

## What

- Hooks: `doctrinaRunner` picks `doctrina`, `npx --no-install doctrina` or `npx --yes doctrina-cli@<version>` from where the CLI is installed, filled as `{{DOCTRINA_RUN}}` into both hook templates by `init`, `adapter add` and `upgrade`; `retireDoctrinaHooks` replaces an earlier Doctrina hook on add and takes it back on remove; Claude Code's session hook says when the primer did not run; `doctor` reports a hook whose doctrina is not found (`hookRunnerProblem`).
- Verify gate: `doctrina verify` keeps its last run (`recordRun`), failed or passed, with its fingerprint; the console's gate (`verifyGate`) shows passed, the failed checks, changed since, or not run.
- Coverage: a `[verified]`/`[property]` criterion is proven by a test, a file a verify check runs, or `verify:<check>`; otherwise it is unguarded, "verified by no test". New mark `[inspected]` (in `CRITERION_MARKS`), covered and counted apart in the report and the JSON summary; `e2e-*` scripts count as tests. This repository's ten criteria proven by reading a file are re-marked `[inspected]`, and two cite the verify check that proves them.
- Specs scaffolding, console, gates (minor), cli, docs, validation, structure (patch); test `hooks-verify-e-criterios-inspecionados.test.js`; docs EN/PT; skill `a-green-mark-states-a-result` and the hooks section of `a-process-the-console-starts-runs-its-own-doctrina`.

## Scope boundaries

- An unmarked criterion keeps today's rule: any existing file it cites covers it. Only `[verified]` and `[property]` claim a test.
- `prime` still says "N verify checks" — a count, worded as one, with no ✓.
- Hooks already installed change only when the adapter is added again; `doctor` names the ones that would not run.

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

<!-- doctrina:applied-deltas specs/cli/delta.md=1e1947a8,318f2494,85dcbc28,e7c38c12 specs/console/delta.md=ea8e6d0c,94dfa9dc,d90b5a5b specs/docs/delta.md=c1e02488,63378fe1,e7c38c12 specs/gates/delta.md=4f95ae1e,e98c9528,c525077a,fb732d49,d90b5a5b specs/scaffolding/delta.md=06a65b03,31f5b867,64adaae8,d90b5a5b specs/structure/delta.md=b4b366ea,e7c38c12 specs/validation/delta.md=ccf1a367,9fde363a,39313506,1e1947a8,e7c38c12 -->
