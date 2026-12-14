// @ts-check
// Change 0400 (the 0.28 x 0.29 comparison, Haiku agents): for a new
// capability the hint said `spec new` while step 2 said "not spec new", and
// step 1 sent the agent to read a ranked spec the request never named; the
// approval of a high-risk capability came after step 5 said "implement";
// the card format was only in `change fill --help`; and the id spelled one
// word three times (`precodetexto-texto-preco-texto`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { slugFromPrompt } from "../src/lib/lexicon.js";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "playbook-0400-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "loja"]);
  run(["spec", "new", "carrinho", "--purpose", "Calcula o total do carrinho de compras.",
    "--requirement", "ubiquitous: O sistema deve calcular o total como a soma de preco vezes quantidade."]);
  return { dir, run };
}

test("a new capability is written with change delta, and step 1 reads no spec the request does not name", () => {
  const { dir, run } = project();
  try {
    const work = run(["work", "Implemente a função precoDeTexto(texto) em src/preco-texto.js — converte um preço escrito em reais para número"]);
    assert.equal(work.status, 0, work.stderr);
    assert.match(work.stdout, /none of these is named in the request/);
    assert.match(work.stdout, /If the request is a new capability: `doctrina change delta 0001-[a-z0-9-]+ <new-name> …` writes its spec inside this change \(not `spec new`\)/);
    assert.doesNotMatch(work.stdout, /`doctrina spec new <name>` and a delta/);
    assert.match(work.stdout, /doctrina context --for /);
    assert.doesNotMatch(work.stdout, /doctrina context carrinho/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the approval comes before the steps, and step 4 shows the card a tick runs", () => {
  const { dir, run } = project();
  try {
    run(["spec", "new", "pagamento"]);
    run(["spec", "set", "pagamento", "--risk", "high"]);
    const work = run(["work", "--capability", "pagamento", "taxa de conveniencia", "--id", "0001-taxa"]);
    const out = work.stdout;
    const approval = out.indexOf("approval first: pagamento is Risk: high");
    assert.ok(approval > 0, out);
    assert.ok(approval < out.indexOf("In short:"), "the approval is said before the steps");
    assert.equal(out.split("Risk: high").length - 1, 1, "said once");
    assert.match(out, /doctrina context pagamento --for /);
    assert.match(out, /doctrina change fill 0001-taxa --what "\.\.\." --task "<task> \| Files: <paths> \| Verify: <command>"/);
    assert.match(out, /a task with no\s+Verify: is ticked on your word/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("an id leaves out a word another one already spells", () => {
  assert.equal(slugFromPrompt("Implemente a função precoDeTexto(texto) em src/preco-texto.js — converte um preço escrito em reais"), "funcao-precodetexto-converte-escrito");
  assert.equal(slugFromPrompt("a cobrança em src/pagamento.js passa a incluir uma taxa"), "cobranca-pagamento-passa-incluir");
  assert.equal(slugFromPrompt("migrar para Node 24"), "migrar-node-24");
});
