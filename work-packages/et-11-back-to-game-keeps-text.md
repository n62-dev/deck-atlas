# et-11: "Back to game" keeps what was typed on the end screen

Found by the et-8 agent: on the end screen, the winning move, its type chips and the description already typed are lost when someone
taps "Back to game" (`backToGame()` in `src/features/battlefield/table-game.svelte.ts` sets `ending = null`), and nothing asks first.
**Norman, 2026-12-17: keep the text.** No extra question.

- After "Back to game", the next time the game ends (by the table or by someone saying who won) the end screen shows the move, its type
  and the description typed before. The winner and result are chosen again as now; only the typed text and the move's type are kept.
- Start over, Discard and a new game start with nothing typed. A running game saved in IndexedDB (`src/db/running-game.ts`) and
  reopened after a reload keeps it too, if the ending's text is stored there already; don't add a new stored field just for this unless
  it's small and `docs/data-and-sync.md` says how (read it first). Say what you chose.
- Keep it small: the smallest change in `table-game.svelte.ts` / `EndScreen.svelte` that meets this.
- Tests: a unit test if the logic is in a `.ts` file; an e2e test in the end-screen spec: end, type a move and a description, Back to
  game, end again: both are still there; Start over: empty. A doc line where the end screen is described in
  `docs/battlefield-design.md` (check `git status` first). Done: npm test, check, build, Chromium e2e; one commit; row 35 marked done in
  `README.md`.
- Phone check for Norman: end a game, type a winning move and a description, "Back to game", end again: the text is still there.
