// @ts-check
// Change 0324 (ADR 0040, field report P36): the close ran every verify
// check, so a change to the AI capability needed PostgreSQL because the
// database suite was declared in the same verify.json. A check may now say
// which capabilities it proves ("capabilities": ["db", "api"]); the close
// runs it only when its change touches one of them, or a capability that
// depends on one. A check that says nothing proves everything and always
// runs, and a plain `doctrina verify` runs every check.
import path from "node:path";
import { readdirSync } from "node:fs";
import { isDir } from "./fs-ops.js";
import { dependentsOf } from "./scan.js";

/**
 * The capabilities a check declares, lowercased; [] when it declares none.
 * @param {any} check
 * @returns {string[]}
 */
export function checkCapabilities(check) {
  const raw = check?.capabilities;
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  return list.map((x) => String(x).trim()).filter(Boolean);
}

/**
 * The declared capabilities that name no spec — a typo would skip the check
 * for every change, so it is refused at config time.
 * @param {string} projectRoot
 * @param {any[]} checks
 * @returns {{ check: string, unknown: string[] }[]}
 */
export function unknownCheckCapabilities(projectRoot, checks) {
  const specsDir = path.join(projectRoot, ".doctrina", "specs");
  const known = new Set(isDir(specsDir) ? readdirSync(specsDir) : []);
  const out = [];
  for (const ch of checks) {
    const unknown = checkCapabilities(ch).filter((c) => !known.has(c));
    if (unknown.length > 0) out.push({ check: String(ch?.name ?? "?"), unknown });
  }
  return out;
}

/**
 * The scope a close hands verify: the capabilities its change touches and
 * the ones that depend on them (their checks prove what the change can
 * break). Empty when the change touches none — then every check runs.
 * @param {string} projectRoot
 * @param {string[]} touched
 * @returns {string[]}
 */
export function verifyScope(projectRoot, touched) {
  if (touched.length === 0) return [];
  return [...new Set([...touched, ...dependentsOf(projectRoot, touched).map((d) => d.capability)])].sort();
}

/**
 * Whether a check is outside the scope: it declares capabilities and none is
 * in it. A check that declares none, or a run with no scope, is in.
 * @param {any} check
 * @param {string[]} scope
 */
export function outOfScope(check, scope) {
  const declared = checkCapabilities(check);
  return scope.length > 0 && declared.length > 0 && !declared.some((c) => scope.includes(c));
}
