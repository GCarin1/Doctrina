// @ts-check
// Change 0390 (dogfood 8, item 20): `change check` printed "ok ready to
// apply" under the structure, then "fail 2 areas would block the close";
// three runs read a contradiction. The structure line says it is that.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("the structure's ok says it is only the structure", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "checkok-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    run(["init", "--non-interactive", "--project-name", "p"]);
    run(["spec", "new", "auth"]);
    run(["work", "--capability", "auth", "lock", "--id", "0001-lock", "--quiet"]);
    run(["change", "delta", "0001-lock", "auth", "--requirement", "event: When a login fails five times, the system shall lock the account."]);
    run(["change", "fill", "0001-lock", "--what", "Lock.", "--task", "lock | Files: src/auth.js"]);
    const out = run(["change", "check", "0001-lock"]).stdout;
    assert.match(out, /ok the deltas apply cleanly — that is the structure only; whether the close passes is said below/);
    assert.match(out, /would block the close/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
