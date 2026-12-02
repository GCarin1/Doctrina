// @ts-check
// Change 0307 (ADR 0035): `change tick --all` ticked "Automated checks pass"
// before verify ever ran, and four dogfood runs read it as a claim made
// before its proof. The close runs verify and coverage anyway: it ticks the
// box each answers when that gate passes. `--all` leaves those boxes for it;
// `change archive` by hand, which runs no gate, still asks for every box.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("tick --all leaves the gate-proven boxes for the close; check says so; a hand archive still needs them", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0307-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "loja"]);
    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "specs", run: "node -e \"\"" }] }));
    run(["work", "tidy the readme", "--chore", "--id", "0001-tidy", "--quiet"]);
    const ch = path.join(dir, ".doctrina", "changes", "0001-tidy");
    writeFileSync(path.join(ch, "tasks.md"), "# Tasks\n\n- [ ] tidy the readme\n");
    writeFileSync(path.join(ch, "proposal.md"), readFileSync(path.join(ch, "proposal.md"), "utf8")
      .replace("<!-- The shape of the change: artifacts created or modified, specs affected. -->", "- README heading tidied."));

    const all = run(["change", "tick", "0001-tidy", "--all"]);
    assert.equal(all.status, 0, all.stdout + all.stderr);
    assert.match(all.stdout, /ticked 1 box/);
    assert.match(all.stdout, /boxes \d, \d are left for `doctrina close 0001-tidy`, which ticks each when verify and coverage pass/);
    assert.match(readFileSync(path.join(ch, "proposal.md"), "utf8"), /- \[ \] Automated checks pass/, "not ticked before its proof");

    assert.match(run(["change", "tick", "0001-tidy"]).stdout, /no unchecked boxes left for you — boxes \d, \d are left for `doctrina close 0001-tidy`/);
    const check = run(["change", "check", "0001-tidy"]);
    assert.match(check.stdout, /the close ticks it when verify passes/);
    assert.match(check.stdout, /archive gate clear/);

    const archive = run(["change", "archive", "0001-tidy"]);
    assert.equal(archive.status, 1, "a hand archive runs no gate, so it asks for every box");
    assert.match(archive.stderr, /2 unmet verification items/);

    const closed = run(["close", "0001-tidy"]);
    assert.equal(closed.status, 0, closed.stdout + closed.stderr);
    assert.match(closed.stdout, /ticked "Automated checks pass[^"]*" — verify passed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
