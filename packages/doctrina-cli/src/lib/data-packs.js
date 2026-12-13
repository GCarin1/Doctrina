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
// copy: every value replaced by a fake of its type, recognised ones passing
// the same checks, the same input giving the same fake under this checkout's
// seed (joins between files survive).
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

// ---- fields -------------------------------------------------------------

/** A delimited text as rows of cells: quotes, doubled quotes and line breaks inside quotes respected. */
function parseDelimited(/** @type {string} */ text, /** @type {string} */ sep) {
  /** @type {string[][]} */
  const rows = [];
  /** @type {string[]} */
  let row = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch !== '"') cur += ch;
      else if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cur); cur = ""; } else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; } else cur += ch;
  }
  if (cur !== "" || row.length > 0) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

const DATE = /^(?:\d{4}-\d{2}-\d{2}(?:[T ][\d:.,Z+-]*)?|\d{1,2}[/.-]\d{1,2}[/.-]\d{4}(?:[T ][\d:.,Z+-]*)?)$/;
const NUMBER = /^[-+]?(?:(?:R\$|US\$|\$|€|£)\s?)?\d[\d.,]*\s?%?$/;
const BOOLEAN = /^(?:true|false|yes|no|sim|não|nao)$/i;

/** The type of one value: what a fake of it has to look like. */
function typeOf(/** @type {string} */ value) {
  const v = value.trim();
  return v === "" ? "empty" : DATE.test(v) ? "date" : NUMBER.test(v) ? "number" : BOOLEAN.test(v) ? "boolean" : "text";
}

/**
 * A data file read as a table, as JSON, or as plain text. A first row that
 * holds a value (personal data, a number, a date) is data, not a header: its
 * cells would be printed and copied as field names.
 * @param {string} name
 * @param {string} raw
 * @param {ReturnType<typeof detectors>} dets
 * @param {{ header?: boolean }} [opts]
 */
function readData(name, raw, dets, { header: wantHeader = true } = {}) {
  const bom = raw.startsWith("﻿") ? "﻿" : "";
  const text = raw.slice(bom.length).replace(/\r\n/g, "\n");
  if (/\.json$/i.test(name)) {
    try { return { kind: /** @type {const} */ ("json"), bom, docs: [JSON.parse(text)], perLine: false }; } catch { /* not JSON: read as text */ }
  }
  if (/\.(?:jsonl|ndjson)$/i.test(name)) {
    try { return { kind: /** @type {const} */ ("json"), bom, docs: text.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)), perLine: true }; } catch { /* read as text */ }
  }
  if (/\.(?:csv|tsv)$/i.test(name)) {
    const first = text.split("\n")[0] ?? "";
    const sep = /\.tsv$/i.test(name) ? "\t" : [";", ",", "\t", "|"].reduce((best, s) => (first.split(s).length > first.split(best).length ? s : best), ",");
    const rows = parseDelimited(text, sep);
    const valued = (rows[0] ?? []).some((x) => ["date", "number"].includes(typeOf(x)) || findData(x, dets).length > 0);
    const header = wantHeader && !valued ? (rows.shift() ?? []) : null;
    const width = rows.reduce((w, r) => Math.max(w, r.length), header?.length ?? 0);
    const names = Array.from({ length: width }, (_, i) => header?.[i]?.trim() || `column ${i + 1}`);
    return { kind: /** @type {const} */ ("table"), bom, sep, header, names, rows };
  }
  return { kind: /** @type {const} */ ("text"), bom, lines: text.split("\n") };
}

/** Every value of a data file, by field. */
function fieldsOf(/** @type {ReturnType<typeof readData>} */ data) {
  /** @type {Map<string, string[]>} */
  const fields = new Map();
  const add = (/** @type {string} */ k, /** @type {unknown} */ v) => {
    if (!fields.has(k)) fields.set(k, []);
    if (v !== null && v !== undefined) fields.get(k)?.push(String(v));
  };
  if (data.kind === "table") {
    for (const n of data.names) if (!fields.has(n)) fields.set(n, []);
    for (const r of data.rows) r.forEach((v, i) => add(data.names[i], v));
    return { fields, rows: data.rows.length };
  }
  if (data.kind === "json") {
    const walk = (/** @type {any} */ v, /** @type {string} */ prefix) => {
      if (Array.isArray(v)) v.forEach((x) => walk(x, prefix));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, prefix ? `${prefix}.${k}` : k);
      else add(prefix || "(value)", v);
    };
    for (const d of data.docs) walk(d, "");
    return { fields, rows: data.perLine ? data.docs.length : Array.isArray(data.docs[0]) ? data.docs[0].length : 1 };
  }
  data.lines.forEach((l) => add("(text)", l));
  return { fields, rows: data.lines.length };
}

