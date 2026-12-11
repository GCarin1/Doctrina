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

// Change 0334, dogfood round 6: with no verify.json, `tick --all` ticked
// "Automated checks pass", the close skipped verify and archived on that
// claim, while `change check` had called the same box unmet.
test("with no gate declared, tick --all leaves 'Automated checks pass' and names verify --init; the close then refuses before writing", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0334-"));
  try {
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") } });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["work", "tidy the readme", "--chore", "--id", "0001-c", "--quiet"]);
    run(["change", "fill", "0001-c", "--what", "tidy", "--task", "tidy it"]);
    const all = run(["change", "tick", "0001-c", "--all"]);
    assert.equal(all.status, 0, all.stdout + all.stderr);
    assert.match(all.stdout, /left: box 2 "Automated checks pass" — no gate is declared, so no check has run: `doctrina verify --init`/);
    assert.match(run(["change", "tick", "0001-c"]).stdout, /2\. \[ \] Automated checks pass.*no gate is declared yet: `doctrina verify --init`/);
    const close = run(["close", "0001-c"]);
    assert.equal(close.status, 1, close.stdout + close.stderr);
    assert.match(close.stderr, /close stopped before applying anything[\s\S]*"Automated checks pass" needs a declared gate: `doctrina verify --init`/);
    // Declared, the box is the close's to tick: the close passes.
    assert.equal(run(["verify", "--init"]).status, 0);
    const done = run(["close", "0001-c"]);
    assert.equal(done.status, 0, done.stdout + done.stderr);
    assert.match(done.stdout, /ticked "Automated checks pass/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
