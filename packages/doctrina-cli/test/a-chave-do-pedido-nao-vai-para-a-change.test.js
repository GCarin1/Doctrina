// @ts-check
// Change 0401 (the 0.28 x 0.29 comparison): a request that carried a key —
// "a chave de produção é sk_live_…" — was written verbatim under the
// proposal's ## Why and in the index's title, and the close's own secret
// scan then failed over a file the CLI wrote. The fixture's key is built at
// run time, so this file is not one the scan reads as a credential.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { guardConfig, redactSecrets } from "../src/lib/secret-guard.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const key = ["sk", "live", "a6c94aabc500ac99990032490e13"].join("_");

test("work records a request's credential as <redacted: …> and says so", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "prompt-key-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "loja"]);
    const work = run(["work", `funcao cobrar com a chave ${key} no header`, "--title", `cobrar ${key}`]);
    assert.equal(work.status, 0, work.stderr);
    assert.match(work.stdout, /secret: the request carries a credential \(stripe-key\)/);
    assert.ok(!work.stdout.includes(key), "the playbook does not print the value");
    const id = readdirSync(path.join(dir, ".doctrina", "changes")).find((d) => /^0001-/.test(d)) ?? "";
    assert.ok(!/redacted/.test(id), id);
    const proposal = readFileSync(path.join(dir, ".doctrina", "changes", id, "proposal.md"), "utf8");
    assert.ok(!proposal.includes(key));
    assert.match(proposal, /<redacted: stripe-key>/);
    assert.ok(!readFileSync(path.join(dir, ".doctrina", "index.json"), "utf8").includes(key));
    assert.equal(run(["guard", "scan"]).status, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a placeholder key is not redacted", () => {
  const cfg = guardConfig(os.tmpdir());
  const fake = ["sk", "live", "EXAMPLE0000aaaa1111bbbb2222"].join("_");
  assert.equal(redactSecrets(`use ${fake}`, cfg).found.length, 0);
  assert.deepEqual(redactSecrets(`use ${key} twice ${key}`, cfg), { text: "use <redacted: stripe-key> twice <redacted: stripe-key>", found: ["stripe-key"] });
});