// ---- profile ------------------------------------------------------------

/**
 * What each field of a data file holds — the kinds of personal data found,
 * with counts, its type, and whether it is free text no detector recognised
 * (`unclassified`: to a detector a name, an address and a status look the
 * same) — never a value.
 * @param {string} name
 * @param {string} text
 * @param {string[]} packs
 * @param {{ header?: boolean }} [opts]
 */
export function profileData(name, text, packs, opts = {}) {
  const dets = detectors(packs);
  const { fields, rows } = fieldsOf(readData(name, text, dets, opts));
  /** @type {Array<{ field: string, type: string, kinds: Record<string, number>, values: number }>} */
  const out = [];
  for (const [field, values] of fields) {
    /** @type {Record<string, number>} */
    const kinds = {};
    const types = new Set();
    for (const v of values) {
      // What is left once the recognised data is out: "call Ana, 529…" is
      // still text nobody recognised.
      let rest = v;
      for (const f of findData(v, dets)) {
        kinds[f.id] = (kinds[f.id] ?? 0) + 1;
        rest = rest.replace(f.value, "");
      }
      const t = typeOf(rest);
      if (t !== "empty") types.add(t);
    }
    const type = types.size === 0 ? (Object.keys(kinds).length > 0 ? "personal" : "empty") : types.size === 1 ? String([...types][0]) : "text";
    out.push({ field, type, kinds, values: values.length });
  }
  return {
    rows,
    fields: out,
    personal: out.filter((f) => Object.keys(f.kinds).length > 0).map((f) => f.field),
    unclassified: out.filter((f) => f.type === "text").map((f) => f.field),
  };
}

// ---- fixture ------------------------------------------------------------
//
// THE RULE IS INVERTED (change 0393): every value is replaced, except in the
// fields a person names with --keep. The copy used to replace what a detector
// recognised, so a column of names went through as it was, in a file called
// synthetic.

/** Deterministic digits from a value: under one seed, the same input always gives the same fake. */
function seededDigits(/** @type {string} */ value, /** @type {number} */ n) {
  let out = "";
  let i = 0;
  while (out.length < n) {
    out += createHash("sha256").update(`${i++}\u0000${value}`).digest("hex").replace(/[a-f]/g, "").slice(0, n);
  }
  return out.slice(0, n);
}

const salted = (/** @type {string} */ value, /** @type {string} */ seed) => (seed ? `${seed}\u0000${value}` : value);

/** Pour new digits into the skeleton of the original (dots, dashes, slashes, spaces kept). */
function pour(/** @type {string} */ original, /** @type {string} */ newDigits) {
  let i = 0;
  return original.replace(/\d/g, () => newDigits[i++] ?? "0");
}

/** A fake value of the same kind and format that passes the same checks. */
export function fakeFor(/** @type {string} */ id, /** @type {string} */ value, seed = "") {
  const from = salted(value, seed);
  if (id === "email") {
    const n = Number(seededDigits(from, 6));
    return `person${n}@example.com`;
  }
  if (id === "cpf") {
    let base = seededDigits(from, 9);
    if (/^(\d)\1{8}$/.test(base)) base = "1" + base.slice(1, 8) + "2";
    return pour(value, base + cpfDigits(base));
  }
  if (id === "cnpj") {
    const base = seededDigits(from, 8) + "0001";
    return pour(value, base + cnpjDigits(base));
  }
  if (id === "phone-br") {
    // Keep the country and area code, replace the subscriber number.
    const head = value.match(/^(?:\+55[\s-]?\(?\d{2}\)?[\s-]?|\(\d{2}\)\s?)/)?.[0] ?? "";
    const rest = value.slice(head.length);
    const n = digits(rest).length;
    return head + pour(rest, (n === 9 ? "9" : "") + seededDigits(from, n).slice(n === 9 ? 1 : 0));
  }
  return pour(value, seededDigits(from, digits(value).length));
}

