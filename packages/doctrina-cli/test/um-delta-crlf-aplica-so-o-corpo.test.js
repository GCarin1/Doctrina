// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

// AN ADDED DELTA WRITES ITS BODY, NOT ITSELF — ON EVERY LINE ENDING.
//
// `change apply` found the spec body after the delta's `---` separator by
// looking for "\n---\n". A CRLF delta has no such sequence, so the whole
// delta — its Operation header, the template's instructional comment, the
// `<!-- delta body below -->` marker — was written as the new spec, and a
// later gate tripped over an ADR the template comment happens to cite.

const here = path.dirname(fileURLToPath(import.meta.url));
const cliEntry = path.resolve(here, "..", "src", "index.js");

function runCli(args, cwd) {
  return spawnSync(process.execPath, [cliEntry, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" },
  });
}

const BODY = [
  "# Spec — Billing",
  "",
  "**Capability:** billing",
  "**Status:** draft",
  "**Version:** 0.1.0",
  "",
  "## Purpose",
  "",
  "Charge customers.",
  "",
].join("\n");

const delta = (eol) => [
  "# Spec Delta — capability: billing",
  "",
  "**Operation:** ADDED",
  "**Target spec on apply:** `.doctrina/specs/billing/spec.md`",
  "",
  "<!--",
  "Template guidance that cites ADR 0007.",
  "-->",
  "",
  "---",
  "",
  "<!-- delta body below -->",
  "",
  BODY,
].join("\n").replace(/\n/g, eol);

for (const [label, eol] of [["LF", "\n"], ["CRLF", "\r\n"]]) {
  test(`an ${label} ADDED delta writes only the spec body`, () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-delta-eol-"));
    try {
      assert.equal(runCli(["init", "--non-interactive", "--project-name", "Acme"], dir).status, 0);
      const made = runCli(["change", "new", "0001-billing", "Billing"], dir);
      assert.equal(made.status, 0, made.stdout + made.stderr);
      const deltaDir = path.join(dir, ".doctrina", "changes", "0001-billing", "specs", "billing");
      mkdirSync(deltaDir, { recursive: true });
      writeFileSync(path.join(deltaDir, "delta.md"), delta(eol));
      const r = runCli(["change", "apply", "0001-billing", "--force"], dir);
      const spec = readFileSync(path.join(dir, ".doctrina", "specs", "billing", "spec.md"), "utf8");
      assert.ok(spec.startsWith("# Spec — Billing"), `${r.stdout}${r.stderr}\n--- spec:\n${spec.slice(0, 200)}`);
      assert.doesNotMatch(spec, /Operation|delta body below|ADR 0007/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

// A close that stopped after its apply is resumed by running the close
// again, as its own stop message says. The structure step used to refuse
// that resume: the ADDED target "already has real content" — the content
// the apply had just written.
test("a close resumed after its apply passes the structure step", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-resume-"));
  try {
    assert.equal(runCli(["init", "--non-interactive", "--project-name", "Acme"], dir).status, 0);
    assert.equal(runCli(["change", "new", "0001-billing", "Billing"], dir).status, 0);
    const deltaDir = path.join(dir, ".doctrina", "changes", "0001-billing", "specs", "billing");
    mkdirSync(deltaDir, { recursive: true });
    writeFileSync(path.join(deltaDir, "delta.md"), delta("\r\n"));
    const changeDir = path.join(dir, ".doctrina", "changes", "0001-billing");
    const proposal = readFileSync(path.join(changeDir, "proposal.md"), "utf8").replace(/\r\n/g, "\n")
      .replace(/## Why\n\n[\s\S]*?\n## What\n\n<!--[\s\S]*?-->/, "## Why\n\nInvoices are summed by hand.\n\n## What\n\nA billing spec.");
    writeFileSync(path.join(changeDir, "proposal.md"), proposal);
    writeFileSync(path.join(changeDir, "tasks.md"), "# Tasks\n\n- [x] Write the billing spec\n");
    const applied = runCli(["change", "apply", "0001-billing"], dir);
    assert.equal(applied.status, 0, applied.stdout + applied.stderr);
    const r = runCli(["close", "0001-billing"], dir);
    assert.doesNotMatch(r.stdout + r.stderr, /has real content/);
    assert.match(r.stdout, /already applied — the integrity checks still hold/, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout + r.stderr, /close stopped at "structure"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
