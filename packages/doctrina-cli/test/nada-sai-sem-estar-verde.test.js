// @ts-check
// Change 0360: up to a push everything is reversible; after it, other people
// see it. The hook let `git push` and `gh pr create` through in any state.
// Now a shell line that leaves the machine — a push, a pull request, a
// release, a package publish, or a command the project lists in
// guard.outbound — passes when no change is open and the last verify passed
// on the code as it is; otherwise the person is asked, told what is missing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { hookDecision, outboundBlockers } from "../src/lib/secret-guard.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("a push, a pull request and a publish ask until every change is closed and verify is green on this code", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "outbound-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  const decide = (/** @type {string} */ command) => hookDecision(dir, { tool_name: "Bash", tool_input: { command } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    // No gate declared: nothing says the code is green.
    assert.equal(decide("git push origin main").decision, "ask");
    assert.match(decide("git push").reason, /no verify gate is declared/);

    run(["verify", "--init"]);
    assert.match(decide("npm publish").reason, /`doctrina verify` has not run/);
    assert.equal(run(["verify"]).status, 0);
    assert.deepEqual(outboundBlockers(dir), []);
    for (const command of ["git push origin main", "FOO=1 git push", "gh pr create --title x", "npm publish"]) {
      assert.equal(decide(command).decision, "allow", command);
    }

    writeFileSync(path.join(dir, "app.js"), "export const x = 1;\n");
    assert.match(decide("git push").reason, /the code changed since the last green `doctrina verify`/);
    assert.equal(run(["verify"]).status, 0);
    assert.equal(decide("git push").decision, "allow");

    run(["work", "--chore", "tidy things", "--id", "0001-tidy", "--quiet"]);
    const open = decide("cd sub && gh pr create --fill");
    assert.equal(open.decision, "ask");
    assert.match(open.reason, /this leaves the machine, and a change is still open \(0001-tidy\)/);
    assert.equal(decide("git status && git log").decision, "allow", "reading the repository is not leaving it");

    // A command the project declares as outbound.
    const cfgPath = path.join(dir, ".doctrina", "config.json");
    writeFileSync(cfgPath, JSON.stringify({ ...JSON.parse(readFileSync(cfgPath, "utf8")), guard: { outbound: ["./deploy.sh"] } }, null, 2));
    assert.equal(decide("./deploy.sh prod").decision, "ask");
    assert.equal(decide("./build.sh").decision, "allow");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
