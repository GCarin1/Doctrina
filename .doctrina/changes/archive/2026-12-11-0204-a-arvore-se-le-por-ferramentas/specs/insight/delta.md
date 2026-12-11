# Spec Delta — capability: insight

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/insight/spec.md`

---

```ops
append-requirement event: When `doctrina mcp` runs in a project, the system shall answer Model Context Protocol requests on stdio, list read-only tools for the primer, context, show, search, status, next, why, validate, change check, change next, guard check and text scan, and run each call as the matching CLI command in the project.
append-requirement unwanted: The system shall not expose through `doctrina mcp` a tool that writes to the tree or runs a human act, and shall not pass a tool argument that starts with "-".
append-requirement event: When `doctrina prime --tour` runs, the system shall print where the artifacts live, every live command grouped by moment with when to reach for it, and the one next step the tree needs.
append-requirement state: While config `voice` is `brief`, the system shall print the primer without the ADR list and the deeper-read pointer and with three next actions.
append-criterion [verified] the MCP server initializes, lists read-only tools, runs a call, answers an unknown method with an error, and refuses an argument that starts with "-" — verified by `packages/doctrina-cli/test/a-arvore-se-le-por-ferramentas.test.js`.
append-criterion [verified] `voice: brief` trims the primer and `prime --tour` lists every moment and no deprecated name — verified by `packages/doctrina-cli/test/a-arvore-se-le-por-ferramentas.test.js`.
bump-version minor
```
