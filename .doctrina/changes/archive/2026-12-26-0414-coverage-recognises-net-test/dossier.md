# Dossier — 0414-coverage-recognises-net-test

**coverage recognises .NET test files named *Tests.cs as tests** · lane product

**Why.** In a .NET project on 0.29.4, `coverage` answered "is not a test" for `dotnet/Core.Tests/BodyTests.cs` and its siblings: the name rule knew a `tests/` folder and a `.test.` marker, neither of which .NET uses. Each criterion had to cite a verify check as well.

## What changed

- gates: The system shall read a cited .NET file whose name ends in `Test` or `Tests` before `.cs`, `.fs` or `.vb` as a test, whatever folder it sits in, and shall not read one whose name only contains those letters otherwise as a test.

## How it is known to work

- gates: A [verified] criterion citing `BodyTests.cs` under a `Core.Tests` project is covered and is runnable evidence, and one citing Contest.cs, Latest.cs or TestData.cs is still verified by no test — `packages/doctrina-cli/test/coverage-reconhece-testes-dotnet.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Recognise .NET test file names | `node --test packages/doctrina-cli/test/coverage-reconhece-testes-dotnet.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/lib/coverage-model.js
- packages/doctrina-cli/test/coverage-reconhece-testes-dotnet.test.js
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
