# Spec Delta — capability: gates

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/gates/spec.md`

---

```ops
append-requirement event: When a `verify` check declares `"timeout": <seconds>` and is still running at that time, the system shall kill the check's process tree, report the check as HANG, and fail the gate, and shall refuse a timeout that is not a number above zero with the usage class.
append-requirement optional: Where `doctrina verify --line` is given, the system may withhold the checks' own output and print one line per check and one verdict line, each starting with PASS, FAIL, HANG, NOT_VERIFIED or ERROR.
append-criterion [verified] a check past its timeout is killed and reported HANG within the run, `--line` prints one classed line per check and withholds their output, and a malformed timeout exits 2 — verified by `packages/doctrina-cli/test/o-adversario-barra-o-fechamento.test.js`.
bump-version minor
```
