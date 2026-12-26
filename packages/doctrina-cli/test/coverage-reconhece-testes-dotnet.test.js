// @ts-check
// Change 0414: a .NET project names its tests `BodyTests.cs` under
// `Core.Tests/` — no `tests/` folder and no `.test.` marker — and coverage
// answered "is not a test" for every one of them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { collect } from "../src/lib/coverage-model.js";

/** The coverage row of a [verified] criterion that cites only `file`. */
function rowCiting(/** @type {string} */ file) {
  const root = mkdtempSync(path.join(os.tmpdir(), "doctrina-0414-"));
  try {
    const specDir = path.join(root, ".doctrina", "specs", "combat");
    mkdirSync(specDir, { recursive: true });
    writeFileSync(path.join(specDir, "spec.md"), `# Spec — combat\n\n**Implementation:** implemented\n\n## Acceptance criteria\n\n1. [verified] a hit lowers health — verified by \`${file}\`.\n`);
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), "// content is not read for the name\n");
    return collect(root)[0].rows[0];
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("a .NET file named for its tests proves a [verified] criterion, and is runnable evidence", () => {
  for (const file of ["dotnet/Core.Tests/BodyTests.cs", "Core.Tests/BodyTest.cs", "Core.Tests/BodyTests.fs", "Core.Tests/BodyTests.vb", "BodyTests.cs"]) {
    const row = rowCiting(file);
    assert.equal(row.kind, "covered", `${file}: ${row.reason ?? ""}`);
    assert.deepEqual(row.evidence, [file], "coverage --run executes it");
  }
});

test("a .NET file that is not named for tests still proves nothing", () => {
  for (const file of ["Core/Body.cs", "Core/Contest.cs", "Core/Latest.cs", "dotnet/Core.Tests/TestData.cs", "Core/TestsRunner.cs"]) {
    const row = rowCiting(file);
    assert.equal(row.kind, "unguarded", file);
    assert.match(row.reason, /is not a test/);
  }
});
