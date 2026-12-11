// @ts-check
// Change 0286: a delivery done locally could not close — its Release boxes
// claim a green pipeline and a validated target environment. `delivery
// tick --na "<reason>"` records why a box does not apply.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { recordBlockers, tickRelease } from "../src/lib/delivery.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const DELIVERY = "# Delivery 0001-x\n\n- **Status:** open\n\n## Story\n\nO pedido.\n\n## Release\n\n- [ ] Every project's change is merged and its pipeline ran green\n- [ ] The delivery was validated in the target environment, evidence linked\n\n## Observability\n\nnpm test local.\n";

test("a Release box ticked as not applicable carries its reason and stops blocking", () => {
  const before = recordBlockers({ id: "0001-x", text: DELIVERY });
  assert.equal(before.length, 2);
  assert.match(before[0], /doctrina delivery tick 0001-x 1 --na "<reason>"/);
  const after = tickRelease(DELIVERY, [1, 2], "local work: no pipeline, tests run with npm test");
  assert.match(after, /- \[x\] Every project's change is merged and its pipeline ran green — n\/a: local work: no pipeline, tests run with npm test/);
  assert.deepEqual(recordBlockers({ id: "0001-x", text: after }), []);
  assert.equal(tickRelease(after, [1], "again"), after, "the reason is written once");
});

test("through the CLI: tick --na, the refusal of an empty reason, and the delivery messages", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0286-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, ".home") };
    const ws = path.join(dir, "ws");
    const run = (/** @type {string[]} */ args, cwd = ws) => spawnSync(process.execPath, [cliEntry, ...args], { cwd, encoding: "utf8", env });
    spawnSync("mkdir", ["-p", ws]);
    assert.equal(run(["workspace", "init", ".", "--name", "loja", "--no-git"]).status, 0);
    const api = path.join(dir, "api");
    spawnSync("mkdir", ["-p", api]);
    spawnSync("git", ["init", "-q"], { cwd: api });
    assert.equal(run(["workspace", "add", api, "--about", "a api"]).status, 0);
    const created = run(["delivery", "new", "cupom de desconto"]);
    assert.equal(created.status, 0, created.stderr);
    assert.match(created.stdout, /no --ref given: the human's request is the item — copy it as the story/);
    const id = "0001-cupom-de-desconto";
    assert.match(run(["delivery", "tick", id]).stdout, /does not apply \(local work\): doctrina delivery tick 0001-cupom-de-desconto <n> --na "<reason>"/);
    assert.equal(run(["delivery", "tick", id, "1", "--na", ""]).status, 2, "a reason is required");
    const t = run(["delivery", "tick", id, "1", "2", "--na", "local work: no pipeline"]);
    assert.equal(t.status, 0, t.stderr);
    assert.match(t.stdout, /ticked Release boxes 1, 2 in 0001-cupom-de-desconto as not applicable — n\/a: local work: no pipeline/);
    const file = path.join(ws, "deliveries", id, "delivery.md");
    assert.match(readFileSync(file, "utf8"), /pipeline ran green — n\/a: local work: no pipeline/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
