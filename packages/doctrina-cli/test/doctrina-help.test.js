// @ts-check
// Change 0274: `doctrina help` answered "unknown command"; an agent had to
// find each subcommand's --help on its own. It is now --help.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });

test("doctrina help [<command> [<subcommand>]] prints what --help prints", () => {
  for (const [help, flag] of [[["help"], ["--help"]], [["help", "change"], ["change", "--help"]], [["help", "change", "delta"], ["change", "delta", "--help"]], [["help", "spec", "--help"], ["spec", "--help"]]]) {
    const a = run(help);
    const b = run(flag);
    assert.equal(a.status, 0, a.stderr);
    assert.equal(a.stdout, b.stdout, `doctrina ${help.join(" ")}`);
  }
  assert.match(run(["help"]).stdout, /doctrina help \[<command>\]/, "the top help names it");
  const unknown = run(["help", "nope"]);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /unknown command "nope"/);
});
