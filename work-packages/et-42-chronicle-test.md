# et-42: Norman's test of Chronicle, 2026-12-18

Build "Norman's test, 2026-12-18 (et-42, to build)" in `docs/chronicle-design.md`, all but the filters (their mockup comes first). Read
`every-agent.md` first. Made-up names only.

- The count beside the title; "Few games …" gone; the heading gone and a brief "?" (Help, as elsewhere) by the ranking; "Other · 7"
  folded below the ranking in Decks and Players; no "you" line; the pictures lined up with a table size chosen; the nights' chevron,
  indented games with faint L lines, a clean open night.
- Tests: each of these in e2e (Chromium; WebKit runs in CI, no mouse wheel there, wider fonts), also at 200 % zoom and 360 px wide; unit
  tests where logic changes (the "Other" group's rows). Keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing.
- Docs: the section says "Built" with what was done; README row; phone check in `phone-checks.md`; delete this file.

Done when: all of it with tests, npm test, check, build and the full mobile-chromium run pass.
