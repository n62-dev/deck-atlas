# et-8: Start over and Discard: the safe button first, and the same first player

From the emulator test (2026-12-17, chunk play-end-2, design notes in `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/
play-end-2.md`; read only). Norman decided both:

1. **"Start over?" and "Discard this game?" highlight "Keep playing".** Today the destructive button (Start over / Discard) has the main
   look and the focus. Make "Keep playing" the main, focused button; Start over / Discard become the plain button, still clearly a
   warning (red text or the app's existing danger style), so a hurried tap or Enter loses nothing. Same for any other "lose something?"
   question in the table menu or end screen that has the same pattern; list them.
2. **Start over keeps who went first.** After "Start over" (same players, same seats) the big button asks "Who starts?" again although a
   first player had been drawn or chosen. Start over keeps the first player and the direction, as it keeps players and seats; "Who
   starts?" stays only for a new table. Where: `startOver` in `src/features/battlefield/table-game.svelte.ts` / `running-game.svelte.ts`
   and `TableMenu.svelte`.
- Tests: unit test for Start over keeping the first player and direction (and turn 1, life reset as now); e2e: the question pages show
  "Keep playing" as the focused main button, Start over keeps the starter. Fix tests that assumed the old focus.
- A line in `docs/battlefield-design.md` where Start over / Discard are described (check `git status` first). Done: npm test, check,
  build, Chromium e2e; one commit; row 32 marked done in `README.md`.
- Phone check for Norman: in a game, Menu, "Start over": "Keep playing" is the highlighted button; tap Start over: the same player
  starts, no "Who starts?". Menu, "Discard game": "Keep playing" highlighted.
