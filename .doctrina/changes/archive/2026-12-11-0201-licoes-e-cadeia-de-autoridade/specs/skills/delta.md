# Spec Delta — capability: skills

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/skills/spec.md`

---

```ops
append-requirement ubiquitous: The system shall treat a skill whose frontmatter declares `kind: lesson` as a lesson attached to the capability its `domain:` names, counting its reinforcements in `reinforced:` and `last_reinforced:`.
append-requirement event: When `doctrina skill new <name> --lesson --domain <capability>` runs, the system shall scaffold a lesson with `kind: lesson`, the domain, and a reinforcement count of zero, and shall refuse `--lesson` without `--domain` and `--domain` without `--lesson` with the usage class.
append-requirement event: When `doctrina skill reinforce <name>` runs on a lesson, the system shall add one to `reinforced:` and set `last_reinforced:` to today, and shall refuse a name that is not a lesson with the usage class.
append-requirement event: When `doctrina skill audit` runs, the system shall list the lessons reinforced three or more times as promotion candidates, pairs in one domain whose rules share at least half their terms as merge candidates, and lessons not reinforced in ninety days as stale, and write nothing.
append-requirement unwanted: If a lesson declares `overrides:`, the system shall not accept it, and `validate` shall report an error naming the authority chain.
append-requirement state: While `lessons` is true in `.doctrina/config.json`, the system shall add the lessons of a task's capabilities to its pack as anti-pattern capsules, and while it is false or absent it shall add none.
append-criterion [verified] A lesson needs both `--lesson` and `--domain`, and is scaffolded with its kind, domain and a zero count — verified by `packages/doctrina-cli/test/a-licao-fica-abaixo-da-decisao.test.js`.
append-criterion [verified] Reinforcing a lesson three times makes it a promotion candidate, two lessons saying the same thing in one domain are a merge candidate, a lesson last reinforced long ago is stale, and reinforcing a plain skill or an unknown name exits 2 — verified by `packages/doctrina-cli/test/a-licao-fica-abaixo-da-decisao.test.js`.
append-criterion [verified] A lesson with `overrides:` fails `validate`, a domain past `lesson_cap` warns, and a non-boolean `lessons` option is reported — verified by `packages/doctrina-cli/test/a-licao-fica-abaixo-da-decisao.test.js`.
append-criterion [verified] A task pack carries a lesson of its capability only once `lessons` is true — verified by `packages/doctrina-cli/test/a-licao-fica-abaixo-da-decisao.test.js`.
bump-version minor
```
