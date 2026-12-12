// @ts-check
// Change 0322, field report P14: a requirement listing routes was recopied
// whole, by replace-requirement, to add one route.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { applyOps, parseOp } from "../src/lib/spec-ops.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const SPEC = "## Requirements (EARS)\n\n### Ubiquitous\n\n- The API shall serve `/a` and `/b` (ADR 0004).\n- The system shall log\n  every call.\n\n## Acceptance criteria\n\n1. [unverified] x\n";

test("extend-requirement adds before the closing period and a closing parenthetical, takes the continuation lines, and names a missing number", () => {
  const one = applyOps(SPEC, [parseOp("extend-requirement ubiquitous 1: `/c`")]);
  assert.match(one.text, /^- The API shall serve `\/a` and `\/b`, `\/c` \(ADR 0004\)\.$/m);
  assert.deepEqual(one.replaced[0], { verb: "extend-requirement", label: "ubiquitous 1", old: "The API shall serve `/a` and `/b` (ADR 0004).", now: "The API shall serve `/a` and `/b`, `/c` (ADR 0004)." });
  const two = applyOps(SPEC, [parseOp("extend-requirement ubiquitous 2: ; never a secret")]);
  assert.match(two.text, /^- The system shall log every call; never a secret\.\n\n## Acceptance/m, "its own punctuation, and the wrapped line is not left behind");
  assert.match(applyOps(SPEC, [parseOp("extend-requirement ubiquitous 3: x")]).errors[0], /has 2 requirements, no #3/);
});

test("change delta --extend-requirement echoes the line it extends and the apply writes it", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0322-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "rotas"]);
    const spec = path.join(dir, ".doctrina", "specs", "rotas", "spec.md");
    writeFileSync(spec, readFileSync(spec, "utf8").replace(/### Ubiquitous\n\n-\n/, "### Ubiquitous\n\n- The API shall serve `/a` and `/b`.\n"));
    run(["work", "export route", "--id", "0001-e", "--capability", "rotas", "--quiet"]);
    const d = run(["change", "delta", "0001-e", "rotas", "--extend-requirement", "ubiquitous 1: `/export`"]);
    assert.equal(d.status, 0, d.stdout + d.stderr);
    assert.match(d.stdout, /extend-requirement ubiquitous 1 replaces: "The API shall serve `\/a` and `\/b`\."/);
    run(["change", "fill", "0001-e", "--what", "export", "--task", "route"]);
    const a = run(["change", "apply", "0001-e"]);
    assert.equal(a.status, 0, a.stdout + a.stderr);
    assert.match(readFileSync(spec, "utf8"), /^- The API shall serve `\/a` and `\/b`, `\/export`\.$/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
