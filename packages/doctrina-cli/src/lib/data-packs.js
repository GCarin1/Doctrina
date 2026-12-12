// @ts-check
import { createHash } from "node:crypto";

// PERSONAL-DATA PACKS (change 0373, plan item 0.3).
//
// An e-mail pattern is all the guard knew of personal data. A Brazilian
// project's real exposure is a CPF in a fixture, a CNPJ in a dump, a phone in
// a log. `guard.packs: ["br"]` adds them — a CPF and a CNPJ only when their
// check digits hold, so an order number of eleven digits is not a person —
// and `guard.data` names the files that hold real records, which the agent's
// hook asks before reading. `guard profile` says which fields of a data file
// hold which kind of data, never a value; `guard fixture` writes a synthetic
// copy whose values keep the format and pass the same checks, the same input
// always giving the same fake (joins between files survive).
//
// Node's own modules only: the agent hook reads this.

const digits = (/** @type {string} */ s) => s.replace(/\D/g, "");

/** Whether an 11-digit string is a CPF by its two check digits. */
export function validCpf(/** @type {string} */ value) {
  const d = digits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  return cpfDigits(d.slice(0, 9)) === d.slice(9);
}

function cpfDigits(/** @type {string} */ base) {
  let s = base;
  for (const len of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(s[i]) * (len + 1 - i);
    const r = sum % 11;
    s += String(r < 2 ? 0 : 11 - r);
  }
  return s.slice(9);
}

/** Whether a 14-digit string is a CNPJ by its two check digits. */
export function validCnpj(/** @type {string} */ value) {
  const d = digits(value);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  return cnpjDigits(d.slice(0, 12)) === d.slice(12);
}

function cnpjDigits(/** @type {string} */ base) {
  let s = base;
  for (const weights of [[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]]) {
    let sum = 0;
    weights.forEach((w, i) => { sum += Number(s[i]) * w; });
    const r = sum % 11;
    s += String(r < 2 ? 0 : 11 - r);
  }
  return s.slice(12);
}

/**
 * The packs: id → pii patterns, each with a validator when its shape alone
 * says too little.
 * @type {Record<string, Array<{ id: string, re: RegExp, valid?: (v: string) => boolean }>>}
 */
export const PACKS = {
  br: [
    { id: "cpf", re: /(?<![\d./-])\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?![\d./-])/g, valid: validCpf },
    { id: "cnpj", re: /(?<![\d./-])\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}(?![\d./-])/g, valid: validCnpj },
    // A phone needs a sign it is one: +55, or the area code in parentheses.
    { id: "phone-br", re: /(?:\+55[\s-]?\(?\d{2}\)?[\s-]?|\(\d{2}\)\s?)9?\d{4}-?\d{4}(?!\d)/g },
  ],
};

export const PACK_IDS = Object.keys(PACKS);

const EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g;

/** The detectors a profile and a fixture use: e-mail plus the configured packs. */
export function detectors(/** @type {string[]} */ packs) {
  return [{ id: "email", re: EMAIL }, ...packs.flatMap((p) => PACKS[p] ?? [])];
}

/** Every personal-data value in a text: `{ id, value, index }`, validators applied. */
export function findData(/** @type {string} */ text, /** @type {ReturnType<typeof detectors>} */ dets) {
  /** @type {Array<{ id: string, value: string, index: number }>} */
  const out = [];
  const taken = /** @type {Array<[number, number]>} */ ([]);
  for (const d of dets) {
    for (const m of String(text).matchAll(new RegExp(d.re.source, "g" + d.re.flags.replace("g", "")))) {
      const index = m.index ?? 0;
      if (d.valid && !d.valid(m[0])) continue;
      if (taken.some(([a, b]) => index < b && index + m[0].length > a)) continue;
      taken.push([index, index + m[0].length]);
      out.push({ id: d.id, value: m[0], index });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

// ---- profile ------------------------------------------------------------

/** Split one CSV line (quotes respected; the separator guessed from the header). */
function splitCsv(/** @type {string} */ line, /** @type {string} */ sep) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; continue; }
    if (ch === sep && !q) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}

/** The fields of a data file: CSV columns, the keys of JSON records, or the whole text as one field. */
function fieldsOf(/** @type {string} */ name, /** @type {string} */ text) {
  /** @type {Map<string, string[]>} */
  const fields = new Map();
  const add = (/** @type {string} */ k, /** @type {unknown} */ v) => {
    if (v === null || v === undefined || typeof v === "object") return;
    if (!fields.has(k)) fields.set(k, []);
    fields.get(k)?.push(String(v));
  };
  if (/\.json$/i.test(name)) {
    try {
      const data = JSON.parse(text);
      const walk = (/** @type {any} */ v, /** @type {string} */ prefix) => {
        if (Array.isArray(v)) v.forEach((x) => walk(x, prefix));
        else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, prefix ? `${prefix}.${k}` : k);
        else add(prefix || "(value)", v);
      };
      walk(data, "");
      return { fields, rows: Array.isArray(data) ? data.length : 1 };
    } catch { /* not JSON: read as text */ }
  }
  if (/\.(?:csv|tsv)$/i.test(name)) {
    const lines = text.replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim());
    const sep = /\.tsv$/i.test(name) ? "\t" : (lines[0]?.split(";").length ?? 0) > (lines[0]?.split(",").length ?? 0) ? ";" : ",";
    const header = splitCsv(lines[0] ?? "", sep).map((h) => h.trim() || "(unnamed)");
    for (const l of lines.slice(1)) splitCsv(l, sep).forEach((v, i) => add(header[i] ?? `column ${i + 1}`, v));
    return { fields, rows: Math.max(0, lines.length - 1) };
  }
  const lines = text.split(/\r?\n/);
  lines.forEach((l) => add("(text)", l));
  return { fields, rows: lines.length };
}

