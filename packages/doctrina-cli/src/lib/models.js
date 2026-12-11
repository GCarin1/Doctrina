// @ts-check
// Model tiers (change 0204).
//
// A task in tasks.md may carry `tier: t1|t2|t3` — how much reasoning it
// needs. Which model serves a tier is the project's choice and changes more
// often than the plan does, so it lives in one optional file,
// `.doctrina/models.json`:
//
//   { "tiers": { "t1": "<model for hard design work>",
//                "t2": "<model for routine implementation>",
//                "t3": "<model for mechanical edits>" } }
//
// `change next` prints the model the next task's tier maps to. Doctrina
// names no model of its own and calls none: the file is advice for whoever
// runs the task.

import path from "node:path";
import { isFile, read } from "./fs-ops.js";

export const MODELS_REL = ".doctrina/models.json";

/** `{ tiers, error }` — tiers is `{}` when the file is absent. */
export function loadModels(projectRoot) {
  const file = path.join(projectRoot, MODELS_REL);
  if (!isFile(file)) return { tiers: {}, error: null };
  let raw;
  try {
    raw = JSON.parse(read(file).replace(/^﻿/, ""));
  } catch (e) {
    return { tiers: {}, error: `${MODELS_REL} is not valid JSON: ${/** @type {Error} */ (e).message}` };
  }
  const tiers = raw?.tiers;
  if (!tiers || typeof tiers !== "object" || Array.isArray(tiers) || !Object.values(tiers).every((v) => typeof v === "string" && v.trim())) {
    return { tiers: {}, error: `${MODELS_REL} needs "tiers": { "<tier>": "<model>" } with non-empty strings` };
  }
  return { tiers, error: null };
}

/** `validate`'s errors for the file: empty when absent or well-formed. */
export function modelFindings(projectRoot) {
  const { error } = loadModels(projectRoot);
  return error ? [error] : [];
}
