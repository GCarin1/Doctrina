// @ts-check
// Change 0279: a criterion proven by a manual QA run had no honest mark.
// [manual] cites a manual verify check and counts once it is signed off.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("[manual] is covered once its manual check is signed off, named with the command until then", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0279-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    run(["init", "--non-interactive", "--project-name", "qa"]);
    run(["spec", "new", "pausa"]);
    const p = path.join(dir, ".doctrina", "specs", "pausa", "spec.md");
    const withCriteria = (/** @type {string[]} */ lines) => writeFileSync(p, readFileSync(p, "utf8").replace(/(## Acceptance criteria[^\n]*\n)[\s\S]*?(\n## |$)/, (_m, h, t) => `${h}\n${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}\n${t}`));

    withCriteria(["[manual] a pausa suspende a cobrança — roteiro da squad."]);
    let r = run(["coverage"]);
    assert.match(r.stdout, /manual QA proof cites no manual check — declare one in \.doctrina\/verify\.json/);

    writeFileSync(path.join(dir, ".doctrina", "verify.json"), JSON.stringify({ checks: [{ name: "specs", run: "node -e \"\"" }, { name: "qa", type: "manual", rubric: "o roteiro de QA da pausa passou?" }] }));
    withCriteria(["[manual] a pausa suspende a cobrança — verified by `verify:qa`."]);
    r = run(["coverage", "--strict"]);
    assert.equal(r.status, 1, "unsigned manual proof is a gap");
    assert.match(r.stdout, /not signed off since the QA run — `doctrina verify --signoff "qa=<what the QA run covered>"`/);
    assert.match(r.stdout, /1 manual awaiting sign-off/);

    assert.equal(run(["verify", "--signoff", "qa=roteiro 1-12 ok"]).status, 0);
    r = run(["coverage", "--strict"]);
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /1\/1 criteria {2}\(1 signed off\)/);
    assert.equal(run(["spec", "set", "pausa", "--criterion", "1:manual"]).status, 0, "manual is a mark the CLI writes");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
