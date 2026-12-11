// @ts-check
import { detectLanguage } from "./lexicon.js";
// Structural EARS checks for capability specs. The clarify command catches
// word-level smells; this catches grammar-shape problems per EARS section.
// All findings are warnings: specs evolve, validation should not block.

// A prohibition negates its own modal. Either the modal directly
// ("shall not", "shall never") or the object the verb takes, immediately
// ("shall do no work", "shall carry neither X nor Y").
//
// The gap is ONE word wide on purpose. Allowing two lets "shall report when
// no contracts are declared" back in — a report, not a prohibition, and the
// exact shape this check exists to keep out of the must-not section.
const UNWANTED_NEGATION =
  /\bshall\s+(?:not|never)\b|\bshall\s+\w+\s+(?:no|neither|nothing)\b/i;

// The same grammar in Portuguese (change 0273). A project written in
// Portuguese writes "O sistema deve …", "Quando …, o sistema deve …",
// "Enquanto …", "Onde …, o sistema pode …", "O sistema não deve …" — and
// every one of its requirements was flagged for a missing "shall". Each
// form is accepted beside its English one; the language only chooses the
// words of the warning. The prohibition keeps the same one-word rule:
// "não deve", "nunca deve", or the object negated ("deve fazer nenhum").
// JavaScript's \b is ASCII: it finds no edge after "deverá". Portuguese
// words are bounded by letters of any script instead.
const W = (/** @type {string} */ body) => new RegExp(`(?<![\\p{L}\\p{N}_])(?:${body})(?![\\p{L}\\p{N}_])`, "iu");
const PT_MODAL = "deve|dever[aá]|devem|dever[aã]o";
const PT_UNWANTED_NEGATION = new RegExp(
  `${W(`(?:n[aã]o|nunca|jamais)\\s+(?:${PT_MODAL}|pode|poder[aá])`).source}|${W(`(?:${PT_MODAL})\\s+[\\p{L}-]+\\s+(?:nenhum|nenhuma|nada)`).source}`, "iu");

const MODAL = new RegExp(`\\bshall\\b|${W(PT_MODAL).source}`, "iu");
const MAY = new RegExp(`\\bmay\\b|${W("pode|poder[aá]|podem|poder[aã]o").source}`, "iu");
const WHEN = /^(?:when|quando)\b/i;
const WHILE = /^(?:while|enquanto)\b/i;
const WHERE = /^(?:where|onde)\b/i;

/** The words of each warning, by language. */
const SAY = {
  en: {
    whenUbiq: "event-shaped requirement (starts with \"When\") — move to ### Event-driven",
    whileUbiq: "state-shaped requirement (starts with \"While\") — move to ### State-driven",
    whereUbiq: "optional-shaped requirement (starts with \"Where\") — move to ### Optional",
    ubiq: "missing \"shall\" — ubiquitous form is \"The system shall ...\"",
    when: "expected \"When <trigger>, the system shall ...\"",
    whenShall: "missing \"shall\" after the When-trigger",
    while: "expected \"While <state>, the system shall ...\"",
    whileShall: "missing \"shall\" after the While-state",
    unwanted: "missing \"shall\" — unwanted-behavior form is \"The system shall not ...\"",
    negation: "missing a negation on \"shall\" — unwanted-behavior forbids something "
      + "(\"shall not ...\", \"shall never ...\", \"shall <verb> no ...\"); a "
      + "requirement that only reports or accepts belongs in another section",
    where: "expected \"Where <feature is present>, the system may ...\"",
    may: "missing \"may\" — optional requirements use may, not shall",
  },
  pt: {
    whenUbiq: "requisito de evento (começa com \"Quando\") — mova para ### Event-driven",
    whileUbiq: "requisito de estado (começa com \"Enquanto\") — mova para ### State-driven",
    whereUbiq: "requisito opcional (começa com \"Onde\") — mova para ### Optional",
    ubiq: "falta \"deve\" — a forma ubíqua é \"O sistema deve ...\" (ou \"The system shall ...\")",
    when: "esperado \"Quando <gatilho>, o sistema deve ...\" (ou \"When ..., the system shall ...\")",
    whenShall: "falta \"deve\" depois do gatilho Quando",
    while: "esperado \"Enquanto <estado>, o sistema deve ...\" (ou \"While ..., the system shall ...\")",
    whileShall: "falta \"deve\" depois do estado Enquanto",
    unwanted: "falta \"deve\" — a forma de comportamento indesejado é \"O sistema não deve ...\"",
    negation: "falta a negação em \"deve\" — comportamento indesejado proíbe algo "
      + "(\"não deve ...\", \"nunca deve ...\", \"deve <verbo> nenhum ...\"); um "
      + "requisito que só relata ou aceita pertence a outra seção",
    where: "esperado \"Onde <recurso presente>, o sistema pode ...\" (ou \"Where ..., the system may ...\")",
    may: "falta \"pode\" — requisitos opcionais usam pode, não deve",
  },
};

