# Tasks — Change 0400-o-playbook-do-work-diz-o-que-o-agente-errou

<!--
Each task is a single checkable item. Keep tasks small (under a few hours
of work). The change is done when every box is checked and
`doctrina close 0400-o-playbook-do-work-diz-o-que-o-agente-errou` succeeds — the close applies the deltas,
archives the change and updates the index, so those are not boxes here.
-->

- [x] Hint and step 1 for a new capability
  Files: packages/doctrina-cli/src/commands/work.js, .doctrina/templates/playbooks/work.md.template, packages/doctrina-cli/templates/playbooks/work.md.template, .doctrina/templates/README.md, packages/doctrina-cli/templates/README.md, packages/doctrina-cli/test/o-palpite-precisa-do-nome.test.js, packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js
  Verify: node --test packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js packages/doctrina-cli/test/o-palpite-precisa-do-nome.test.js packages/doctrina-cli/test/templates.test.js
- [x] Approval before the steps and the card in step 4
  Files: packages/doctrina-cli/src/commands/work.js, packages/doctrina-cli/test/a-aprovacao-e-dita-cedo.test.js, packages/doctrina-cli/test/fixtures/playbooks, docs/en/cli-reference.md, docs/pt/cli-reference.md, CHANGELOG.md
  After: 1
  Verify: node --test packages/doctrina-cli/test/a-aprovacao-e-dita-cedo.test.js packages/doctrina-cli/test/playbooks.test.js
- [x] Id without repeated words
  Files: packages/doctrina-cli/src/lib/lexicon.js, packages/doctrina-cli/test/o-id-ignora-o-caminho.test.js
  Verify: node --test packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js packages/doctrina-cli/test/o-id-ignora-o-caminho.test.js
