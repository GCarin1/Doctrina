# Spec Delta — capability: skills

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/skills/spec.md`

---

```ops
append-requirement event: When `doctrina skill new <name> --score "f,s,k,r,v,c"` runs, the system shall read six scores from 0 to 2 for frequency, stability, knowledge gap, risk, verifiability and cost, refuse the skill with the gate class when their total is below 8 unless `--force` is given, and record the score in the skill's frontmatter, marked forced when it is below the floor.
append-requirement event: When `doctrina skill new <name> --nature <procedure|knowledge|guard|tool>` runs, the system shall record the nature in the skill's frontmatter and scaffold `.doctrina/evals/skill-<name>.json`, an agent suite of three cases typed positive, negative and attack.
append-criterion [verified] the Skill Gate refuses a total below 8, writes a forced skill with `--force`, and `--nature` scaffolds a three-case suite that a bare `eval` accepts — verified by `packages/doctrina-cli/test/o-adversario-barra-o-fechamento.test.js`.
bump-version minor
```
