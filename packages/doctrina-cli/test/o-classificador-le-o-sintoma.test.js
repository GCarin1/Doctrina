// @ts-check
// Change 0361 (plan item 2.2): the lane classifier scored 58/64 on the suite
// its rules were written against, and 27/50 on a held-out set written before
// tuning — the rules had learned the test. Two general rules close most of
// the gap: incident SYMPTOMS (a 5xx, "is down", "did not run", a resource
// running out, a latency spike, "since the deploy") mean runtime; the VERB
// that opens the request weighs more than the nouns after it — "implement
// retries in the deploy job" is a feature, "remove the unused helpers" a
// chore. Renaming what users call is a product change. The held-out set
// stays apart from the tuning set, with its own floor.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classify } from "../src/lib/triage-model.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const suite = (/** @type {string} */ name) => JSON.parse(readFileSync(path.join(repoRoot, ".doctrina", "evals", `${name}.json`), "utf8"));
const score = (/** @type {any} */ s) => s.cases.filter((/** @type {any} */ c) => classify(c.prompt).lane === c.expect).length / s.cases.length;

test("symptoms of an incident read as runtime, in English and Portuguese", () => {
  for (const p of ["The orders API started returning 502 after the release", "O pagamento está dando erro 500 desde as 10h", "The site is down for users in Europe", "O job de faturamento não rodou hoje de madrugada", "Memory usage keeps growing until the container is killed", "O build travou depois da etapa de testes"]) {
    assert.equal(classify(p).lane, "runtime", p);
  }
});

test("the opening verb outweighs the nouns after it; renaming what users call is product", () => {
  assert.equal(classify("Implement retries for the flaky network call in the deploy job").lane, "product");
  assert.equal(classify("Declare the release workflow wiring in a contract").lane, "product");
  assert.equal(classify("Remove the unused helper functions from utils").lane, "chore");
  assert.equal(classify("Excluir scripts antigos que ninguém usa mais").lane, "chore");
  assert.equal(classify("Run the formatter over the lib folder").lane, "chore");
  assert.equal(classify("Rename the command so an intentional rename stops warning").lane, "product");
});

test("the tuning set holds its 95% floor and the held-out set, kept apart, holds the floor it was measured at", () => {
  const tuning = suite("triage");
  const held = suite("triage-holdout");
  assert.ok(tuning.cases.length >= 100 && held.cases.length >= 50);
  assert.equal(tuning.min, 0.95);
  assert.ok(score(tuning) >= tuning.min, `tuning ${score(tuning)}`);
  assert.ok(score(held) >= held.min, `held-out ${score(held)}`);
  const prompts = new Set(tuning.cases.map((/** @type {any} */ c) => c.prompt));
  assert.ok(held.cases.every((/** @type {any} */ c) => !prompts.has(c.prompt)), "no held-out prompt is in the tuning set");
});
