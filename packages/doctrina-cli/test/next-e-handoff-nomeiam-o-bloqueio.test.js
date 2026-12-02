// @ts-check
// Change 0281: next said "applied but not archived" and handoff "tasks 3/3
// checked" while the close refused the archive over two unmet Verification
// boxes — found only by running change check or the close itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("next and handoff name the Verification boxes the archive will refuse", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0281-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "qa"]);
    run(["work", "rename the readme heading", "--chore", "--quiet"]);
    const id = readdirSync(path.join(dir, ".doctrina", "changes")).find((x) => /^\d{4}-/.test(x)) ?? "";
    const tasks = path.join(dir, ".doctrina", "changes", id, "tasks.md");
    writeFileSync(tasks, readFileSync(tasks, "utf8").replace(/- \[ \]\s*$/gm, "- [x] done"));
    const proposal = path.join(dir, ".doctrina", "changes", id, "proposal.md");
    writeFileSync(proposal, readFileSync(proposal, "utf8").replace(/^- \*\*Status:\*\* .*$/m, "- **Status:** applied"));

    const next = run(["next"]).stdout;
    assert.match(next, new RegExp(`doctrina close ${id} — applied but not archived — the archive refuses it: .*1 unmet verification item`), next);
    // The criteria box is the close's to tick when coverage passes (change
    // 0307); "Automated checks pass" is not, while no gate is declared.
    assert.match(next, /needs a declared gate: `doctrina verify --init`/);
    const handoff = run(["handoff"]).stdout;
    assert.match(handoff, /- proposal verification: 2 unchecked — the archive refuses the change until each is proven and ticked/);
    assert.match(handoff, /- \[ \] Automated checks pass/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
