// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sliceSpec, adrDigest } from "../src/lib/context-slice.js";
import { terms } from "../src/lib/lexicon.js";

// THE READ PACK IS LEAN BY DEFAULT (change 0216).
//
// A field review: the agent skipped `context` and took `prime` as enough.
// Measured here, `context gates --concat` was ~40k tokens — AGENTS.md again,
// the whole spec, sixteen whole ADRs — and `--for` cut nothing below the
// 50k budget. Skipping it was the rational choice. Now the hub is not
// repeated, ADRs are digests, and `--for` slices the spec; `--full` restores.

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..", "..");
const cliEntry = path.resolve(here, "..", "src", "index.js");
const pack = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, "context", ...args, "--concat"], {
  cwd: repoRoot, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" },
}).stdout;
const tokens = (/** @type {string} */ s) => Math.round(s.length / 4);

test("a task's pack on this repository fits in 10k tokens, and --full is the whole text", () => {
  const lean = pack(["gates", "--for", "verify reuse fingerprint"]);
  const whole = pack(["gates", "--for", "verify reuse fingerprint", "--full"]);
  assert.ok(tokens(lean) <= 10000, `lean pack is ~${tokens(lean)} tokens`);
  assert.ok(tokens(whole) >= 3 * tokens(lean), `--full (~${tokens(whole)}) restores the whole text`);
  assert.doesNotMatch(lean, /===== AGENTS\.md/, "the hub is not repeated");
  assert.match(whole, /===== AGENTS\.md/);
  assert.match(lean, /sliced for "verify reuse fingerprint" — \d+ of \d+ requirements and criteria kept/);
  assert.match(lean, /digest — full text: `doctrina show \d{4}`/);
  assert.match(lean, /When `verify --reuse` runs/, "the requirement the task is about survives the slice");
});

test("the slice keeps headers, Purpose and matching items, and names what it left out", () => {
  const spec = [
    "# Spec — auth", "", "**Version:** 0.1.0", "", "## Purpose", "", "Who may log in.", "",
    "## Requirements (EARS)", "", "### Ubiquitous", "", "- The system shall hash passwords.",
    "- The system shall expire a token", "  after one hour.", "- The system shall log logins.", "",
    "## Acceptance criteria", "", "1. [verified] a token expires — verified by `t`.", "2. [verified] logs — verified by `t`.", "",
    "## Out of scope", "", "Single sign-on.",
  ].join("\n");
  const r = sliceSpec(spec, terms("token expiry expire"), "x/spec.md");
  assert.ok(r);
  assert.match(r.text, /\*\*Version:\*\* 0\.1\.0/);
  assert.match(r.text, /Who may log in\./);
  assert.match(r.text, /- The system shall expire a token\n {2}after one hour\./, "an item keeps its continuation");
  assert.doesNotMatch(r.text, /hash passwords/);
  assert.equal(r.text.match(/… 1 not matching the task/g)?.length, 3, "each gap is named where it is — two requirements, one criterion");
  assert.match(r.text, /1\. \[verified\] a token expires/);
  assert.doesNotMatch(r.text, /Single sign-on/, "prose outside the lists is left out");
  assert.equal(sliceSpec(spec, terms("billing invoices"), "x"), null, "nothing matched: the spec stays whole");
});

test("an ADR digest is its title and the opening of its Decision", () => {
  const adr = "# ADR 0007 — Ops\n\n## Context\n\nLong.\n\n## Decision\n\nA delta carries an ops block.\n\n## Consequences\n\nMore.";
  const d = adrDigest(adr, "ADR 0007 — Ops", "0007");
  assert.match(d, /^# ADR 0007 — Ops\n\nA delta carries an ops block\./);
  assert.doesNotMatch(d, /Long\.|More\./);
  assert.match(d, /doctrina show 0007/);
});

// Change 0228: the change in focus enters the pack whole — and its proposal,
// tasks and every delta carried the templates' authoring comments. A change
// with eight deltas spent ~2.6k tokens repeating "For ADDED… For MODIFIED…"
// to an agent that was reading. They are left out; --full keeps them.
test("the change in focus is read without the templates' authoring comments, unless --full", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-pack-comments-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], {
    cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" },
  });
  try {
    assert.equal(run(["init", "--non-interactive", "--project-name", "Acme"]).status, 0);
    assert.equal(run(["spec", "new", "auth"]).status, 0);
    assert.equal(run(["work", "Lock the account after three failures", "--title", "lock account", "--capability", "auth", "--quiet"]).status, 0);
    assert.equal(run(["change", "delta", "0001-lock-account", "auth",
      "--requirement", "event: When a third wrong password arrives, the system shall lock the account."]).status, 0);
    const lean = run(["context", "auth", "--for", "lock the account", "--concat"]).stdout;
    assert.match(lean, /delta\.md \(open change: 0001-[^)]* — comments left out\)/);
    assert.match(lean, /append-requirement event: When a third wrong password arrives/, "the ops survive");
    assert.doesNotMatch(lean, /For ADDED: include the full new spec body/, "the template's instructions do not");
    const whole = run(["context", "auth", "--for", "lock the account", "--concat", "--full"]).stdout;
    assert.match(whole, /For ADDED: include the full new spec body/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Change 0327: an ADDED delta in the change in focus is a whole spec; a split
// that moved forty requirements put every one of them in each pack of the
// source capability, and this repository's own gates pack crossed 10k.
test("an ADDED delta of the change in focus is sliced for the task like a spec", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0327-"));
  try {
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "billing"]);
    run(["work", "split invoices out of billing", "--id", "0001-split", "--capability", "billing", "--quiet"]);
    const reqs = Array.from({ length: 30 }, (_, i) => `- When invoice event ${i} happens, the system shall record ledger entry ${i}.`).join("\n");
    const { mkdirSync, writeFileSync } = /** @type {typeof import("node:fs")} */ (/** @type {unknown} */ (globalThis.process.getBuiltinModule("node:fs")));
    mkdirSync(path.join(dir, ".doctrina", "changes", "0001-split", "specs", "invoices"), { recursive: true });
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-split", "specs", "invoices", "delta.md"),
      `# Spec Delta — capability: invoices\n\n**Operation:** ADDED\n\n---\n\n# Spec — Invoices\n\n**Capability:** invoices\n\n## Purpose\n\nInvoices.\n\n## Requirements (EARS)\n\n### Event-driven\n\n${reqs}\n- When a refund is issued, the system shall void the invoice.\n\n## Acceptance criteria\n\n1. [unverified] a refund voids it\n`);
    const out = spawnSync(process.execPath, [cliEntry, "context", "billing", "--for", "split invoices refund void", "--concat"], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } }).stdout;
    assert.match(out, /invoices\/delta\.md \(open change: 0001-split — sliced: \d+ of 32 items match\)/);
    assert.match(out, /shall void the invoice/, "the item the task is about survives");
    assert.doesNotMatch(out, /record ledger entry 17\./, "the rest is named, not repeated");
    // A parked change is read without the template's comments too.
    run(["work", "tidy the readme", "--chore", "--id", "0002-tidy", "--quiet"]);
    const two = spawnSync(process.execPath, [cliEntry, "context", "billing", "--for", "split invoices refund void", "--concat"], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } }).stdout;
    const parked = two.split(/^=====/m).find((p) => p.includes("0002-tidy/proposal.md")) ?? "";
    assert.match(parked, /\(parked\)/);
    assert.doesNotMatch(parked, /<!--/, "no authoring comment in a parked entry");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
