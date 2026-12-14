// @ts-check
// Change 0377 (dogfood 8, item 1): ten of twelve requests for a new
// capability landed in an existing spec they shared a few words with — a
// payment request in the cart spec — and undoing it took a manual rm -r. A
// guessed delta is written only when the request names the capability, or
// shares most of its words with it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const cliEntry = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "index.js");

function project() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "guessname-"));
  const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cliEntry, ...args], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, NO_COLOR: "1" } });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  run(["init", "--non-interactive", "--project-name", "p"]);
  run(["spec", "new", "carrinho", "--purpose", "Calcula o total do carrinho de compras.", "--requirement", "ubiquitous: O sistema deve calcular o total como a soma de preço vezes quantidade de cada item."]);
  return { dir, run };
}

const deltas = (/** @type {string} */ dir) => {
  const ch = path.join(dir, ".doctrina", "changes");
  const id = readdirSync(ch).find((n) => n !== "archive" && !n.startsWith("."));
  const specs = path.join(ch, String(id), "specs");
  return existsSync(specs) ? readdirSync(specs) : [];
};

test("a request that only shares words with a spec gets no delta in it", () => {
  const p = project();
  try {
    const out = p.run(["work", "Implementar cobrar(total) em src/pagamento.js que monta a requisição para a API de pagamentos com teste"]).stdout;
    assert.deepEqual(deltas(p.dir), []);
    assert.match(out, /none of these is named in the request — no delta was written for it/);
    assert.match(out, /doctrina change delta 0001-[a-z0-9-]+ <new-name> …` writes its spec inside this change/);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});

test("a request that names the capability still gets its guessed delta", () => {
  const p = project();
  try {
    p.run(["work", "cupom de desconto percentual no total do carrinho"]);
    assert.deepEqual(deltas(p.dir), ["carrinho"]);
  } finally { rmSync(p.dir, { recursive: true, force: true }); }
});
