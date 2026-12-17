# et-13: usable at Chrome zoom 150 %, readable at 200 %

Emulator test 2026-12-17 (findings in `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/look.md`, read only; screenshots in `~/Documents/source99/deck-atlas-tests/2026-12-17/shots/look/`): Chrome 133 ignores
Android's font size, so a friend who needs bigger text uses Chrome's own zoom (Settings > Accessibility > Default zoom; 150 % gives a
275x522 css page, 200 % 206x392). Pinch zoom stays off (`user-scalable=no`, Norman). Then:
- look-21 (S2): at 200 % the 4-player table draws no life totals (the number spans get font-size 0).
- look-3, look-22: the table menu's "Discard game" off the left edge at 150 %; at 200 % Start over and Discard can't be pressed.
- look-23: at 200 % the player window's Poison, Commander tax, K.O. and "I win" column is off the right edge.
- look-24: at 200 % who-won's "Keep playing" and "Draw" off the left edge; at 150 %/560 the sixth player's button a full-height bar.
- look-16, look-5, look-17: 6 players at 150 % and density 560 cut names to one letter, the "second" pill touches End turn, labels
  cut ("Day/ni…"), strip orbs cover the +/- marks.
- look-2: start screen at 200 %: "Start game" cut off, type button an empty sliver, "40 life" cut, seat names gone; at 150 % the
  "first?" button covers the middle seats' names with 6 players.
- look-25: end screen shows only one or two form rows at 200 %.
- look-11: Chronicle ranking at 200 % shows no player names; look-1, look-2b, look-10, look-28: Atlas map card over the triangle,
  search box cut, Settings rows squeezed, the turn-order help table wider than its panel (150 %).
**Norman, 2026-12-17: everything usable at 150 %; at 200 % life totals show and every button can be reached, even if cramped.**

- Reproduce in Playwright with a small viewport and a device scale that matches Chrome's zoom (e.g. 275x522 and 206x392 css px with
  the Pixel 5 profile); find why the life number gets font-size 0 (likely a `clamp()`/container size that goes negative or to 0).
- Fix by layout rules that hold by construction (min sizes, wrapping, scrolling inside a window), not per-zoom special cases. Names
  keep at least a few letters; numbers never vanish; buttons never leave the screen (a window may scroll).
- The normal size (412x783 and the sizes in `e2e/fit.ts`) must look the same as now: compare before and after screenshots of the
  table at 4 and 6 players, menu, player window, who-won, end screen, start screen.
- Tests: add 275x522 and 206x392 to the fit tests where they apply (table, its windows, start screen, Chronicle ranking): at 150 %
  nothing cut or off screen; at 200 % every button inside the screen (or reachable by scrolling its window) and life totals with a
  font size > 0. Keep `e2e/touch.spec.ts` and `src/ui/press.test.ts` passing.
- A doc line in `docs/battlefield-design.md` (check `git status` first). Done: npm test, check, build, Chromium e2e; one commit;
  row 37 marked done in `README.md`. If it grows too big, do the table and its windows first (one commit), say what is left.
- Phone check for Norman: Chrome menu > Settings > Accessibility > zoom 150 %: a game with 4 and 6 players, menu, player window,
  who-won, end screen all usable; 200 %: life totals show, every button reachable; zoom back to 100 %: as before.
