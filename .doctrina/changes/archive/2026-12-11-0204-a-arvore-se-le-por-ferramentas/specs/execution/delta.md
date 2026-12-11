# Spec Delta — capability: execution

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/execution/spec.md`

---

```ops
append-requirement optional: Where `.doctrina/models.json` maps a task's tier to a model, the system may print that model in `doctrina change next`.
append-criterion [verified] `change next` prints the model the task's tier maps to — verified by `packages/doctrina-cli/test/a-arvore-se-le-por-ferramentas.test.js`.
bump-version minor
```
