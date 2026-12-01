// @ts-check
// Change 0283: the Release workflow published to npm and tagged, and the
// GitHub Releases page stayed at v0.22.0 — every Release was made by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notesFor, plan } from "../../../scripts/github-releases.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const CHANGELOG = `# Changelog

## [Unreleased]

## [0.22.3] — 2026-11-30

### Fixed

- Cursor trusts a folder.

## [0.22.2] — 2026-11-30

- Hooks find doctrina.

## [0.22.1] — 2026-11-13

- Release workflow.

## [0.22.0] — 2026-11-13

- Console.
`;

test("a version's notes are its CHANGELOG section", () => {
  assert.equal(notesFor(CHANGELOG, "0.22.3"), "### Fixed\n\n- Cursor trusts a folder.");
  assert.equal(notesFor(CHANGELOG, "0.22.0"), "- Console.");
  assert.equal(notesFor(CHANGELOG, "9.9.9"), null);
});

test("every tag newer than the newest Release gets one, oldest first, the highest latest; older history is left alone", () => {
  const tags = ["v0.8.1", "v0.21.0", "v0.22.0", "v0.22.1", "v0.22.2", "v0.22.3", "not-a-version"];
  const todo = plan(tags, ["v0.21.0", "v0.22.0"], CHANGELOG, "GCarin1/Doctrina");
  assert.deepEqual(todo.map((r) => [r.tag, r.latest]), [["v0.22.1", false], ["v0.22.2", false], ["v0.22.3", true]]);
  assert.match(todo[2].body, /^### Fixed\n\n- Cursor trusts a folder\./);
  assert.match(todo[2].body, /https:\/\/www\.npmjs\.com\/package\/doctrina-cli\/v\/0\.22\.3/);
  assert.match(todo[2].body, /compare\/v0\.22\.2\.\.\.v0\.22\.3/);
  assert.ok(!todo.some((r) => r.tag === "v0.8.1"), "a tag before the newest Release is not this job's");
  assert.deepEqual(plan(tags, ["v0.22.3"], CHANGELOG, "o/r"), [], "nothing after the newest");
  assert.match(String(plan(["v0.22.0", "v0.23.0"], ["v0.22.0"], CHANGELOG, "o/r")[0].skip), /no \[0\.23\.0\] section/);
});

test("the Release job runs the script after it tags, with the token, on a push that published nothing too", () => {
  const wf = readFileSync(path.join(root, ".github", "workflows", "release.yml"), "utf8");
  const tagAt = wf.indexOf("- name: Tag the published commit");
  const relAt = wf.indexOf("- name: Publish the GitHub Release");
  assert.ok(tagAt > 0 && relAt > tagAt, "after the tag");
  const step = wf.slice(relAt, relAt + 600);
  assert.match(step, /steps\.plan\.outputs\.publish == 'true' \|\| steps\.plan\.outputs\.publish == 'false'/);
  assert.match(step, /GITHUB_TOKEN: \$\{\{ github\.token \}\}/);
  assert.match(step, /node scripts\/github-releases\.mjs/);
  assert.match(wf, /contents: write/);
});
