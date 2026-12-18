// @ts-check
// Change 0406 (field report, 2026-12-18): `work` left an empty What and
// three empty boxes, nothing said so until a `change check` someone had to
// remember, and an emptied tasks.md read "no unchecked tasks (already
// done?)". `change fill` also wrote LF lines into a CRLF repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0406-"));
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env, input: "" });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["spec", "new", "cupom", "--purpose", "Coupons.", "--requirement", "ubiquitous: The system shall apply a coupon."]);
  return { dir, run };
}

test("work --what --task writes the plan as the change opens; without them the quiet line says the plan is missing", () => {
  const { dir, run } = project();
  try {
    const filled = run(["work", "cupom aceita", "--capability", "cupom", "--quiet", "--id", "0001-cupom", "--what", "A coupon gives a discount.", "--task", "apply it | Files: src/ | Verify: node -e \"\"", "--task", "test it"]);
    assert.equal(filled.status, 0, filled.stderr);
    assert.match(filled.stdout, /filled 0001-cupom: What \(1 line\), 2 tasks/);
    assert.doesNotMatch(filled.stdout, /^plan: /m);
    const tasks = readFileSync(path.join(dir, ".doctrina", "changes", "0001-cupom", "tasks.md"), "utf8");
    assert.match(tasks, /- \[ \] apply it\n  Files: src\/\n  Verify: node -e ""\n- \[ \] test it/);
    assert.doesNotMatch(tasks, /^- \[ \]\s*$/m);
    assert.doesNotMatch(run(["change", "check", "0001-cupom"]).stdout, /scaffold placeholder|What is not written/);

    const hollow = run(["work", "outra", "--capability", "cupom", "--quiet", "--id", "0002-outra", "--force"]);
    assert.match(hollow.stdout, /plan: What and the tasks are still the scaffold's — `doctrina change fill 0002-outra --what/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("an empty tasks.md is a failure, not a finished change", () => {
  const { dir, run } = project();
  try {
    run(["work", "x", "--capability", "cupom", "--quiet", "--id", "0001-x"]);
    writeFileSync(path.join(dir, ".doctrina", "changes", "0001-x", "tasks.md"), "");
    const check = run(["change", "check", "0001-x"]);
    assert.notEqual(check.status, 0);
    assert.match(check.stdout, /tasks\.md lists no task — it is empty or every task line was removed/);
    assert.doesNotMatch(check.stdout, /already done/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("change fill keeps a CRLF file CRLF", () => {
  const { dir, run } = project();
  try {
    run(["work", "x", "--capability", "cupom", "--quiet", "--id", "0001-x"]);
    const ch = path.join(dir, ".doctrina", "changes", "0001-x");
    for (const f of readdirSync(ch).filter((n) => n.endsWith(".md"))) {
      const p = path.join(ch, f);
      writeFileSync(p, readFileSync(p, "utf8").replace(/\r?\n/g, "\r\n"));
    }
    assert.equal(run(["change", "fill", "0001-x", "--what", "w", "--task", "t | Verify: true"]).status, 0);
    for (const f of ["proposal.md", "tasks.md"]) {
      const text = readFileSync(path.join(ch, f), "utf8");
      assert.doesNotMatch(text, /[^\r]\n/, `${f} has a bare LF`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
