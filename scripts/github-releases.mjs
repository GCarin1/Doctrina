#!/usr/bin/env node
// The GitHub Release of every published version (change 0283).
//
// The Release workflow published to npm and pushed the tag `vX.Y.Z`, and
// stopped there: the GitHub Releases page was made by hand, so it stayed at
// v0.22.0 while npm and the tags were at 0.22.3. This creates the Release of
// each `vX.Y.Z` tag that has none, with that version's CHANGELOG section as
// its notes, and marks the highest version latest. Run by the Release job
// after it tags; safe to run again — a tag that has a Release is left alone.
//
//   node scripts/github-releases.mjs            # needs GITHUB_TOKEN, GITHUB_REPOSITORY
//   node scripts/github-releases.mjs --dry-run  # prints what it would create
//
// Zero dependencies: `fetch` and `git`.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** "0.22.3" → [0, 22, 3]; anything else → null. */
export function parseVersion(tag) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(tag).trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

const compare = (a, b) => {
  const x = parseVersion(a) ?? [0, 0, 0];
  const y = parseVersion(b) ?? [0, 0, 0];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

/**
 * The CHANGELOG section of one version, without its heading, or null.
 * @param {string} changelog
 * @param {string} version "0.22.3"
 */
export function notesFor(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const head = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (head < 0) return null;
  let end = lines.findIndex((l, i) => i > head && /^## \[/.test(l));
  if (end < 0) end = lines.length;
  const body = lines.slice(head + 1, end).join("\n").trim();
  return body === "" ? null : body;
}

/**
 * The Releases to create: every version tag with no Release, oldest first,
 * each with its notes; the highest version of all tags is the latest.
 * @param {string[]} tags
 * @param {string[]} released tag names that already have a Release
 * @param {string} changelog
 * @param {string} repo "owner/name"
 */
export function plan(tags, released, changelog, repo) {
  const versions = tags.filter((t) => parseVersion(t)).sort(compare);
  const highest = versions.at(-1) ?? null;
  const have = new Set(released);
  // Only what came after the newest Release: the history before it was
  // curated by hand, and a tag left without a Release back then (v0.8.1)
  // is not this job's to rewrite.
  const newest = released.filter((t) => parseVersion(t)).sort(compare).at(-1) ?? null;
  const out = [];
  for (const [i, tag] of versions.entries()) {
    if (have.has(tag)) continue;
    if (newest && compare(tag, newest) < 0) continue;
    const version = tag.replace(/^v/, "");
    const notes = notesFor(changelog, version);
    if (notes === null) {
      out.push({ tag, skip: `CHANGELOG.md has no [${version}] section` });
      continue;
    }
    const previous = i > 0 ? versions[i - 1] : null;
    const footer = [
      `**npm:** https://www.npmjs.com/package/doctrina-cli/v/${version}`,
      previous ? `**Full changelog:** https://github.com/${repo}/compare/${previous}...${tag}` : "",
    ].filter(Boolean).join("\n");
    out.push({ tag, name: tag, body: `${notes}\n\n---\n${footer}\n`, latest: tag === highest });
  }
  return out;
}

async function api(method, url, token, body) {
  const res = await fetch(`https://api.github.com${url}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

async function main(argv) {
  const dry = argv.includes("--dry-run");
  const repo = process.env.GITHUB_REPOSITORY ?? "GCarin1/Doctrina";
  const token = process.env.GITHUB_TOKEN ?? "";
  const tags = execFileSync("git", ["tag", "-l", "v*"], { cwd: root, encoding: "utf8" }).split("\n").map((t) => t.trim()).filter(Boolean);
  const changelog = readFileSync(path.join(root, "CHANGELOG.md"), "utf8");
  let released = [];
  if (dry && !token) {
    console.error("note: no GITHUB_TOKEN — the existing Releases cannot be read, so every version tag is listed");
  } else {
    if (!token) {
      console.error("error: GITHUB_TOKEN is not set — the Release job passes it; --dry-run prints the plan without it");
      return 2;
    }
    for (let page = 1; page < 20; page++) {
      const batch = await api("GET", `/repos/${repo}/releases?per_page=100&page=${page}`, token);
      released.push(...batch.map((r) => r.tag_name));
      if (batch.length < 100) break;
    }
  }
  const todo = plan(tags, released, changelog, repo);
  if (todo.length === 0) {
    console.log("every version tag has its GitHub Release");
    return 0;
  }
  let failed = 0;
  for (const r of todo) {
    if (r.skip) {
      console.log(`::warning::${r.tag} has no GitHub Release and ${r.skip} — write it there and run this again`);
      continue;
    }
    if (dry) {
      console.log(`would create the GitHub Release ${r.tag}${r.latest ? " (latest)" : ""}`);
      continue;
    }
    try {
      await api("POST", `/repos/${repo}/releases`, token, { tag_name: r.tag, name: r.name, body: r.body, make_latest: r.latest ? "true" : "false" });
      console.log(`::notice::created the GitHub Release ${r.tag}${r.latest ? " (latest)" : ""}`);
    } catch (err) {
      failed += 1;
      console.log(`::error::could not create the GitHub Release ${r.tag}: ${err.message}`);
    }
  }
  return failed > 0 ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
