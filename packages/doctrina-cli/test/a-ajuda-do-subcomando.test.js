// @ts-check
// Change 0380 (dogfood 8, items 11 and 14): `change apply` pointed at
// `change archive`, the one path past every closing gate, and `doctrina
// change tick --help` printed all thirteen subcommands.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { subcommandHelp } from "../src/lib/help-text.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const run = (/** @type {string[]} */ args, /** @type {string} */ cwd) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });

test("a subcommand's --help prints its own entry", () => {
  const r = run(["change", "tick", "--help"], os.tmpdir());
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^Usage: doctrina change tick <id>/);
  assert.match(r.stdout, /Every change subcommand: doctrina change --help/);
  assert.doesNotMatch(r.stdout, /renumber/);
  assert.match(run(["change", "nope", "--help"], os.tmpdir()).stdout, /Usage: doctrina change <subcommand>/, "unknown: the whole help");
  assert.equal(subcommandHelp("Subcommands:\n  a <x>   one\n          more\n  b       two\n", "a"), "a <x>   one\n        more");
});

test("change apply's next step is the close", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "applynext-"));
  try {
    run(["init", "--non-interactive", "--project-name", "p"], dir);
    run(["spec", "new", "auth"], dir);
    run(["work", "--capability", "auth", "lock", "--id", "0001-lock", "--quiet"], dir);
    run(["change", "delta", "0001-lock", "auth", "--requirement", "event: When a login fails five times, the system shall lock the account."], dir);
    run(["change", "fill", "0001-lock", "--what", "Lock the account.", "--task", "lock | Files: src/auth.js"], dir);
    const r = run(["change", "apply", "0001-lock"], dir);
    assert.match(r.stdout, /Next: doctrina close 0001-lock — it skips the apply already done/);
    assert.doesNotMatch(r.stdout, /change archive/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
