// @ts-check
// Change 0300: after a close stopped at coverage, `next` recommended the same
// close again ("applied but not archived"), and an agent ran it into the
// same wall. `next` now names what the coverage step of that close refuses —
// the criteria the change writes with no proof, and the spec file — and does
// not offer that close to `next --run`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("next names the coverage a close will stop at, and keeps that close from next --run", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0300-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "qa"]);
    run(["spec", "new", "pausa"]);
    const specPath = path.join(dir, ".doctrina", "specs", "pausa", "spec.md");
    writeFileSync(specPath, readFileSync(specPath, "utf8")
      .replace("**Status:** draft", "**Status:** active")
      .replace("**Implementation:** planned", "**Implementation:** implemented")
      .replace(/\*\*Realizes:\*\*.*$/m, "**Realizes:** n/a — test")
      .replace(/### Ubiquitous\n\n-\n/, "### Ubiquitous\n\n- O sistema deve permitir pausar por até 60 dias.\n")
      .replace("1. [unverified] <observable signal>", "1. [unverified] uma pausa de 60 dias é aceita"));
    run(["index", "rebuild"]);
    run(["work", "pausa de 90 dias", "--id", "0001-pausa", "--capability", "pausa", "--quiet"]);
    const d = run(["change", "delta", "0001-pausa", "pausa", "--criterion", "[unverified] uma pausa de 90 dias é aceita", "--bump", "minor"]);
    assert.equal(d.status, 0, d.stdout + d.stderr);
    const ch = path.join(dir, ".doctrina", "changes", "0001-pausa");
    writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [x] pausa de 90 dias na spec\n");
    writeFileSync(path.join(ch, "proposal.md"), readFileSync(path.join(ch, "proposal.md"), "utf8")
      .replace("<!-- The shape of the change: artifacts created or modified, specs affected. -->", "- spec pausa: 90 dias."));
    const applied = run(["change", "apply", "0001-pausa"]);
    assert.equal(applied.status, 0, applied.stdout + applied.stderr);

    const next = run(["next"]);
    assert.match(next.stdout, /its coverage step stops at pausa #2/);
    assert.match(next.stdout, /edit \.doctrina\/specs\/pausa\/spec\.md/);
    assert.doesNotMatch(next.stdout, /pausa #1/, "the baseline criterion it does not write is carried");
    const json = JSON.parse(run(["next", "--json"]).stdout);
    const close = (json.actions ?? json.data?.actions ?? []).find((/** @type {any} */ a) => a.id === "change-archive-pending");
    assert.ok(close, JSON.stringify(json).slice(0, 400));
    assert.equal(close.runnable, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
