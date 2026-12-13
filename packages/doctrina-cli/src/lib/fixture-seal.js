// @ts-check
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";

// WHAT MAKES A SYNTHETIC COPY TRUSTED (change 0393).
//
// A file named `<name>.fixture.<ext>` was exempt from guard.data by its NAME:
// a real dump saved under that name reached the model unasked. The copy is
// now known by its CONTENT — `guard fixture` records the hash of what it
// wrote in the git directory, and an edited or hand-written copy is a data
// file like any other.
//
// The fakes are derived with a seed of this checkout, kept beside the
// hashes. Derived from the value alone, a fake CPF could be turned back:
// there are only a billion of them to try. The same seed gives the same fake
// for the same value, so joins across files still hold here.
//
// Node's own modules only: the agent hook reads this.

const SEALS = "doctrina-fixtures.json";
const SEED = "doctrina-fixture-seed";

/** The git directory of a project, read from the filesystem (no git process: the hook must be fast). */
export function gitDirOf(/** @type {string} */ projectRoot) {
  const dotGit = path.join(projectRoot, ".git");
  try {
    if (statSync(dotGit).isDirectory()) return dotGit;
    const m = readFileSync(dotGit, "utf8").match(/^gitdir:\s*(.+)$/m);
    return m ? path.resolve(projectRoot, m[1].trim()) : null;
  } catch {
    return null;
  }
}

const hash = (/** @type {string} */ text) => createHash("sha256").update(text).digest("hex");

function readSeals(/** @type {string} */ dir) {
  try {
    const list = JSON.parse(readFileSync(path.join(dir, SEALS), "utf8"));
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

/** This checkout's fixture seed, created on first use; outside git, one of its own for the run. */
export function fixtureSeed(/** @type {string} */ projectRoot) {
  const dir = gitDirOf(projectRoot);
  const fresh = randomBytes(32).toString("hex");
  if (!dir) return { seed: fresh, kept: false };
  const file = path.join(dir, SEED);
  try {
    if (existsSync(file)) return { seed: readFileSync(file, "utf8").trim(), kept: true };
    writeFileSync(file, fresh + "\n", { mode: 0o600 });
    return { seed: fresh, kept: true };
  } catch {
    return { seed: fresh, kept: false };
  }
}

/** Record a copy's content as synthetic. False when there is no git directory to keep it in. */
export function sealFixture(/** @type {string} */ projectRoot, /** @type {string} */ text) {
  const dir = gitDirOf(projectRoot);
  if (!dir) return false;
  try {
    const seals = [...new Set([...readSeals(dir), hash(text.replace(/\r\n/g, "\n"))])].slice(-1000);
    writeFileSync(path.join(dir, SEALS), JSON.stringify(seals) + "\n");
    return true;
  } catch {
    return false;
  }
}

/** Whether a file holds exactly what `guard fixture` wrote in this checkout, or what a person trusted. */
export function isSealedFixture(/** @type {string} */ projectRoot, /** @type {string} */ relPath) {
  const dir = gitDirOf(projectRoot);
  if (!dir) return false;
  try {
    // Line endings aside: git may have rewritten them on checkout.
    const text = readFileSync(path.join(projectRoot, relPath), "utf8");
    return readSeals(dir).includes(hash(text.replace(/\r\n/g, "\n")));
  } catch {
    return false;
  }
}
