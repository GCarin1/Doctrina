// @ts-check
// Change 0362 (plan item 3.1): the context pack was cut to a ceiling, but
// nothing failed when it grew. `context --check` measures four scenarios —
// what a session opens with, the files loaded every turn, the largest task
// card, the largest capability pack — against limits in config.json; it
// fails over one. `--write` sets a missing limit and lowers one the use has
// fallen under, never raising one and never lowering one a person raised;
// `--raise` is the only way up, with the reason kept beside it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("context --check measures, fails over a limit, comes down with --write and goes up only with a reason", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "ctx-budget-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  const limits = () => JSON.parse(readFileSync(path.join(dir, ".doctrina", "config.json"), "utf8")).context_limits;
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p", "--agent", "claude"]);
    run(["spec", "new", "billing"]);
    const first = run(["context", "--check"]);
    assert.equal(first.status, 0);
    assert.match(first.stdout, /\? session\s+\d+\s+no limit/);
    assert.match(first.stdout, /– card\s+not measured/, "no open change, no card");
    assert.match(first.stdout, /pack\s+\d+\s+no limit .* — billing/);

    assert.match(run(["context", "--check", "--write"]).stdout, /set\s+session limit \d+ tokens/);
    const set = limits();
    assert.ok(set.session.limit > 0 && set.always.limit > 0 && set.pack.limit > 0);
    assert.equal(set.card, undefined);
    assert.equal(run(["context", "--check"]).status, 0);

    // The use grows past the limit: the gate fails and names the way out.
    const agents = path.join(dir, "AGENTS.md");
    writeFileSync(agents, readFileSync(agents, "utf8") + "\n" + "A rule nobody asked for. ".repeat(600));
    const over = run(["context", "--check"]);
    assert.equal(over.status, 1);
    assert.match(over.stdout, /✗ always/);
    assert.match(over.stdout, /fail always over its limit — cut what grew, or `doctrina context --check --raise always=<n> --reason/);
    assert.equal(run(["context", "--check", "--write"]).status, 1, "--write never raises");

    assert.equal(run(["context", "--check", "--raise", "always=9000"]).status, 2, "a reason is required");
    assert.equal(run(["context", "--check", "--raise", "always=9000", "--reason", "the security rules joined"]).status, 0);
    assert.equal(limits().always.reason, "the security rules joined");
    assert.equal(run(["context", "--check"]).status, 0);

    // The use falls back: --write lowers the limits it set, not the one a person raised.
    writeFileSync(agents, readFileSync(agents, "utf8").replace(/A rule nobody asked for\. /g, ""));
    const pack = limits().pack.limit;
    run(["context", "--check", "--write"]);
    assert.equal(limits().always.limit, 9000, "a raised limit stays");
    assert.ok(limits().pack.limit <= pack);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
