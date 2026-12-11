// @ts-check
// Contract pins (change 0204).
//
// A contract that depends on a file another team owns — the API description
// a frontend calls, the event schema a consumer reads — records the sha256
// of the version it was written against, in a `## Pins` section:
//
//   - `api:/openapi.yaml` sha256:<64 hex> (2026-12-11)
//
// `contract check`, the close's runtime step and `doctor` all read the
// section through `checkPins`: a pinned file that changed, or vanished, is an
// error until someone reviews the new version and pins it again. A path may
// be project-relative or a workspace alias reference.

import path from "node:path";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { getSection } from "./doc-model.js";
import { isDir, isFile } from "./fs-ops.js";
import { loadOptions } from "./config.js";
import { resolveAlias } from "./workspaces.js";

const PIN_LINE = /^\s*-\s*`([^`]+)`\s+sha256:([0-9a-f]{64})(?:\s+\(([0-9-]+)\))?/i;

/** The pins a contract declares: `{ path, sha256, date }[]`. */
export function parsePins(text) {
  const body = getSection(text, "Pins");
  if (!body) return [];
  return String(body).split(/\r?\n/).map((l) => l.match(PIN_LINE)).filter(Boolean)
    .map((m) => ({ path: m[1], sha256: m[2].toLowerCase(), date: m[3] ?? null }));
}

/** The absolute path a pin names: a workspace reference, or project-relative. */
export function pinTarget(projectRoot, p) {
  return resolveAlias(projectRoot, p, loadOptions(projectRoot).workspaces) ?? path.resolve(projectRoot, p);
}

/** sha256 of a file's bytes, or null when it is not a file. */
export function hashFile(abs) {
  if (!isFile(abs)) return null;
  return createHash("sha256").update(readFileSync(abs)).digest("hex");
}

/**
 * Findings in the runtime module's shape: CT04 drift, CT05 missing.
 * @returns {Array<{ code: string, level: "error" | "warn", message: string, remedy: string }>}
 */
export function checkPins(projectRoot, text) {
  /** @type {Array<{ code: string, level: "error" | "warn", message: string, remedy: string }>} */
  const out = [];
  const { workspaces } = loadOptions(projectRoot);
  for (const pin of parsePins(text)) {
    // A pin into a workspace this machine does not have cannot be checked,
    // which is not the same as having drifted.
    const alias = pin.path.match(/^([a-z][a-z0-9-]*):\//i)?.[1];
    if (alias && alias in workspaces && !isDir(path.resolve(projectRoot, workspaces[alias]))) {
      out.push({ code: "CT05", level: "warn", message: `pinned file ${pin.path} is in workspace "${alias}", which is not on this machine — not checked`, remedy: `clone ${workspaces[alias]} beside the project to check it` });
      continue;
    }
    const now = hashFile(pinTarget(projectRoot, pin.path));
    if (now === null) {
      out.push({ code: "CT05", level: "error", message: `pinned file ${pin.path} does not exist`, remedy: `restore it, or remove its line from ## Pins` });
    } else if (now !== pin.sha256) {
      out.push({
        code: "CT04", level: "error",
        message: `pinned file ${pin.path} changed since it was pinned${pin.date ? ` on ${pin.date}` : ""} (${pin.sha256.slice(0, 12)} → ${now.slice(0, 12)})`,
        remedy: `review what changed, adapt the contract, then \`doctrina contract pin <name> ${pin.path}\``,
      });
    }
  }
  return out;
}

/** The contract text with one pin added or replaced; `## Pins` is created when absent. */
export function upsertPin(text, p, sha256, date) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const line = `- \`${p}\` sha256:${sha256} (${date})`;
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((l) => /^##\s+Pins\s*$/i.test(l));
  if (at < 0) {
    const body = text.replace(/\s*$/, "");
    return `${body}${eol}${eol}## Pins${eol}${eol}${line}${eol}`;
  }
  let end = lines.findIndex((l, i) => i > at && /^#{1,2}\s+/.test(l));
  if (end < 0) end = lines.length;
  const existing = lines.findIndex((l, i) => i > at && i < end && (l.match(PIN_LINE)?.[1] === p));
  if (existing >= 0) lines[existing] = line;
  else {
    let last = end - 1;
    while (last > at && lines[last].trim() === "") last--;
    lines.splice(last + 1, 0, ...(last === at ? ["", line] : [line]));
  }
  return lines.join(eol);
}
