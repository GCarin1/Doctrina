# Spec Delta — capability: authoring

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/authoring/spec.md`

---

```ops
append-requirement event: When `doctrina contract pin <name> <file>...` runs, the system shall write each file's sha256 and today's date into the contract's `## Pins` section, replacing an earlier pin of the same file, and shall refuse an unknown contract or a path that is not a file with the usage class.
append-requirement unwanted: The system shall not pass a contract's structural check while a pinned file's sha256 differs from its pin or the file is gone, unless the file sits in a workspace that is not on this machine, which is reported as a warning.
append-criterion [verified] `contract pin` records and replaces a pin, and `contract check` fails once the pinned file changes and passes after a re-pin — verified by `packages/doctrina-cli/test/a-arvore-se-le-por-ferramentas.test.js`.
bump-version minor
```