/** @typedef {typeof SAY.en} Words */

const SECTION_RULES = [
  {
    match: /^###\s+Ubiquitous/i,
    name: "Ubiquitous",
    check(/** @type {string} */ req, /** @type {Words} */ w) {
      if (WHEN.test(req)) return w.whenUbiq;
      if (WHILE.test(req)) return w.whileUbiq;
      if (WHERE.test(req)) return w.whereUbiq;
      if (!MODAL.test(req)) return w.ubiq;
      return null;
    },
  },
  {
    match: /^###\s+Event-driven/i,
    name: "Event-driven",
    check(/** @type {string} */ req, /** @type {Words} */ w) {
      if (!WHEN.test(req)) return w.when;
      if (!MODAL.test(req)) return w.whenShall;
      return null;
    },
  },
  {
    match: /^###\s+State-driven/i,
    name: "State-driven",
    check(/** @type {string} */ req, /** @type {Words} */ w) {
      if (!WHILE.test(req)) return w.while;
      if (!MODAL.test(req)) return w.whileShall;
      return null;
    },
  },
  {
    match: /^###\s+Unwanted/i,
    name: "Unwanted-behavior",
    check(/** @type {string} */ req, /** @type {Words} */ w) {
      if (!MODAL.test(req)) return w.unwanted;
      // The negation has to hang off the MODAL, not merely appear somewhere in
      // the sentence. Searching the whole line let "no" the determiner stand
      // in for a prohibition: "the system shall report it as a finding, because
      // a claim over code that is not there..." forbids nothing and passed.
      // Two requirements of this repository's own specs were positive
      // obligations filed under must-not for exactly that reason.
      //
      // Both attachments count: "shall not/never <verb>", and the form that
      // negates the object instead — "shall do no work", "shall carry neither".
      if (!UNWANTED_NEGATION.test(req) && !PT_UNWANTED_NEGATION.test(req)) return w.negation;
      return null;
    },
  },
  {
    match: /^###\s+Optional/i,
    name: "Optional",
    check(/** @type {string} */ req, /** @type {Words} */ w) {
      if (!WHERE.test(req)) return w.where;
      if (!MAY.test(req)) return w.may;
      return null;
    },
  },
];

// Check one spec text. Returns [{ line, message }]. Only applies to specs
// that declare a "## Requirements (EARS)" section; bug-shape specs and
// free-form specs are skipped entirely. `language` is the project's
// ("en", "pt"); null or absent reads it from the spec's own words.
/**
 * @param {string} text
 * @param {{ language?: string | null }} [opts]
 */
export function checkEars(text, { language = null } = {}) {
  const w = SAY[language === "pt" || language === "en" ? language : detectLanguage(requirementsOf(text))];
  const lines = text.split("\n");
  const findings = [];

  let inRequirements = false;
  let rule = null;
  let req = null; // { line, text }

  const flush = () => {
    if (req && rule) {
      const message = rule.check(req.text.trim(), w);
      if (message) findings.push({ line: req.line, message: `${rule.name}: ${message}` });
    }
    req = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (/^##\s+Requirements \(EARS\)/i.test(line)) {
      inRequirements = true;
      continue;
    }
    if (!inRequirements) continue;
    if (/^##\s+/.test(line)) {
      // Left the Requirements section.
      flush();
      break;
    }
    if (/^###\s+/.test(line)) {
      flush();
      rule = SECTION_RULES.find((r) => r.match.test(line)) ?? null;
      continue;
    }
    if (/^-\s+/.test(line)) {
      flush();
      req = { line: i + 1, text: line.replace(/^-\s+/, "") };
      continue;
    }
    // Continuation of the current bullet (indented text or nested bullet).
    if (req && /^\s+\S/.test(line)) {
      req.text += " " + line.trim();
    }
  }
  flush();
  return findings;
}

export function isEarsSpec(text) {
  return /^##\s+Requirements \(EARS\)/im.test(text);
}

/** The Requirements section alone: what the language is read from. */
function requirementsOf(/** @type {string} */ text) {
  const m = /^##\s+Requirements \(EARS\)[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(text);
  // Without the template's comment (change 0336, round 6): its English
  // forms outweighed fourteen Portuguese requirements, and the warnings
  // that told the author to write "O sistema deve" came out in English.
  // Nor its headings: "Unwanted-behavior (must-not)" counted as English.
  return (m ? m[1] : text).replace(/<!--[\s\S]*?-->/g, "").replace(/^#{1,6}\s.*$/gm, "");
}
