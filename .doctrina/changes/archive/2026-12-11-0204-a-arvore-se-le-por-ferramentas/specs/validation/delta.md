# Spec Delta — capability: validation

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/validation/spec.md`

---

```ops
append-requirement event: When `doctrina validate` runs and config `workspaces` declares aliases, the system shall report as an error each `alias:/path` reference in a living document whose file does not exist in that workspace, and as a warning each workspace whose folder is not on this machine.
append-requirement event: When `doctrina validate` runs and `.doctrina/models.json` exists, the system shall report as an error a file that is not JSON or whose `tiers` is not a map of non-empty strings.
append-criterion [verified] an unresolved workspace reference fails validate, an absent workspace warns, and only declared aliases are read — verified by `packages/doctrina-cli/test/a-arvore-se-le-por-ferramentas.test.js`.
append-criterion [verified] a malformed `models.json` fails validate — verified by `packages/doctrina-cli/test/a-arvore-se-le-por-ferramentas.test.js`.
bump-version minor
```
