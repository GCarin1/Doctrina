# Tasks — Change 0199-medicao-eval-orcamento-e-sessao

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0199-medicao-eval-orcamento-e-sessao` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Eval model and `doctrina eval` command (triage and agent suites, floor, breakdown by type)
- [x] Context meter over `.doctrina/budgets.json` behind `context --meter`
- [x] Session audit behind `metrics --session`
- [x] Tests in `test/o-comportamento-e-medido.test.js`
- [x] Triage suite and budgets for this repository, wired into `verify.json` and CI
- [x] CLI reference (EN and PT), READMEs, CHANGELOG and the AGENTS.md surface block
- [x] `change apply` writes only the body of a CRLF ADDED delta, covered by `test/um-delta-crlf-aplica-so-o-corpo.test.js`
