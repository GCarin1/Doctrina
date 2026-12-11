// @ts-check
// The agent guard hook, written into each agent's own settings (change 0203).
//
// The file is MERGED: a project's other hooks and settings stay as they are,
// and an entry already running `doctrina guard hook` is left alone, so the
// install is idempotent. A settings file that is not JSON is refused rather
// than overwritten.

import path from "node:path";
import { isFile, mkdirp, read, write } from "./fs-ops.js";

const MARK = "doctrina guard hook";
const CLAUDE_MATCHER = "Read|Grep|Glob|Write|Edit|MultiEdit|NotebookEdit|Bash";

/**
 * Install the guard hook for one agent.
 * @returns {{ file?: string, command?: string, changed?: boolean, error?: string }}
 */
export function installAgentHook(projectRoot, agent) {
  if (agent !== "claude" && agent !== "cursor") return { error: `--agent must be claude or cursor (got "${agent}")` };
  const command = `doctrina guard hook --agent ${agent}`;
  const rel = agent === "claude" ? ".claude/settings.json" : ".cursor/hooks.json";
  const file = path.join(projectRoot, rel);
  let doc = {};
  if (isFile(file)) {
    try {
      doc = JSON.parse(read(file).replace(/^﻿/, "") || "{}");
    } catch (e) {
      return { error: `${rel} is not valid JSON (${/** @type {Error} */ (e).message}) — fix it, then re-run` };
    }
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) return { error: `${rel} is not a JSON object` };
  }
  const has = (list) => Array.isArray(list) && JSON.stringify(list).includes(MARK);
  let changed = false;
  if (agent === "claude") {
    doc.hooks = doc.hooks && typeof doc.hooks === "object" ? doc.hooks : {};
    if (!has(doc.hooks.PreToolUse)) {
      doc.hooks.PreToolUse = [...(Array.isArray(doc.hooks.PreToolUse) ? doc.hooks.PreToolUse : []),
        { matcher: CLAUDE_MATCHER, hooks: [{ type: "command", command }] }];
      changed = true;
    }
  } else {
    doc.version = doc.version ?? 1;
    doc.hooks = doc.hooks && typeof doc.hooks === "object" ? doc.hooks : {};
    for (const event of ["beforeShellExecution", "beforeReadFile"]) {
      if (!has(doc.hooks[event])) {
        doc.hooks[event] = [...(Array.isArray(doc.hooks[event]) ? doc.hooks[event] : []), { command }];
        changed = true;
      }
    }
  }
  if (changed) {
    mkdirp(path.dirname(file));
    write(file, JSON.stringify(doc, null, 2) + "\n", { force: true });
  }
  return { file: rel, command, changed };
}
