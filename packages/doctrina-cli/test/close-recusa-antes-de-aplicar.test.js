// @ts-check
// Change 0284: a QA repository's close applied the delta to the spec and
// only then refused the archive over a Verification box that could not be
// ticked honestly. The close now asks the archive's question first, and
// the box asks what can be true.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("close refuses before applying while a box the archive needs is unchecked; once proven and ticked it closes", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0284-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "qa"]);
    run(["spec", "new", "pausa"]);
    const specPath = path.join(dir, ".doctrina", "specs", "pausa", "spec.md");
    writeFileSync(specPath, readFileSync(specPath, "utf8")
      .replace("**Status:** draft", "**Status:** active")
      .replace("**Implementation:** planned", "**Implementation:** planned — QA reference, no code")
      .replace(/\*\*Realizes:\*\*.*$/m, "**Realizes:** n/a — QA reference")
      .replace(/### Ubiquitous\n\n-\n/, "### Ubiquitous\n\n- O sistema deve permitir pausar por até 60 dias.\n")
      .replace("1. [unverified] <observable signal>", "1. [unverified] uma pausa de 60 dias é aceita"));
    run(["index", "rebuild"]);
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "specs", run: "node -e \"\"" }] }));
    run(["work", "pausa de até 90 dias", "--id", "0001-pausa", "--capability", "pausa", "--quiet"]);
    const ch = path.join(dir, ".doctrina", "changes", "0001-pausa");
    writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [x] pausa de 90 dias na spec\n");
    writeFileSync(path.join(ch, "proposal.md"), readFileSync(path.join(ch, "proposal.md"), "utf8")
      .replace("<!-- The shape of the change: artifacts created or modified, specs affected. -->", "- spec pausa: 90 dias.")
      // A claim no gate of the close proves (change 0307): the person ticks it.
      .replace(/(- \[ \] Automated checks pass)/, "- [ ] The product owner read the new 90-day rule.\n$1"));
    assert.equal(run(["change", "delta", "0001-pausa", "pausa",
      "--op", "replace-requirement ubiquitous 1: O sistema deve permitir pausar por até 90 dias.",
      "--op", "replace-criterion 1: [unverified] uma pausa de 90 dias é aceita", "--bump", "minor"]).status, 0);

    const proposal = readFileSync(path.join(ch, "proposal.md"), "utf8");
    assert.match(proposal, /Each criterion this change writes cites the proof that exists — a test, a signed-off \[manual\] check — or stays \[unverified\] in a spec that declares `Implementation: planned — <why>`/, "a box that can be true in a QA repository");

    const before = readFileSync(specPath, "utf8");
    const refused = run(["close", "0001-pausa"]);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /close stopped before applying anything — the archive would refuse "0001-pausa"/);
    assert.match(refused.stderr, /1 unmet verification item in proposal\.md/, "only the box no gate of the close proves");
    assert.match(refused.stderr, /nothing was written/);
    assert.equal(readFileSync(specPath, "utf8"), before, "the spec is untouched");

    const v = run(["verify"]);
    assert.equal(v.status, 0, v.stdout + v.stderr);
    run(["change", "tick", "0001-pausa", "--all"]);
    const closed = run(["close", "0001-pausa"]);
    assert.equal(closed.status, 0, closed.stdout + closed.stderr);
    // The close ticked the two boxes its gates proved.
    assert.match(closed.stdout, /ticked "Automated checks pass[^"]*" — verify passed/);
    assert.match(closed.stdout, /ticked "Each criterion this change writes[^"]*" — coverage passed/);
    assert.match(readFileSync(specPath, "utf8"), /até 90 dias/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
