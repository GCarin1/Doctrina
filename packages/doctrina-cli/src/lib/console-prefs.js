// @ts-check
import path from "node:path";
import { isFile, mkdirp, read, write } from "./fs-ops.js";
import { doctrinaHome } from "./workspace-locate.js";

// WHAT A PERSON CHOSE IN THE CONSOLE (change 0258).
//
// Which agent answers and which model it runs are the person's choices, not
// the project's: two people on one repository use different agents. So they
// are kept beside the person's other Doctrina state, in
// `$DOCTRINA_HOME/console.json`, per directory the console was opened in —
// never in the repository, and never read by any command but the console.

export const PREFS_FILE = "console.json";

/** @typedef {{ agent: string | null, models: Record<string, string>, allowed?: Record<string, string[]> }} ConsolePrefs */

const prefsPath = (/** @type {NodeJS.ProcessEnv} */ env) => path.join(doctrinaHome(env), PREFS_FILE);

function readAll(env) {
  const file = prefsPath(env);
  if (!isFile(file)) return {};
  try {
    const data = JSON.parse(read(file));
    return data && typeof data.projects === "object" && data.projects !== null ? data.projects : {};
  } catch {
    // A file a person broke by hand is their choices lost, not a console that will not open.
    return {};
  }
}

/**
 * The choices kept for a directory; the defaults when there are none.
 * @param {string} cwd
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {ConsolePrefs}
 */
export function consolePrefs(cwd, env = process.env) {
  const entry = readAll(env)[path.resolve(cwd)];
  /** @type {Record<string, string>} */
  const models = {};
  if (entry && typeof entry.models === "object" && entry.models !== null) {
    for (const [id, name] of Object.entries(entry.models)) {
      if (typeof name === "string" && name.trim() !== "") models[id] = name;
    }
  }
  // The calls a person approved from the console, per agent (change 0265).
  /** @type {Record<string, string[]>} */
  const allowed = {};
  if (entry && typeof entry.allowed === "object" && entry.allowed !== null) {
    for (const [id, rules] of Object.entries(entry.allowed)) {
      if (Array.isArray(rules)) allowed[id] = rules.filter((r) => typeof r === "string" && r.trim() !== "");
    }
  }
  return { agent: typeof entry?.agent === "string" ? entry.agent : null, models, allowed };
}

/**
 * Keep a directory's choices. Returns false when the file cannot be written:
 * the choice then lasts for the session, which is what it did before.
 * @param {string} cwd
 * @param {ConsolePrefs} prefs
 * @param {NodeJS.ProcessEnv} [env]
 * @param {ConsolePrefs | null} [base] what this console read or last saved
 * @returns {ConsolePrefs | false}
 */
export function saveConsolePrefs(cwd, prefs, env = process.env, base = null) {
  try {
    const projects = readAll(env);
    const key = path.resolve(cwd);
    // Two consoles open in one directory each save from their own copy:
    // the second wiped what the first had just approved (change 0267). With
    // `base` — what this console read or last saved — only what it changed
    // since is written, field by field and agent by agent.
    const merged = base ? mergePrefs(consolePrefs(cwd, env), base, prefs) : { agent: prefs.agent, models: prefs.models, allowed: prefs.allowed ?? {} };
    projects[key] = merged;
    mkdirp(doctrinaHome(env));
    write(prefsPath(env), JSON.stringify({ version: 1, projects }, null, 2) + "\n", { force: true, atomic: true });
    return merged;
  } catch {
    return false;
  }
}

/**
 * What is on disk, with what this console changed since `base` laid over it.
 * @param {ConsolePrefs} disk
 * @param {ConsolePrefs} base
 * @param {ConsolePrefs} mine
 * @returns {ConsolePrefs}
 */
export function mergePrefs(disk, base, mine) {
  const per = (/** @type {Record<string, any>} */ d, /** @type {Record<string, any>} */ b, /** @type {Record<string, any>} */ m) => {
    /** @type {Record<string, any>} */
    const out = { ...d };
    for (const id of new Set([...Object.keys(b), ...Object.keys(m)])) {
      if (JSON.stringify(m[id]) === JSON.stringify(b[id])) continue;
      if (m[id] === undefined) delete out[id];
      else out[id] = m[id];
    }
    return out;
  };
  return {
    agent: mine.agent !== base.agent ? mine.agent : disk.agent,
    models: per(disk.models, base.models, mine.models),
    allowed: per(disk.allowed ?? {}, base.allowed ?? {}, mine.allowed ?? {}),
  };
}
