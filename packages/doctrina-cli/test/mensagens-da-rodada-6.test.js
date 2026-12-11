// @ts-check
// Change 0339, dogfood round 6: four messages that stopped one step short —
// "ok" over nothing proven, a dropped anchor with no fix named, a property
// note that did not say it was advice, and a delta that rewrote the
// contract and left the version.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("coverage says nothing is proven, trace names the fix for a dropped anchor, and change delta notes a missing bump and calls the property note advice", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0339-"));
  try {
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") } });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "pausa", "--purpose", "Pausa.", "--requirement", "ubiquitous: The system shall pause a subscription for at most 60 days.",
      "--criterion", "[unverified] a pause lasts at most 60 days", "--status", "active", "--implementation", "planned — the code lives in the app", "--realizes", "n/a — reference"]);
    const cov = run(["coverage"]);
    assert.equal(cov.status, 0);
    assert.match(cov.stdout, /deferred nothing proven yet, nothing gated — 0 of 1 acceptance criteria/);
    assert.doesNotMatch(cov.stdout, /^ok /m);

    const product = path.join(dir, ".doctrina", "product.md");
    writeFileSync(product, readFileSync(product, "utf8").replace(/## Success criteria\n/, "## Success criteria\n\n- [SC1] A pause never runs past its limit.\n"));
    const trace = run(["trace"]);
    assert.match(trace.stdout, /SC1 .*dropped/);
    assert.match(trace.stdout, /hint: name the spec that delivers each dropped anchor — `doctrina spec set <capability> --realizes "SC1"`/);

    run(["work", "pause up to 90 days", "--id", "0001-p", "--capability", "pausa", "--quiet"]);
    const noBump = run(["change", "delta", "0001-p", "pausa", "--replace-requirement", "ubiquitous 1: The system shall pause a subscription for at most 90 days."]);
    assert.match(noBump.stdout, /version: the delta changes pausa's requirements or criteria and does not bump its version — add `--bump minor`/);
    const bumped = run(["change", "delta", "0001-p", "pausa", "--bump", "minor", "--requirement", "ubiquitous: The system shall return at most 100 pauses per page."]);
    assert.doesNotMatch(bumped.stdout, /version: the delta/);
    assert.match(bumped.stdout, /Advice only — the close does not ask for it\./);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
