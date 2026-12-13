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
import { fakeFor, findData, detectors, fixtureData, fixtureText, profileData, validCnpj, validCpf } from "../src/lib/data-packs.js";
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
    const copy = { tool_name: "Read", tool_input: { file_path: "data/clients.fixture.csv" } };
    assert.equal(p.run(["guard", "fixture", "data/clients.csv"]).status, 0);
    assert.equal(hookDecision(p.dir, copy).decision, "allow", "the copy the command wrote");
    const file = path.join(p.dir, "data", "clients.fixture.csv");
    writeFileSync(file, readFileSync(file, "utf8").replace(/\n/g, "\r\n"));
    assert.equal(hookDecision(p.dir, copy).decision, "allow", "line endings git rewrote");
    // Change 0393: the name alone exempts nothing.
    writeFileSync(file, readFileSync(path.join(p.dir, "data", "clients.csv"), "utf8"));
    assert.equal(hookDecision(p.dir, copy).decision, "ask", "real records saved under the copy's name");
    const trust = p.run(["guard", "fixture", "data/clients.fixture.csv", "--trust"]);
    assert.equal(trust.status, 3);
    assert.match(trust.stderr, /only in an interactive terminal/);
    assert.equal(hookDecision(p.dir, copy).decision, "ask");
    assert.equal(hookDecision(p.dir, { tool_name: "Write", tool_input: { file_path: ".git/doctrina-fixtures.json", content: "[]" } }).decision, "ask", "the record is not the agent's to write");
    assert.equal(hookDecision(p.dir, { tool_name: "Read", tool_input: { file_path: "src/app.js" } }).decision, "allow");
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("profile names the fields and never a value; fixture writes valid fakes, the same each time", () => {
  const p = project();
  try {
    const prof = p.run(["guard", "profile", "data/clients.csv"]);
    assert.equal(prof.status, 0);
    assert.match(prof.stdout, /personal {6}cpf — cpf ×1/);
    assert.match(prof.stdout, /personal {6}fone — phone-br ×1/);
    assert.match(prof.stdout, /number {6} {2}pedido/);
    assert.equal(prof.stdout.includes(CPF) || prof.stdout.includes("ana@corp"), false);
    const json = JSON.parse(p.run(["guard", "profile", "data/clients.csv", "--json"]).stdout);
    assert.deepEqual(json.personal, ["cpf", "cnpj", "fone", "email"]);
    assert.deepEqual(json.unclassified, ["nome"]);
    assert.match(prof.stdout, /unclassified {2}nome/);

    const fx = p.run(["guard", "fixture", "data/clients.csv"]);
    assert.equal(fx.status, 0);
    assert.match(fx.stdout, /wrote data\/clients\.fixture\.csv — text ×1, cpf ×1, cnpj ×1, phone-br ×1, email ×1, number ×1/);
    const copy = readFileSync(path.join(p.dir, "data", "clients.fixture.csv"), "utf8");
    const row = copy.split("\n")[1].split(";");
    assert.match(row[0], /^nome-\d{6}$/);
    assert.notEqual(row[1], CPF);
    assert.equal(validCpf(row[1]), true);
    assert.match(row[1], /^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
    assert.equal(validCnpj(row[2]), true);
    assert.match(row[3], /^\(11\) 9\d{4}-\d{4}$/);
    assert.match(row[4], /@example\.com$/);
    assert.match(row[5], /^\d{11}$/);
    assert.notEqual(row[5], "12345678901");
    assert.equal(p.run(["guard", "fixture", "data/clients.csv"]).status, 2, "an existing copy is not replaced without --force");
    assert.equal(fixtureText(`x ${CPF}`, ["br"]).text, fixtureText(`y ${CPF}`, ["br"]).text.replace(/^y/, "x"), "deterministic");
    assert.equal(fakeFor("cpf", CPF), fakeFor("cpf", CPF));
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

// Change 0393: what no detector recognises — a name, an address, a balance,
// a note — went through as it was. Every value is replaced but the fields
// the person names.
const PEOPLE = [
  { nome: "Marina Duarte", endereco: "Rua das Flores, 120", saldo: "15230.55", nascimento: "1987-03-14", ativo: "true", uf: "SP", obs: `ligar para Marina, cpf ${CPF}\nhoje; urgente` },
  { nome: "Otávio Pires", endereco: "Av. Brasil 77", saldo: "980.10", nascimento: "1990-11-02", ativo: "false", uf: "RJ", obs: "vizinho de Marina" },
];
const ORIGINALS = ["Marina", "Duarte", "Otávio", "Flores", "Brasil", "15230.55", "980.10", "1987-03-14", "1990-11-02", CPF, "vizinho"];
const csvCell = (/** @type {string} */ v) => `"${v.replace(/"/g, '""')}"`;

test("no original value is left in a copy of a CSV, a TSV, a JSON or a JSONL", () => {
  const keys = Object.keys(PEOPLE[0]);
  const table = (/** @type {string} */ sep) => [keys.join(sep), ...PEOPLE.map((r) => keys.map((k) => csvCell(/** @type {any} */ (r)[k])).join(sep))].join("\n") + "\n";
  for (const [name, raw] of [["x.csv", table(",")], ["x.tsv", table("\t")], ["x.json", JSON.stringify(PEOPLE)], ["x.jsonl", PEOPLE.map((r) => JSON.stringify(r)).join("\n")], ["x.txt", PEOPLE.map((r) => Object.values(r).join(" ")).join("\n")]]) {
    const fx = fixtureData(name, raw, ["br"], { seed: "s" });
    for (const v of ORIGINALS) assert.equal(fx.text.includes(v), false, `${name} still holds ${v}`);
    assert.equal(fx.text, fixtureData(name, raw, ["br"], { seed: "s" }).text, "the same seed, the same copy");
    if (name !== "x.txt") assert.notEqual(fx.text, fixtureData(name, raw, ["br"], { seed: "other" }).text, "another seed, another copy");
  }
  const json = JSON.parse(fixtureData("x.json", JSON.stringify(PEOPLE), ["br"], { seed: "s" }).text);
  assert.match(json[0].nascimento, /^(19(8[7-9]|90))-\d{2}-\d{2}$/, "a date inside the years of its field");
  assert.match(json[0].saldo, /^\d{5}\.\d{2}$/);
});

test("--keep keeps a field, and replaces recognised personal data in it all the same", () => {
  const raw = `uf,obs\nSP,cpf ${CPF}\n`;
  const fx = fixtureData("x.csv", raw, ["br"], { keep: ["uf", "obs", "cidade"], seed: "s" });
  assert.match(fx.text, /^uf,obs\nSP,cpf \d{3}\./);
  assert.equal(fx.text.includes(CPF), false);
  assert.deepEqual(fx.unknownKeep, ["cidade"]);
  const p = project();
  try {
    const bad = p.run(["guard", "fixture", "data/clients.csv", "--keep", "pedidos"]);
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /--keep names pedidos, which data\/clients\.csv has no field for/);
    assert.equal(p.run(["guard", "fixture", "data/clients.csv", "--keep", "pedido"]).status, 0);
    assert.match(readFileSync(path.join(p.dir, "data", "clients.fixture.csv"), "utf8"), /;12345678901\n/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("a file with no header row does not have its first record read as field names", () => {
  const raw = `Marina,${CPF},10\nOtávio,${CPF},20\n`;
  assert.deepEqual(profileData("x.csv", raw, ["br"]).fields.map((f) => f.field), ["column 1", "column 2", "column 3"]);
  assert.equal(fixtureData("x.csv", raw, ["br"]).text.includes("Marina"), false);
  const names = "Marina,Duarte\nOtávio,Pires\n";
  assert.equal(fixtureData("x.csv", names, [], { header: false }).text.includes("Marina"), false, "--no-header");
});

test("a record keyed by personal data loses the key too, and every fake keeps its JSON type", () => {
  const out = JSON.parse(fixtureData("x.json", JSON.stringify({ [CPF]: { saldo: 1523, ativo: true, nada: null } }), ["br"], { seed: "s" }).text);
  const [key] = Object.keys(out);
  assert.notEqual(key, CPF);
  assert.equal(typeof out[key].saldo, "number");
  assert.equal(typeof out[key].ativo, "boolean");
  assert.equal(out[key].nada, null);
});
