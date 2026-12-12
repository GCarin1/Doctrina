// @ts-check
// Change 0367 (plan item 4.1): a failure that recurs used to wait for
// someone to notice it and write a lesson. Now every failed task Verify and
// every close that stops is logged under a signature (ids, paths, numbers
// and quoted values taken out); the same signature in two changes is
// recurring, `next` names it with the strongest fix — a test, a verify
// check, a rule, a skill — and a person settles it on the record, in a
// versioned file, by one of those or by a reason to do nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { signature } from "../src/lib/failure-log.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const FAIL = 'node -e "console.error(\'TypeError: cannot read total of undefined at src/cart.js:12\'); process.exit(1)"';

test("a signature drops what varies between occurrences", () => {
  assert.equal(
    signature("TypeError: cannot read 'total' of undefined at src/cart.js:12 in 0001-tidy"),
    signature("TypeError: cannot read 'price' of undefined at lib/other/cart.js:98 in 0042-discount"),
  );
  assert.notEqual(signature("TypeError: cannot read x"), signature("RangeError: out of bounds"));
});

test("the same failure in two changes is recurring: next names the ladder, metrics --failures settles it", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "recurring-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "p"]);
    for (const id of ["0001-one", "0002-two"]) {
      run(["work", "--chore", `thing ${id}`, "--id", id, "--quiet"]);
      writeFileSync(path.join(dir, ".doctrina", "changes", id, "tasks.md"), `# Tasks\n\n- [ ] do it\n  Verify: ${FAIL}\n`);
      run(["change", "tick", id, "1"]);
      if (id === "0001-one") {
        assert.match(run(["metrics", "--failures"]).stdout, /f1\s+1× in 1 change\s+once/);
        assert.doesNotMatch(run(["next"]).stdout, /the same failure stopped/);
      }
    }
    const failures = run(["metrics", "--failures"]).stdout;
    assert.match(failures, /f1\s+2× in 2 changes\s+RECURRING/);
    assert.match(failures, /typeerror: cannot read total of undefined at <path>:<n>/);
    assert.match(run(["next"]).stdout, /the same failure stopped 2 changes \(0001-one, 0002-two\)[\s\S]*a test that fails on it, else a verify check, else a rule/);

    assert.equal(run(["metrics", "--failures", "--resolve", "f1"]).status, 2, "--by or --skip is required");
    assert.equal(run(["metrics", "--failures", "--resolve", "f1", "--by", "test:"]).status, 2);
    assert.equal(run(["metrics", "--failures", "--resolve", "f9", "--skip", "x"]).status, 2);
    assert.equal(run(["metrics", "--failures", "--resolve", "f1", "--by", "test:test/cart-undefined.test.js"]).status, 0);
    assert.match(run(["metrics", "--failures"]).stdout, /settled by test:test\/cart-undefined\.test\.js/);
    assert.doesNotMatch(run(["next"]).stdout, /the same failure stopped/);
    const settled = JSON.parse(readFileSync(path.join(dir, ".doctrina", "recurring.json"), "utf8")).resolved;
    assert.equal(settled[0].by, "test:test/cart-undefined.test.js");

    // A close that stops is logged too.
    run(["close", "0001-one"]);
    assert.match(run(["metrics", "--failures"]).stdout, /close stopped before applying anything|the archive would refuse/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
