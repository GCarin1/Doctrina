// @ts-check
// Change 0280: a delta's problems surfaced after the archive — an unwanted
// requirement with no negation warned only at the close's validate, and a
// replaced value (60 → 90 days) stayed in the spec's prose with no warning.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { newEarsFindings, staleProse } from "../src/lib/delta-advice.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const SPEC = (/** @type {string} */ days, /** @type {string} */ maturity) => `# Spec — pausa

**Capability:** pausa
**Version:** 0.1.0

## Purpose

O cliente pausa a assinatura por até ${maturity} dias, uma vez por ano.

## Requirements (EARS)

### Ubiquitous

- O sistema deve permitir pausar por até ${days} dias, uma vez por ano.

### Unwanted-behavior (must-not)

- O sistema não deve cobrar durante a pausa.

## Acceptance criteria

1. [unverified] uma pausa de ${days} dias é aceita

## Maturity

Pausa de até ${maturity} dias desde o lançamento.
`;

test("prose that still cites a replaced value is found, and only that", () => {
  const found = staleProse(SPEC("60", "60"), SPEC("90", "60"));
  assert.deepEqual(found.map((f) => [f.section, f.token]), [["Purpose", "60 dias"], ["Maturity", "60 dias"]]);
  // A criterion the delta did not touch is as stale as a paragraph.
  const reqOnly = SPEC("60", "90").replace("até 60 dias, uma vez por ano.\n\n### Unwanted", "até 90 dias, uma vez por ano.\n\n### Unwanted");
  assert.deepEqual(staleProse(SPEC("60", "90"), reqOnly).map((f) => [f.section, f.token]), [["Acceptance criteria", "60 dias"]]);
  assert.deepEqual(staleProse(SPEC("60", "60"), SPEC("90", "90")), [], "prose rewritten in the same change");
  assert.deepEqual(staleProse(SPEC("60", "60"), SPEC("60", "60")), [], "nothing replaced");
});

test("an EARS shape the delta writes wrong is found before the close", () => {
  const bad = SPEC("60", "60").replace("- O sistema não deve cobrar durante a pausa.", "- O sistema não deve cobrar durante a pausa.\n- O sistema deve avisar quando a pausa terminar.");
  const f = newEarsFindings(SPEC("60", "60"), bad);
  assert.equal(f.length, 1);
  assert.match(f[0].message, /Unwanted-behavior: falta a negação/);
  assert.deepEqual(newEarsFindings(SPEC("60", "60"), SPEC("90", "60")), [], "an unchanged requirement is not news");
});

test("change delta and change check say both, through the CLI", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0280-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    run(["init", "--non-interactive", "--project-name", "qa"]);
    run(["spec", "new", "pausa"]);
    writeFileSync(path.join(dir, ".doctrina", "specs", "pausa", "spec.md"), SPEC("60", "60"));
    run(["index", "rebuild"]);
    run(["work", "pausa de até 90 dias", "--id", "0001-pausa", "--capability", "pausa", "--quiet"]);
    const d = run(["change", "delta", "0001-pausa", "pausa",
      "--op", "replace-requirement ubiquitous 1: O sistema deve permitir pausar por até 90 dias, uma vez por ano.",
      "--requirement", "unwanted: O sistema deve avisar quando a pausa terminar."]);
    assert.equal(d.status, 0, d.stderr);
    assert.match(d.stdout, /Unwanted-behavior: falta a negação/);
    assert.match(d.stdout, /:\d+ Purpose still says "60 dias", which the delta replaced — edit that line of the spec itself/);
    assert.match(d.stdout, /Acceptance criteria still says "60 dias"/);
    assert.match(d.stdout, /Maturity still says "60 dias"/);
    const ck = run(["change", "check", "0001-pausa"]);
    assert.match(ck.stdout, /Maturity still says "60 dias"/);
    assert.ok(readFileSync(path.join(dir, ".doctrina", "specs", "pausa", "spec.md"), "utf8").includes("60 dias"), "advice only — nothing is rewritten for the author");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Change 0325: a spec split removed requirements and criteria, and every
// criterion after a removed one was renumbered — read as a rewrite, each
// printed its number as a stale value (48 findings for "1").
test("a removal and the renumbering it causes are not a replaced value", async () => {
  const { staleProse } = await import("../src/lib/delta-advice.js");
  const before = "# S\n\n## Purpose\n\nRetries 3 times; see `change check`.\n\n## Requirements (EARS)\n\n### Ubiquitous\n\n- The system shall run `change check` before apply.\n- The system shall retry 3 times.\n\n## Acceptance criteria\n\n1. [verified] check runs — verified by `t/a.js`\n2. [verified] retries 3 times — verified by `t/b.js`\n";
  const after = "# S\n\n## Purpose\n\nRetries 3 times; see `change check`.\n\n## Requirements (EARS)\n\n### Ubiquitous\n\n- The system shall retry 3 times.\n\n## Acceptance criteria\n\n1. [verified] retries 3 times — verified by `t/b.js`\n";
  assert.deepEqual(staleProse(before, after), []);
});
