# Spec Delta — capability: authoring

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/authoring/spec.md`

<!--
For ADDED: include the full new spec body below. On apply, the body is
written verbatim to the target path.

For MODIFIED: prefer a fenced `ops` block — on apply the CLI executes it
against the target spec, all ops or none (ADR 0007). The verbs cover
headers, acceptance criteria, AND the EARS requirement bullets, so a
typical delta applies mechanically end to end, and the prose sections
(Purpose, Out of scope, Maturity) take append-section / replace-section.
A MODIFIED delta with no `ops` block prints a manual-merge pointer.

  ```ops
  set-header Implementation: verified — durable adapter (`src/db.ts`)
  bump-version minor
  set-criterion 1: verified
  append-criterion [verified] new signal — verified by `test/x.test.ts`
  append-criterion [unverified] a signal no test proves yet
  append-requirement event: When <trigger>, the system shall <action>.
  replace-requirement ubiquitous 2: The system shall <action>.
  extend-requirement ubiquitous 3: `/v1/export`
  replace-criterion 3: [unverified] the signal, reworded in place
  append-section Out of scope: - refunds to a card
  replace-section Purpose: Takes payments and refunds them.
  ```

Requirement sections: ubiquitous | event | state | unwanted | optional.
To take one out: `remove-requirement <section> <n>` / `remove-criterion <n>`
(the criteria after it renumber; write removals highest number first).
append-* ops resolve numbering/position at APPLY time, so several open
changes appending to the same spec never collide on numbers — order of
application decides.

For REMOVED: the body may be empty; on apply, the target spec file is
deleted and the capability is recorded in the change archive only.
-->

---

<!-- delta body below -->

```ops
append-requirement event: When `doctrina work` ranks capabilities and the request names none of them, the system shall name `doctrina change delta <id> <new-name>` as the way to write a new capability inside the change, and step 1 of the playbook shall read the context cut by the task alone, naming only a capability that was pinned, scaffolded or named in the request.
append-requirement event: When `doctrina work` opens a change that touches a `Risk: high` capability, the system shall say the approval it waits for before the playbook's steps, once, naming the steps that make the plan and the step it stops before.
append-requirement ubiquitous: The system shall show, in the work playbook's tasks step, the `change fill` card a tick runs — `--task "<task> | Files: <paths> | Verify: <command>"` — and say that a task with no `Verify:` is ticked on the agent's word.
append-requirement ubiquitous: The system shall leave out of a change id derived from the prompt a word whose every part another word already taken spells.
append-criterion [verified] for a new capability the work hint names change delta, not spec new, and step 1 reads no ranked spec the request does not name — verified by `packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js`
append-criterion [verified] a Risk: high change's playbook says the approval once, before In short, and step 4 shows the card with Files: and Verify: — verified by `packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js`
append-criterion [verified] an id leaves out a word another one already spells (precodetexto-texto-preco-texto becomes funcao-precodetexto-converte-escrito) — verified by `packages/doctrina-cli/test/o-playbook-diz-o-que-o-agente-errou.test.js`
bump-version minor
```