/** A text with every RECOGNISED personal value replaced by a fake of the same kind; the rest is kept. */
export function fixtureText(/** @type {string} */ text, /** @type {string[]} */ packs, seed = "") {
  const found = findData(text, detectors(packs));
  let out = "";
  let at = 0;
  /** @type {Record<string, number>} */
  const replaced = {};
  for (const f of found) {
    out += text.slice(at, f.index) + fakeFor(f.id, f.value, seed);
    at = f.index + f.value.length;
    replaced[f.id] = (replaced[f.id] ?? 0) + 1;
  }
  return { text: out + text.slice(at), replaced };
}

/** New digits in the skeleton of a number: same length and separators, no leading zero it did not have. */
function fakeNumber(/** @type {string} */ value, /** @type {string} */ seed) {
  const own = digits(value);
  let d = seededDigits(salted(value, seed), own.length);
  if (own.length > 1 && own[0] !== "0" && d[0] === "0") d = "1" + d.slice(1);
  if (d === own) d = d.slice(0, -1) + String((Number(d.slice(-1)) + 1) % 10);
  return pour(value, d);
}

/** Another date in the same format, between the years given. */
function fakeDate(/** @type {string} */ value, /** @type {string} */ seed, /** @type {[number, number]} */ [from, to]) {
  const s = seededDigits(salted(value, seed), 14);
  const two = (/** @type {number} */ n) => String(n).padStart(2, "0");
  const year = from + (Number(s.slice(0, 4)) % (to - from + 1));
  const month = two(1 + (Number(s.slice(4, 6)) % 12));
  const day = two(1 + (Number(s.slice(6, 8)) % 28));
  // The time keeps its shape: hours and minutes are new, the rest is zero.
  const time = (/** @type {string} */ t) => {
    const m = t.match(/^([T ])\d{2}:\d{2}(:\d{2})?([.,]\d+)?(.*)$/);
    return m ? `${m[1]}${two(Number(s.slice(8, 10)) % 24)}:${two(Number(s.slice(10, 12)) % 60)}${m[2] ? ":00" : ""}${m[3] ? m[3][0] + "0".repeat(m[3].length - 1) : ""}${m[4]}` : "";
  };
  const iso = value.match(/^\d{4}-\d{2}-\d{2}(.*)$/);
  if (iso) return `${year}-${month}-${day}${time(iso[1])}`;
  const local = value.match(/^\d{1,2}([/.-])\d{1,2}[/.-]\d{4}(.*)$/);
  return local ? `${day}${local[1]}${month}${local[1]}${year}${time(local[2])}` : "";
}

const yearOf = (/** @type {string} */ v) => Number(v.match(/(?<!\d)(\d{4})(?!\d)/)?.[1] ?? 2000);

/** Plain text with its shape and none of its content: recognised data faked, other letters x, other digits new. */
function maskText(/** @type {string} */ line, /** @type {string[]} */ packs, /** @type {string} */ seed, /** @type {(id: string) => void} */ count) {
  const mask = (/** @type {string} */ s) => s
    .replace(/\d+/g, (d) => seededDigits(salted(d, seed), d.length))
    .replace(/\p{L}/gu, (ch) => (ch === ch.toUpperCase() && ch !== ch.toLowerCase() ? "X" : "x"));
  let out = "";
  let at = 0;
  for (const f of findData(line, detectors(packs))) {
    out += mask(line.slice(at, f.index)) + fakeFor(f.id, f.value, seed);
    at = f.index + f.value.length;
    count(f.id);
  }
  return out + mask(line.slice(at));
}

const BOOLEAN_PAIRS = [["true", "false"], ["yes", "no"], ["sim", "não"], ["sim", "nao"]];

