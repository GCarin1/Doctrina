// @ts-check
// Change 0273: a spec written in Portuguese got an EARS warning on every
// requirement — the check read only "shall", "When", "While", "Where" and
// "may". The Portuguese forms are accepted beside the English ones, and the
// warning is said in the spec's language.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { checkEars } from "../src/lib/ears.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");
const spec = (/** @type {Record<string, string[]>} */ sections) => [
  "# Spec — compra", "", "## Requirements (EARS)", "",
  ...Object.entries(sections).flatMap(([name, reqs]) => [`### ${name}`, "", ...reqs.map((r) => `- ${r}`), ""]),
  "## Acceptance criteria", "", "1. [unverified] x", "",
].join("\n");

test("every Portuguese EARS form passes, as its English one does", () => {
  const pt = spec({
    Ubiquitous: ["O sistema deve registrar cada compra com o plano escolhido.", "Os pagamentos devem ser conciliados diariamente."],
    "Event-driven": ["Quando o cliente confirmar o pagamento, o sistema deve ativar a assinatura."],
    "State-driven": ["Enquanto a assinatura estiver pausada, o sistema deverá suspender a cobrança."],
    "Unwanted-behavior": ["O sistema não deve cobrar duas vezes o mesmo ciclo.", "O sistema nunca deve expor o número do cartão.", "O sistema deve aceitar nenhum cupom vencido."],
    Optional: ["Onde houver cupom de desconto, o sistema pode aplicá-lo na primeira fatura."],
  });
  assert.deepEqual(checkEars(pt), []);
  const mixed = spec({ "Event-driven": ["When o cliente pausa o plano, the system shall suspender a cobrança."] });
  assert.deepEqual(checkEars(mixed), [], "English keywords around Portuguese content still pass");
});

test("a Portuguese requirement that breaks the form is flagged, in Portuguese", () => {
  const bad = spec({
    Ubiquitous: ["Registrar cada compra com o plano escolhido.", "Quando o cliente pagar, o sistema deve ativar."],
    "Event-driven": ["O sistema deve ativar a assinatura após o pagamento."],
    "State-driven": ["Durante a pausa, o sistema deve suspender a cobrança."],
    "Unwanted-behavior": ["O sistema deve informar quando não houver saldo."],
    Optional: ["Onde houver cupom, o sistema deve aplicá-lo."],
  });
  const found = checkEars(bad).map((f) => f.message);
  assert.equal(found.length, 6, found.join("\n"));
  assert.match(found[0], /^Ubiquitous: falta "deve" — a forma ubíqua é "O sistema deve \.\.\."/);
  assert.match(found[1], /começa com "Quando"\) — mova para ### Event-driven/);
  assert.match(found[2], /esperado "Quando <gatilho>, o sistema deve/);
  assert.match(found[3], /esperado "Enquanto <estado>/);
  assert.match(found[4], /falta a negação em "deve"/, "\"não\" inside a clause is not a prohibition");
  assert.match(found[5], /falta "pode"/);
  // The project's language words the warning, whatever the spec reads like.
  assert.match(checkEars(bad, { language: "en" })[0].message, /missing "shall"/);
  // English specs keep their English warnings.
  assert.match(checkEars(spec({ Ubiquitous: ["Record every purchase with the chosen plan."] }))[0].message, /missing "shall" — ubiquitous form is "The system shall/);
});

test("validate on a Portuguese project: no EARS warning on well-formed requirements", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "doctrina-0273-"));
  try {
    const env = { ...process.env, NO_COLOR: "1", DOCTRINA_HOME: path.join(dir, "home") };
    const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", env });
    run(["init", "--non-interactive", "--project-name", "assinatura"]);
    run(["spec", "new", "compra"]);
    const p = path.join(dir, ".doctrina", "specs", "compra", "spec.md");
    const text = readFileSync(p, "utf8");
    const reqs = /## Requirements \(EARS\)[\s\S]*?(?=\n## )/.exec(text);
    assert.ok(reqs, text);
    writeFileSync(p, text.replace(reqs[0], [
      "## Requirements (EARS)", "",
      "### Ubiquitous", "", "- O sistema deve registrar cada compra.", "",
      "### Event-driven", "", "- Quando o cliente confirmar o pagamento, o sistema deve ativar a assinatura.", "",
      "### Unwanted-behavior", "", "- O sistema não deve cobrar duas vezes o mesmo ciclo.", "",
    ].join("\n")));
    const r = run(["validate"]);
    assert.doesNotMatch(r.stdout + r.stderr, /Ubiquitous:|Event-driven:|Unwanted-behavior:/, r.stdout + r.stderr);
    mkdirSync(path.join(dir, "x"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
