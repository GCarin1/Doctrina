// @ts-check
// Change 0291: in a repository with one spec, a prompt sharing no term with
// it scaffolded no delta; and a one-word archived title (Release) held a new
// request as a duplicate.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0291-"));
  const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
  run(["init", "--non-interactive", "--project-name", "web"]);
  return { dir, run, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("the only spec is the guess when the prompt shares no term with it", () => {
  const p = project();
  try {
    p.run(["spec", "new", "tela"]);
    const r = p.run(["work", "cupom de desconto percentual", "--id", "0001-cupom"]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Likely capability: tela — the project's only spec, guessed though the prompt shares no term with it/);
    assert.ok(existsSync(path.join(p.dir, ".doctrina", "changes", "0001-cupom", "specs", "tela", "delta.md")), "the delta is scaffolded for it");
    assert.match(readFileSync(path.join(p.dir, ".doctrina", "changes", "0001-cupom", "specs", "tela", "delta.md"), "utf8"), /because it is the project's only spec/);
  } finally {
    p.done();
  }
});

test("a one-word archived title is no duplicate of a prompt that says the word", () => {
  const p = project();
  try {
    const arch = path.join(p.dir, ".doctrina", "changes", "archive", `${new Date().toISOString().slice(0, 10)}-0001-release-0-22-2`);
    mkdirSync(arch, { recursive: true });
    writeFileSync(path.join(arch, "proposal.md"), "# Change 0001-release-0-22-2 — Release 0.22.2\n\n- **Status:** applied\n\n## Why\n\nrelease the agent fixes verify doctrina own not\n");
    const r = p.run(["work", "park the workspace evolution for the next minor release: the agent does not verify its own doctrina", "--quiet"]);
    assert.doesNotMatch(r.stderr, /reads like a change that already exists/, r.stderr);
    assert.equal(r.status, 0, r.stderr);
  } finally {
    p.done();
  }
});
