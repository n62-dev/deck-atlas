# et-3: End turn, one press, one pass

From the emulator test (chunk 3a, 2026-12-17): two fingers on "End turn" pass two turns. Norman decided: **one press, one pass.**

- All fingers on the big "End turn" button count as one press: it passes once, and can pass again only after every finger on it is
  lifted. Plus a short ignore after a pass, **0.6 s**, like the Out? tap-ignore (find it and reuse its idea or value), so a bounce or a
  quick double tap can't pass twice. A real second pass after that works as before.
- Where: `src/features/battlefield/Table.svelte` (`endTurn`, the middle `TapButton`) and `TapButton.svelte` / `src/ui/press.ts` if the
  fingers are merged there. Only the End turn button changes; other buttons and the life counter behave as now.
- Keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing; add an e2e touch test: two fingers on End turn pass once; a second tap
  within 0.6 s does nothing; one after it passes. Test life changes with several fingers still work.
- One line in `docs/battlefield-design.md` where End turn is described (check `git status` first: a design session may have it open).
- Done: npm test, check, build, Chromium e2e; one commit; row 27 marked done in `README.md`.
- Phone check for Norman: two thumbs on End turn: one pass; a fast double tap: one pass; a pass, wait a second, pass again: two.