/**
 * The synthetic copy of a data file: every value replaced by a fake of its
 * type, except in the fields named in `keep` — where recognised personal
 * data is replaced all the same.
 * @param {string} name
 * @param {string} raw
 * @param {string[]} packs
 * @param {{ keep?: string[], seed?: string, header?: boolean }} [opts]
 */
export function fixtureData(name, raw, packs, { keep = [], seed = "", header = true } = {}) {
  const dets = detectors(packs);
  const data = readData(name, raw, dets, { header });
  const { fields } = fieldsOf(data);
  /** @type {Record<string, number>} */
  const replaced = {};
  const count = (/** @type {string} */ id, n = 1) => { replaced[id] = (replaced[id] ?? 0) + n; };
  const matches = (/** @type {string} */ k, /** @type {string} */ field) => k === field || field.endsWith(`.${k}`);
  const isKept = (/** @type {string} */ field) => keep.some((k) => matches(k, field));
  /** @type {Map<string, [number, number]>} */
  const years = new Map();
  for (const [f, values] of fields) {
    const ys = values.filter((v) => typeOf(v) === "date").map(yearOf);
    if (ys.length > 0) years.set(f, ys.reduce((a, y) => /** @type {[number, number]} */ ([Math.min(a[0], y), Math.max(a[1], y)]), /** @type {[number, number]} */ ([ys[0], ys[0]])));
  }
  const fake = (/** @type {string} */ field, /** @type {string} */ given) => {
    const value = given.trim();
    if (value === "") return given;
    if (isKept(field)) {
      const r = fixtureText(given, packs, seed);
      for (const [id, n] of Object.entries(r.replaced)) count(id, n);
      return r.text;
    }
    const found = findData(value, dets);
    if (found.length === 1 && found[0].value === value) { count(found[0].id); return fakeFor(found[0].id, value, seed); }
    const type = typeOf(value);
    count(type);
    if (type === "date") return fakeDate(value, seed, years.get(field) ?? [2000, 2000]);
    if (type === "number") return fakeNumber(value, seed);
    if (type === "boolean") {
      const pair = BOOLEAN_PAIRS.find((p) => p.includes(value.toLowerCase())) ?? BOOLEAN_PAIRS[0];
      return pair[Number(seededDigits(salted(value, seed), 2)) % 2];
    }
    return `${(field.split(".").pop() ?? "").replace(/\s+/g, "-") || "text"}-${seededDigits(salted(value, seed), 6)}`;
  };
  const names = [...fields.keys()];
  const meta = { replaced, header: data.kind === "table" ? data.header : null, fields: names, kept: names.filter(isKept), unknownKeep: keep.filter((k) => !names.some((f) => matches(k, f))) };
  if (data.kind === "table") {
    const cell = (/** @type {string} */ v) => (v.includes(data.sep) || /["\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const rows = data.rows.map((r) => r.map((v, i) => cell(fake(data.names[i], v))).join(data.sep));
    return { text: data.bom + [...(data.header ? [data.header.map(cell).join(data.sep)] : []), ...rows].join("\n") + "\n", ...meta };
  }
  if (data.kind === "json") {
    const walk = (/** @type {any} */ v, /** @type {string} */ prefix) => {
      if (Array.isArray(v)) return v.map((x) => walk(x, prefix));
      if (v && typeof v === "object") {
        // A key can be data too: records indexed by CPF.
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [fixtureText(k, packs, seed).text, walk(x, prefix ? `${prefix}.${k}` : k)]));
      }
      const field = prefix || "(value)";
      if (v === null || (isKept(field) && typeof v !== "string")) return v;
      if (typeof v === "boolean") { count("boolean"); return Number(seededDigits(salted(`${field}${v}`, seed), 2)) % 2 === 0; }
      if (typeof v === "number") { count("number"); const n = Number(fakeNumber(String(v), seed)); return Number.isFinite(n) ? n : 0; }
      return fake(field, v);
    };
    const docs = data.docs.map((d) => walk(d, ""));
    return { text: data.bom + (data.perLine ? docs.map((d) => JSON.stringify(d)).join("\n") : JSON.stringify(docs[0], null, 2)) + "\n", ...meta };
  }
  return { text: data.bom + data.lines.map((l) => maskText(l, packs, seed, count)).join("\n"), ...meta };
}
