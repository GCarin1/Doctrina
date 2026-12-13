// @ts-check
// Change 0391 (dogfood 8, item 17): a request naming a file gave the id
// 0001-precodetexto-texto-src-preco-texto-js — the path took the words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { slugFromPrompt } from "../src/lib/lexicon.js";

test("a path in the request counts as its file's name in the id", () => {
  assert.equal(slugFromPrompt("Implementar cobrar(total) em src/pagamento.js que monta a requisição"), "cobrar-total-pagamento-monta");
  assert.equal(slugFromPrompt("fix the parser in lib/report/csv-parse.ts for empty rows"), "fix-parser-csv-parse-empty");
  assert.equal(slugFromPrompt("cortar a 0.17.0"), "cortar-0-17-0", "a version is still one word");
  assert.equal(slugFromPrompt("add a test for the spec export"), "test-spec-export", "prose words stay");
});
