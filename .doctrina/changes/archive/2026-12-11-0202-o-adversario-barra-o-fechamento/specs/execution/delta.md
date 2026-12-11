# Spec Delta — capability: execution

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/execution/spec.md`

---

```ops
append-requirement event: When `doctrina review --adversary <id>` runs, the system shall check the change's proposal, deltas and tasks for a criterion with no evidence or a cited path that does not exist, a requirement the EARS checker rejects, an `Affects specs:` line that disagrees with the deltas, an open question, and a Verification section with no box as material findings, and for a requirement with a vague word, a code or tests task that covers no criterion, and a bounded scope that writes everything as minor findings, record them in the change's `findings.json` keyed by fingerprint, and exit with the gate class while a material finding is open.
append-requirement unwanted: The system shall not archive or close a change whose recorded adversary findings include a material finding that is neither fixed nor waived.
append-requirement event: When `doctrina change waive <id> <finding> --reason "<why>"` runs, the system shall ask for the change id at a terminal or take it from `--confirm <id>`, record the waiver with its reason and date, keep it across later runs of the review while the same finding returns, and refuse a call without `--reason` or with an unknown finding with the usage class.
append-criterion [verified] the adversary reports unproven criteria, EARS breaks, vague words, an Affects mismatch, open questions and an empty Verification section, with stable fingerprints — verified by `packages/doctrina-cli/test/o-adversario-barra-o-fechamento.test.js`.
append-criterion [verified] `review --adversary` records findings, exits 1 on a material one, and `change check` reports it under the governance gate — verified by `packages/doctrina-cli/test/o-adversario-barra-o-fechamento.test.js`.
append-criterion [verified] a waiver needs a reason and the id typed back, survives a re-run, and is dropped once its finding is gone — verified by `packages/doctrina-cli/test/o-adversario-barra-o-fechamento.test.js`.
bump-version minor
```
