---
name: a-proof-names-where-it-runs
description: "Cite a criterion's proof with where it runs — \"(on windows)\", \"(needs ENV_VAR)\" — declare the same on the verify check, and never cite a file git ignores, so a proof this machine cannot run is never read as one it ran. Use when: A criterion's proof only runs on one OS, needs an external service or environment variable, or lives next to files a .gitignore covers; or verify.json gains a check that a host cannot run."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/a-proof-names-where-it-runs.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — a-proof-names-where-it-runs

## When to use this skill

- A test runs only on Windows (COM, named pipes, MSI) or only on Linux.
- A test needs PostgreSQL, a model server, a cloud account — anything that
  makes it skip itself when absent.
- A fixture or sample sits under a folder a `.gitignore` rule covers.
- A verify check cannot run on the machine the close runs on (a Windows
  clippy target, an isolated workspace).

## Why

The AEGIS field report (milestones 0.3 to 0.9) lost releases to proofs
that read as run but were not:

- a Windows firewall test crashed with an access violation and the
  criterion stayed `[verified]` — coverage only saw that the file existed
  (P15, P18);
- a SIEM dialect test skipped itself without `AEGIS_POSTGRES_URL` and
  passed the close (P28);
- the Tauri workspace and the Windows lint never ran locally, and nothing
  said so (P19);
- a YARA sample under an ignored `samples/` passed locally and broke CI
  (P26).

## Procedure

1. Cite the proof with its condition, after the path:
   `[verified] the rule blocks — verified by \`tests/windows_fw.rs\` (on windows)`
   `[verified] both databases agree — verified by \`tests/pg.rs\` (needs AEGIS_POSTGRES_URL)`
   `doctrina coverage` then says, on a machine that cannot run it, that it
   was not run here — and counts it in its summary.
2. Declare the check the same way in `.doctrina/verify.json`:
   `{ "name": "clippy-windows", "run": "…", "on": "windows" }` — listed as
   "not run here" elsewhere, never passed in silence;
   `{ "name": "siem-pg", "run": "…", "needs": ["AEGIS_POSTGRES_URL"] }` —
   fails when the variable is unset instead of skipping.
3. In CI, set the variable and make the test refuse to skip
   (`AEGIS_REQUIRE_POSTGRES=1`-style), so the CI run is the proof.
4. Never cite a file git ignores: `coverage --strict` refuses it. Move the
   fixture, or un-ignore it (`!samples/eicar.txt`).
5. A criterion that needs two machines together (an agent on Windows, a
   controller on Linux) is proven in parts: cite each part with its
   condition, and keep the joined claim `[unverified]` until a release test
   proves it.

## Anti-patterns

- A test that returns early when its service is missing, cited without
  `(needs …)` — it is green on every machine and proves nothing on most.
- Marking a Windows-only criterion `[verified]` from Linux because the file
  exists.
- A verify check that "works on my machine" and silently does nothing on
  the CI runner, or the reverse.

## Related material

- ADR 0038 (a proof says where it runs), ADR 0034 (carried criteria).
- Skill `write-acceptance-evidence`.
- `doctrina verify --help` (WHERE A CHECK RUNS).
