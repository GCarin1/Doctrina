---
name: a-green-mark-states-a-result
description: "Make every ✓, \"ok\", \"covered\" or \"verified\" a view prints say that something ran and passed — never that it is configured, counted, or that a file exists. Use when: The task adds or changes a gate, a status line, a panel or a header that shows a check mark or a pass/fail state, or what counts as evidence for a criterion."
---
<!-- doctrina:skill-export — generated from .doctrina/skills/a-green-mark-states-a-result.md by `doctrina index rebuild`; edit that file, not this one. -->

# Skill — a-green-mark-states-a-result

## When to use this skill

- A view shows a gate as ok/warn/fail: the console header and panel,
  `status`, `prime`, `doctor`, a badge.
- Code decides what proves an acceptance criterion (`coverage-model.js`,
  `criteria.js`), or adds a criterion mark.
- A summary prints a count next to a ✓.

## The failure this prevents

Two marks said "green" about things nobody had checked (change 0269):

- The console showed `verify ✓ 3 checks` while every one of the three
  failed. The ✓ meant "verify.json is valid"; the number was how many
  checks it declared. A person read it as "the build passes".
- `coverage --strict` counted a criterion "[verified] … — verified by
  `AGENTS.md`" as proven: the file existed, so the claim held. Nothing
  had been run.

## Procedure

1. Name what the mark asserts, in one sentence, before drawing it: "the
   last run of verify passed on this code". If the sentence is about
   configuration or presence, the mark is not green — it is "off", "not
   run", or a count without a ✓.
2. Read the result from where the run left it. `doctrina verify` keeps its
   last run (`recordRun`/`lastRun` in `lib/verify-cache.js`) with the
   fingerprint it ran on: show failed with the failed checks, "changed
   since" when the code moved, "not run" when there is none.
3. Evidence is what ran. A `[verified]`/`[property]` criterion is proven
   by a test file, a file a verify check runs, or a named
   `verify:<check>`. When reading a file IS the proof — a manifest, a
   template, a page of docs — the criterion says so with `[inspected]`,
   and every report counts it apart.
4. Test the mark against a failure: a verify that fails, a criterion
   citing a non-test file. The test that only covers the green path is
   how both defects shipped.

## Anti-patterns

- `state: "ok"` because a config file parsed.
- A ✓ next to a number of things that exist.
- Accepting "the file exists" as proof of a behaviour.
- Fixing a red criterion by rewording it until a file it cites exists —
  the workaround the person reporting change 0269 had to use.
