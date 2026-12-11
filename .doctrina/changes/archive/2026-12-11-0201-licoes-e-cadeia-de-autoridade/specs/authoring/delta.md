# Spec Delta — capability: authoring

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/authoring/spec.md`

---

```ops
append-requirement event: When `doctrina decision new "<title>" --light` runs, the system shall create the next numbered ADR with only Context, Decision and Consequences sections, registered in the index like any other ADR.
append-criterion [verified] A light decision is a numbered ADR with Context, Decision and Consequences and no alternatives section, and the tree still validates — verified by `packages/doctrina-cli/test/a-licao-fica-abaixo-da-decisao.test.js`.
bump-version minor
```
