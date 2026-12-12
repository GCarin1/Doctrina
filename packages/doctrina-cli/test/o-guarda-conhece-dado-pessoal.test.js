// @ts-check
// Change 0373 (plan item 0.3): the guard knew one kind of personal data, the
// e-mail. `guard.packs: ["br"]` adds CPF and CNPJ — only when their check
// digits hold — and Brazilian phones; `guard.data` names files of real
// records, which the hook asks before the agent reads; `guard profile` says
// which fields hold what, never a value; `guard fixture` writes a synthetic
// copy whose fakes keep the format and pass the same checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { fakeFor, findData, detectors, fixtureText, validCnpj, validCpf } from "../src/lib/data-packs.js";
import { guardConfig, hookDecision, scanText } from "../src/lib/secret-guard.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

// Documentation examples with valid check digits, assembled at run time.
const CPF = ["529", "982", "247"].join(".") + "-25";
const CNPJ = ["11", "222", "333"].join(".") + "/0001-81";

function project(guard = { packs: ["br"], data: ["data/**"] }) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "datapack-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  const cfgPath = path.join(dir, ".doctrina", "config.json");
  writeFileSync(cfgPath, JSON.stringify({ ...JSON.parse(readFileSync(cfgPath, "utf8")), guard }, null, 2));
  mkdirSync(path.join(dir, "data"));
  writeFileSync(path.join(dir, "data", "clients.csv"), `nome;cpf;cnpj;fone;email;pedido\nAna;${CPF};${CNPJ};(11) 98765-4321;ana@corp.com.br;12345678901\n`);
  return { dir, run };
}

test("CPF and CNPJ count only when their check digits hold", () => {
  assert.equal(validCpf(CPF), true);
  assert.equal(validCpf(CPF.replace(/5$/, "6")), false);
  assert.equal(validCpf("111.111.111-11"), false);
  assert.equal(validCnpj(CNPJ), true);
  assert.equal(validCnpj(CNPJ.replace(/1$/, "2")), false);
  const ids = findData(`pedido 12345678901 cpf ${CPF} cnpj ${CNPJ} tel +55 21 3456-7890`, detectors(["br"])).map((f) => f.id);
  assert.deepEqual(ids, ["cpf", "cnpj", "phone-br"]);
});

test("the br pack reaches the scan only when configured, and an unknown pack is an error", () => {
  const p = project({ packs: [], data: [] });
  try {
    assert.deepEqual(scanText(`cpf ${CPF}`, guardConfig(p.dir)), []);
    writeFileSync(path.join(p.dir, ".doctrina", "config.json"), JSON.stringify({ guard: { packs: ["br", "xx"] } }));
    const cfg = guardConfig(p.dir);
    assert.match(cfg.errors.join("\n"), /guard\.packs names "xx", which is not a pack/);
    assert.deepEqual(scanText(`cpf ${CPF}`, cfg).map((f) => f.id), ["cpf"]);
    assert.equal(scanText(`cpf ${CPF}`, cfg)[0].excerpt.includes(CPF), false, "never the value");
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("the hook asks before the agent reads a data file, and lets the fixture through", () => {
  const p = project();
  try {
    for (const payload of [
      { tool_name: "Read", tool_input: { file_path: "data/clients.csv" } },
      { tool_name: "Bash", tool_input: { command: "head -5 data/clients.csv" } },
      { tool_name: "Grep", tool_input: { pattern: "Ana", path: "data/clients.csv" } },
    ]) {
      const d = hookDecision(p.dir, payload);
      assert.equal(d.decision, "ask", JSON.stringify(payload));
      assert.match(d.reason, /holds real records \(guard\.data\).*guard fixture data\/clients\.csv/);
    }
    assert.equal(hookDecision(p.dir, { tool_name: "Read", tool_input: { file_path: "data/clients.fixture.csv" } }).decision, "allow");
    assert.equal(hookDecision(p.dir, { tool_name: "Read", tool_input: { file_path: "src/app.js" } }).decision, "allow");
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("profile names the fields and never a value; fixture writes valid fakes, the same each time", () => {
  const p = project();
  try {
    const prof = p.run(["guard", "profile", "data/clients.csv"]);
    assert.equal(prof.status, 0);
    assert.match(prof.stdout, /personal {2}cpf — cpf ×1/);
    assert.match(prof.stdout, /personal {2}fone — phone-br ×1/);
    assert.match(prof.stdout, /— {7} {2}pedido/);
    assert.equal(prof.stdout.includes(CPF) || prof.stdout.includes("ana@corp"), false);
    const json = JSON.parse(p.run(["guard", "profile", "data/clients.csv", "--json"]).stdout);
    assert.deepEqual(json.personal, ["cpf", "cnpj", "fone", "email"]);

    const fx = p.run(["guard", "fixture", "data/clients.csv"]);
    assert.equal(fx.status, 0);
    assert.match(fx.stdout, /wrote data\/clients\.fixture\.csv — cpf ×1, cnpj ×1, phone-br ×1, email ×1/);
    const copy = readFileSync(path.join(p.dir, "data", "clients.fixture.csv"), "utf8");
    const row = copy.split("\n")[1].split(";");
    assert.equal(row[0], "Ana");
    assert.notEqual(row[1], CPF);
    assert.equal(validCpf(row[1]), true);
    assert.match(row[1], /^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
    assert.equal(validCnpj(row[2]), true);
    assert.match(row[3], /^\(11\) 9\d{4}-\d{4}$/);
    assert.match(row[4], /@example\.com$/);
    assert.equal(row[5], "12345678901", "not personal data: kept");
    assert.equal(p.run(["guard", "fixture", "data/clients.csv"]).status, 2, "an existing copy is not replaced without --force");
    assert.equal(fixtureText(`x ${CPF}`, ["br"]).text, fixtureText(`y ${CPF}`, ["br"]).text.replace(/^y/, "x"), "deterministic");
    assert.equal(fakeFor("cpf", CPF), fakeFor("cpf", CPF));
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
