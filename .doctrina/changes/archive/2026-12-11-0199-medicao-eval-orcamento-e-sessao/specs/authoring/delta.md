# Spec Delta — capability: authoring

**Operation:** MODIFIED
**Target spec on apply:** `.doctrina/specs/authoring/spec.md`

---

```ops
append-requirement unwanted: If an ADDED delta is written with CRLF line endings, the system shall not write its headers, its template comment or the `<!-- delta body below -->` marker into the target spec; only the body after the `---` separator becomes the spec, whatever the line endings.
append-criterion [verified] An ADDED delta with LF and one with CRLF line endings each write a spec that opens on the body's own title and carries neither the delta's Operation header, its template comment nor the body marker — verified by `packages/doctrina-cli/test/um-delta-crlf-aplica-so-o-corpo.test.js`.
bump-version minor
```
