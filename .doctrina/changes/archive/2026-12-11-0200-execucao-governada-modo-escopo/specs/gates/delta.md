# Spec Delta — capability: gates

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/gates/spec.md`

---

```ops
append-requirement ubiquitous: The system shall guard the archive transition with the integrity, verification and governance gates, the last reporting every blocker the change's mode, scope, state and task graph raise.
append-criterion [verified] The archive transition names the integrity, verification and governance gates, each present in the gate map — verified by `packages/doctrina-cli/test/gate-parity.test.js`.
append-requirement event: When `doctrina close` is run again on a change its earlier run already applied, the system shall ask the integrity questions instead of the pre-apply structure questions, and shall skip the apply, so the resumed close continues from the step that stopped it.
append-criterion [verified] A close resumed on an applied change with an ADDED delta passes the structure step and does not report the delta's target as real content — verified by `packages/doctrina-cli/test/um-delta-crlf-aplica-so-o-corpo.test.js`.
bump-version minor
```
