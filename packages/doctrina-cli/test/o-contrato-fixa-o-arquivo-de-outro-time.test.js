// @ts-check
// Change 0351: a contract written against a file another team owns — the
// API description a frontend calls — had no way to notice that the file
// changed. `contract pin` records its sha256 under ## Pins, and every
// structural check of the contract fails once it changes (CT04) or goes
// (CT05). Reimplemented from the study branch estudo/comparativo-orquestracao
// (its change 0204) without its workspace aliases: a sibling repository is a
// path relative to the project.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync, appendFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { upsertPin, parsePins } from "../src/lib/pins.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

test("upsertPin creates ## Pins, replaces a pin in place, and keeps the other lines", () => {
  const a = "a".repeat(64);
  const b = "b".repeat(64);
  let t = upsertPin("# Contract\n\n## Ports\n\n| port |\n", "x.yaml", a, "2026-12-12");
  assert.match(t, /## Pins\n\n- `x\.yaml` sha256:a{64} \(2026-12-12\)\n/);
  t = upsertPin(t, "y.yaml", b, "2026-12-12");
  t = upsertPin(t, "x.yaml", b, "2026-12-13");
  assert.deepEqual(parsePins(t).map((p) => [p.path, p.sha256[0], p.date]), [["x.yaml", "b", "2026-12-13"], ["y.yaml", "b", "2026-12-12"]]);
});

test("through the CLI: a pinned sibling file that changes or disappears fails contract check", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "doctrina-0351-"));
  try {
    const dir = path.join(root, "web");
    const api = path.join(root, "api");
    mkdirSync(dir); mkdirSync(api);
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(root, ".home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    spawnSync("git", ["init", "-q"], { cwd: dir });
    run(["init", "--non-interactive", "--project-name", "web"]);
    writeFileSync(path.join(api, "openapi.yaml"), "openapi: 3.0.0\n");
    assert.equal(run(["contract", "new", "payments"]).status, 0);
    assert.equal(run(["contract", "pin", "payments", "missing.yaml"]).status, 2, "a file that is not there pins nothing");
    const pin = run(["contract", "pin", "payments", "../api/openapi.yaml"]);
    assert.equal(pin.status, 0, pin.stderr);
    assert.match(readFileSync(path.join(dir, ".doctrina", "contracts", "payments.md"), "utf8"), /## Pins\n\n- `\.\.\/api\/openapi\.yaml` sha256:[0-9a-f]{64} \(\d{4}-\d{2}-\d{2}\)/);
    assert.doesNotMatch(run(["contract", "check"]).stdout, /CT04|CT05/);

    appendFileSync(path.join(api, "openapi.yaml"), "paths: {}\n");
    const changed = run(["contract", "check"]);
    assert.notEqual(changed.status, 0);
    assert.match(changed.stdout, /pinned file \.\.\/api\/openapi\.yaml changed since it was pinned on \d{4}-\d{2}-\d{2} \([0-9a-f]{12} → [0-9a-f]{12}\) \[CT04\]/);

    assert.equal(run(["contract", "pin", "payments", "../api/openapi.yaml"]).status, 0, "reviewed: pinned again");
    assert.doesNotMatch(run(["contract", "check"]).stdout, /CT04/);
    unlinkSync(path.join(api, "openapi.yaml"));
    assert.match(run(["contract", "check"]).stdout, /pinned file \.\.\/api\/openapi\.yaml does not exist \[CT05\]/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
