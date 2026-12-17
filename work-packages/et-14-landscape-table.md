# et-14: the table usable sideways

Emulator test 2026-12-17 (findings in `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/look.md`, "Table in landscape", read only; screenshots `~/Documents/source99/deck-atlas-tests/2026-12-17/shots/look/7b-*`):
with the phone turned sideways during a game (863x304 css on a Pixel 7), the table keeps the portrait 3x2 layout: names hidden,
corner counters cut (look-26); the player window's counter buttons are 30 css px high, numbers and icons overprint (look-27); the
end screen shows one or two form rows (look-25). Menu and who-won were fine.
**Norman, 2026-12-17: usable, not designed:** fix only what breaks, so names, counters and the window's buttons are readable and
tappable sideways. No new landscape layout.

- Seats keep their names and life readable; corner counters inside their seat; player window buttons at least 48 px high (the window
  may scroll); the end screen's form scrolls so every field can be reached.
- Portrait must look the same as now (before/after screenshots). Landscape home and the new-game window are et-7's
  (`e2e/landscape.spec.ts`), not touched.
- Tests: in `e2e/landscape.spec.ts` or a new spec, a 4- and a 6-player game at 863x304 (or 783x412 for a common phone): names and life
  visible, nothing outside its seat, the player window's buttons 48 px or more. Keep `e2e/touch.spec.ts` and `src/ui/press.test.ts`.
- A doc line in `docs/battlefield-design.md` (check `git status` first). Done: npm test, check, build, Chromium e2e; one commit;
  row 38 marked done in `README.md`.
- Phone check for Norman: a game, turn the phone sideways: names, life and counters readable, a player's window usable; back upright:
  as before.