/**
 * Which fields of a data file hold which kind of personal data, with counts
 * — never a value.
 */
export function profileData(/** @type {string} */ name, /** @type {string} */ text, /** @type {string[]} */ packs) {
  const dets = detectors(packs);
  const { fields, rows } = fieldsOf(name, text);
  /** @type {Array<{ field: string, kinds: Record<string, number>, values: number }>} */
  const out = [];
  for (const [field, values] of fields) {
    /** @type {Record<string, number>} */
    const kinds = {};
    for (const v of values) for (const f of findData(v, dets)) kinds[f.id] = (kinds[f.id] ?? 0) + 1;
    out.push({ field, kinds, values: values.length });
  }
  return { rows, fields: out, personal: out.filter((f) => Object.keys(f.kinds).length > 0).map((f) => f.field) };
}

// ---- fixture ------------------------------------------------------------

/** Deterministic digits from a value: the same input always gives the same fake. */
function seededDigits(/** @type {string} */ value, /** @type {number} */ n) {
  let out = "";
  let i = 0;
  while (out.length < n) {
    out += createHash("sha256").update(`${i++}\u0000${value}`).digest("hex").replace(/[a-f]/g, "").slice(0, n);
  }
  return out.slice(0, n);
}

/** Pour new digits into the skeleton of the original (dots, dashes, slashes, spaces kept). */
function pour(/** @type {string} */ original, /** @type {string} */ newDigits) {
  let i = 0;
  return original.replace(/\d/g, () => newDigits[i++] ?? "0");
}

/** A fake value of the same kind and format that passes the same checks. */
export function fakeFor(/** @type {string} */ id, /** @type {string} */ value) {
  if (id === "email") {
    const n = Number(seededDigits(value, 6));
    return `person${n}@example.com`;
  }
  if (id === "cpf") {
    let base = seededDigits(value, 9);
    if (/^(\d)\1{8}$/.test(base)) base = "1" + base.slice(1, 8) + "2";
    return pour(value, base + cpfDigits(base));
  }
  if (id === "cnpj") {
    const base = seededDigits(value, 8) + "0001";
    return pour(value, base + cnpjDigits(base));
  }
  if (id === "phone-br") {
    // Keep the country and area code, replace the subscriber number.
    const head = value.match(/^(?:\+55[\s-]?\(?\d{2}\)?[\s-]?|\(\d{2}\)\s?)/)?.[0] ?? "";
    const rest = value.slice(head.length);
    const n = digits(rest).length;
    return head + pour(rest, (n === 9 ? "9" : "") + seededDigits(value, n).slice(n === 9 ? 1 : 0));
  }
  return pour(value, seededDigits(value, digits(value).length));
}

/** A synthetic copy of a text: every personal-data value replaced by a fake of the same kind. */
export function fixtureText(/** @type {string} */ text, /** @type {string[]} */ packs) {
  const found = findData(text, detectors(packs));
  let out = "";
  let at = 0;
  /** @type {Record<string, number>} */
  const replaced = {};
  for (const f of found) {
    out += text.slice(at, f.index) + fakeFor(f.id, f.value);
    at = f.index + f.value.length;
    replaced[f.id] = (replaced[f.id] ?? 0) + 1;
  }
  return { text: out + text.slice(at), replaced };
}
