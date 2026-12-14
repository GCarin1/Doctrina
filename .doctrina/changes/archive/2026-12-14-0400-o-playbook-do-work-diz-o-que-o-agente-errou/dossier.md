# Dossier — 0400-o-playbook-do-work-diz-o-que-o-agente-errou

**The work playbook says what the agents got wrong** · lane product

**Why.** The 0.28 x 0.29 comparison (Haiku agents) found the work playbook contradicting itself on a new capability (the hint said `spec new`, step 2 says not to), step 1 sending agents to read a ranked spec the request never named, the Risk: high approval said after step 5's "implement", the card format only in `change fill --help`, and ids that spell one word three times.

## What changed

- authoring: When `doctrina work` ranks capabilities and the request names none of them, the system shall name `doctrina change delta <id> <new-name>` as the way to write a new capability inside the change, and step 1 of the playbook shall read the context cut by the task alone, naming only a capability that was pinned, scaffolded or named in the request.
- authoring: When `doctrina work` opens a change that touches a `Risk: high` capability, the system shall say the approval it waits for before the playbook's steps, once, naming the steps that make the plan and the step it stops before.
- authoring: The system shall show, in the work playbook's tasks step, the `change fill` card a tick runs — `--task "<task> | Files: <paths> | Verify: <command>"` — and say that a task with no `Verify:` is ticked on the agent's word.
- authoring: The system shall leave out of a change id derived from the prompt a word whose every part another word already taken spells.

## How it is known to work

- authoring: for a new capability the work hint names change delta, not spec new, and step 1 reads no ranked spec the request does not name — `packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js`
- authoring: a Risk: high change's playbook says the approval once, before In short, and step 4 shows the card with Files: and Verify: — `packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js`
- authoring: an id leaves out a word another one already spells (precodetexto-texto-preco-texto becomes funcao-precodetexto-converte-escrito) — `packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js`

| Task | Proven by | Runs |
|---|---|---|
| 1. Hint and step 1 for a new capability | `node --test packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js packages/doctrina-cli/test/o-palpite-precisa-do-nome.test.js packages/doctrina-cli/test/templates.test.js` | 1 |
| 2. Approval before the steps and the card in step 4 | `node --test packages/doctrina-cli/test/a-aprovacao-e-dita-cedo.test.js packages/doctrina-cli/test/playbooks.test.js` | 1 |
| 3. Id without repeated words | `node --test packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js packages/doctrina-cli/test/o-id-ignora-o-caminho.test.js` | 1 |

## Scope

- packages/doctrina-cli/src/commands/work.js
- .doctrina/templates/playbooks/work.md.template
- packages/doctrina-cli/templates/playbooks/work.md.template
- .doctrina/templates/README.md
- packages/doctrina-cli/templates/README.md
- packages/doctrina-cli/test/o-palpite-precisa-do-nome.test.js
- packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js
- packages/doctrina-cli/test/a-aprovacao-e-dita-cedo.test.js
- packages/doctrina-cli/test/fixtures/playbooks
- docs/en/cli-reference.md
- docs/pt/cli-reference.md
- CHANGELOG.md
- packages/doctrina-cli/src/lib/lexicon.js
- packages/doctrina-cli/test/o-id-ignora-o-caminho.test.js

## Who authorised it

- no approval was required (no Risk: high capability)

## Cost

- not measured
