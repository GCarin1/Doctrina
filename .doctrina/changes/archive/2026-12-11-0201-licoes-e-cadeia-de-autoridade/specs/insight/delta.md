# Spec Delta — capability: insight

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/insight/spec.md`

---

```ops
append-requirement event: When `doctrina prime --rules` runs, the system shall print the authority chain, highest first — accepted ADRs, capability specs, contracts, product intent, AGENTS.md and config rules, skills and lessons, the session — so a reader knows which source to fix when two disagree.
append-criterion [verified] `prime --rules` prints the authority chain with accepted ADRs first, specs above skills and lessons, and the session last — verified by `packages/doctrina-cli/test/a-licao-fica-abaixo-da-decisao.test.js`.
bump-version minor
```
