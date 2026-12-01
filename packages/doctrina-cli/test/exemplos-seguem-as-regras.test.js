// @ts-check
// Change 0294: every ops example showed an [unverified] criterion citing
// proof — the opposite of the rule the spec template teaches — the delta
// template never named replace-criterion, and product.md had no place for
// the Open questions the absorb playbook asks for.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const UNVERIFIED_WITH_PROOF = /\[unverified\][^\n`]*— verified by `/;

test("no example shows an [unverified] criterion citing proof; the delta names replace-criterion; product.md has Open questions", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0294-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "pausa"]);
    const work = run(["work", "pausa de 90 dias", "--id", "0001-pausa", "--capability", "pausa"]);
    assert.doesNotMatch(work.stdout, UNVERIFIED_WITH_PROOF, "the work playbook");
    assert.doesNotMatch(run(["change", "--help"]).stdout, UNVERIFIED_WITH_PROOF, "change --help");
    const delta = readFileSync(path.join(dir, ".doctrina", "changes", "0001-pausa", "specs", "pausa", "delta.md"), "utf8");
    assert.doesNotMatch(delta, UNVERIFIED_WITH_PROOF, "the delta template");
    assert.match(delta, /replace-criterion 3: \[unverified\] the signal, reworded in place/);
    assert.match(readFileSync(path.join(dir, ".doctrina", "product.md"), "utf8"), /^## Open questions$/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
