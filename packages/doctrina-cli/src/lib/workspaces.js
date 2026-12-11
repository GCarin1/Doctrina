// @ts-check
// Workspace aliases (change 0204).
//
// A project often reads a sibling repository: a shared norms corpus, the
// service it calls, the design system it renders. `.doctrina/config.json`
// names each one once — `"workspaces": { "norms": "../team-norms" }` — and
// artifacts cite files in it as `norms:/path/inside.md`. One rename of the
// sibling folder is then one line of config, and `validate` says which
// citation stopped resolving.
//
// A workspace that is not on this machine (a CI runner that never cloned
// the sibling) is a warning, not an error: the reference cannot be checked,
// which is not the same as being wrong.

import path from "node:path";
import { readdirSync } from "node:fs";
import { exists, isDir, isFile, read } from "./fs-ops.js";
import { loadOptions } from "./config.js";

/** Every `alias:/path` reference to a DECLARED alias in a text, with its line. */
export function aliasRefs(text, aliases) {
  const out = [];
  if (!aliases.length) return out;
  const re = new RegExp(`(?<![A-Za-z0-9_./-])(${aliases.map(escape).join("|")}):/([^\\s\`)\\]>"'|]+)`, "g");
  String(text).split(/\r?\n/).forEach((line, i) => {
    for (const m of line.matchAll(re)) out.push({ alias: m[1], rel: m[2].replace(/[.,;:]+$/, ""), line: i + 1 });
  });
  return out;
}

/** The absolute path an `alias:/rel` reference names, or null for an unknown alias. */
export function resolveAlias(projectRoot, ref, workspaces = loadOptions(projectRoot).workspaces) {
  const m = String(ref).match(/^([a-z][a-z0-9-]*):\/(.+)$/i);
  if (!m || !(m[1] in workspaces)) return null;
  return path.resolve(projectRoot, workspaces[m[1]], m[2]);
}

// The living documents a reference may sit in: the hub, product intent,
// specs, contracts, skills, open changes and accepted decisions. History
// (archived changes) is never re-checked — it cited what existed then.
function livingDocs(projectRoot) {
  const d = path.join(projectRoot, ".doctrina");
  const files = ["AGENTS.md", ".doctrina/product.md"].map((f) => path.join(projectRoot, f)).filter(isFile);
  const walk = (dir, depth) => {
    if (!isDir(dir)) return;
    for (const name of readdirSync(dir)) {
      if (name === "archive") continue;
      const abs = path.join(dir, name);
      if (isDir(abs) && depth > 0) walk(abs, depth - 1);
      else if (name.endsWith(".md")) files.push(abs);
    }
  };
  for (const sub of ["specs", "contracts", "skills", "changes", "decisions"]) walk(path.join(d, sub), 3);
  return files;
}

/** `validate`'s findings: unresolved references (error), absent workspaces (warning). */
export function workspaceFindings(projectRoot) {
  const errors = [];
  const warnings = [];
  const { workspaces } = loadOptions(projectRoot);
  const aliases = Object.keys(workspaces);
  if (!aliases.length) return { errors, warnings };
  const absent = new Set();
  for (const alias of aliases) {
    if (!isDir(path.resolve(projectRoot, workspaces[alias]))) {
      absent.add(alias);
      warnings.push(`workspace "${alias}" points to ${workspaces[alias]}, which is not on this machine — its references are not checked`);
    }
  }
  for (const file of livingDocs(projectRoot)) {
    const rel = path.relative(projectRoot, file).split(path.sep).join("/");
    for (const ref of aliasRefs(read(file), aliases)) {
      if (absent.has(ref.alias)) continue;
      if (!exists(path.resolve(projectRoot, workspaces[ref.alias], ref.rel))) {
        errors.push(`${rel}:${ref.line} cites ${ref.alias}:/${ref.rel}, which does not exist in ${workspaces[ref.alias]}`);
      }
    }
  }
  return { errors, warnings };
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
