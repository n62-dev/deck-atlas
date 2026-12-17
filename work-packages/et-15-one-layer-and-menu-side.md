# et-15: a tap beside closes one layer; the open menu keeps its side

Emulator test 2026-12-17, confirmed by the checker (`~/Documents/source99/deck-atlas-tests/2026-12-17/verified-v1.md`, read only):

1. **A tap beside closes both** (play-end-2 note 2, 3 of 3): in a player's window with its "?" help panel open, one tap on the table
   beside them closes the panel and the window at once. Back already closes one layer at a time (et-5, `close-on-back.ts`).
   **Norman, 2026-12-17: one layer, like Back:** a tap beside closes only the top layer (the help panel); a second tap closes the window.
   Apply the same rule wherever a "?" panel or a card opens over another window (player window, new-game window, Settings, end screen).
2. **The menu turns while open** (play-life design note): in the table menu, Undo that takes back a "Turn ended" turns the menu to face
   the other player, so the Undo button jumps (y 1850 to 780 on a Pixel 7) and a second tap at the same spot does nothing.
   **Norman, 2026-12-17: the open menu stays facing whoever opened it,** so Undo can be tapped several times in the same spot; it faces
   whoever's turn it is only when it is opened again.

- Keep it small; reuse the list of open layers (`close-on-back.ts`) for the tap beside if that is the simplest.
- Tests: e2e: player window, "?" open, tap beside: only the panel closes, the window stays; tap again: the window closes. Menu open,
  pass two turns before, Undo twice at the same spot: both turns taken back, the menu didn't move. Keep `e2e/touch.spec.ts` and
  `src/ui/press.test.ts` passing.
- A doc line in `docs/battlefield-design.md` (check `git status` first). Done: npm test, check, build, Chromium e2e; one commit; row 39
  marked done in `README.md`.
- Phone check for Norman: a player's window, "?", tap beside: only the help closes. Pass two turns, Menu, Undo, Undo: both taken back,
  the menu stays where it was.
