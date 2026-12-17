# Table look from Norman's phone checks (Norman, 2026-12-17)

Norman tried the live table on the Fairphone and the iPhone. Two changes, both only in how the table looks; nothing about life, turns or
stored games changes. Read "AMOLED" and the turn mark in `docs/battlefield-design.md` first, and `work-packages/phone-checks.md`,
section "Norman's findings, walkthrough 2026-12-17".

1. **Two-Headed Giant: a bigger halo.** The blue halo that marks the team whose turn it is should be about twice as big (or more), so it
   covers more of the two players it points to. Keep it calm: it marks, it doesn't cover the life numbers so they become hard to read.
2. **AMOLED: the middle orb shows with the others.** Today, in AMOLED, the turn mark isn't drawn, so when the controls wake (the turn
   passes, or a tap on the orbs) the grey bars show around an empty middle, which looks bad. Instead the middle blue orb shows briefly as
   well, together with the bars and the other orbs; then everything fades together, and only the "End turn" text stays, as now. The bars
   stay as they are. Keep the AMOLED rule that nothing bright stays lit: the orb shows only while the controls are awake.

- Update the design doc (AMOLED, Two-Headed Giant) to say what is built.
- Test both: a unit or e2e test where it can be measured (the halo's size with Two-Headed Giant; in AMOLED the middle orb shows while the
  controls are awake and is gone once they sleep). Measure only once things rest (`settled` in the e2e helpers).
- `src/ui/press.test.ts` and `e2e/touch.spec.ts` keep passing; test with several fingers at once if any touch code changes.
- Don't make a file longer than 300 lines (`tests/folders.test.ts` checks it): `running-game.svelte.ts` is at 300 already.

Done when both are built with tests and `npm test`, `npm run check`, `npm run build` and the whole Chromium e2e suite pass. List what
Norman should try on both phones. Mark row 20 done in `README.md` and delete this file in the last commit.
