// @ts-check
// Change 0314 (field report P29): after a compaction the session sat in
// `apps/desktop`, the session hook's `doctrina prime` answered "not a
// Doctrina project (no .doctrina/ in cwd)", and the primer never came. A
// project command now runs at the nearest `.doctrina/` above, within the
// same repository, and says so; it never climbs out of the repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("prime run from a subdirectory reads the project above it, and says where it ran", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0314-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const run = (/** @type {string[]} */ args, /** @type {string} */ cwd) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
    const repo = path.join(dir, "aegis");
    mkdirSync(path.join(repo, "apps", "desktop"), { recursive: true });
    spawnSync("git", ["init", "-q"], { cwd: repo });
    assert.equal(run(["init", "--non-interactive", "--project-name", "aegis"], repo).status, 0);
    const below = run(["prime"], path.join(repo, "apps", "desktop"));
    assert.equal(below.status, 0, below.stdout + below.stderr);
    assert.match(below.stderr, /note: running in .*aegis — the project root above apps[\\/]desktop/);
    assert.doesNotMatch(below.stdout + below.stderr, /not a Doctrina project/);

    // Never out of the repository: a repository with no .doctrina/ inside a
    // directory that has one is not that project.
    const other = path.join(repo, "vendor", "lib");
    mkdirSync(other, { recursive: true });
    spawnSync("git", ["init", "-q"], { cwd: other });
    const outside = run(["prime"], other);
    assert.notEqual(outside.status, 0);
    assert.match(outside.stderr, /not a Doctrina project/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
