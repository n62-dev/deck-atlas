# et-9: Settings defaults apply to the next new table

From the emulator test (2026-12-17), finding start-1 in `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/start.md` (read
only). Changing Players, Starting life or "Start on the last table" in Settings doesn't reach the New game window while a table with
players is still in memory; after a reload it does. Norman decided: **apply to the next new table.**

- A table already set up (seats filled) keeps its players and life. But "Clear table", and a new table after a finished game (and
  whenever the start screen makes a new table), use the current Settings at once, with no reload. With "Start on the last table" off,
  opening the start screen after a finished game gives an empty table from Settings.
- The tester's guess: `startSetup.current` in `src/App.svelte` keeps the table while the start screen stays mounted, and `opening()` in
  `src/features/battlefield/Start.svelte` runs only on mount. Find the simplest place to read Settings when a table is made.
- Tests: e2e: set Players 6 and life 30 in Settings, then Clear table (and, separately, after a finished game): the new table has 6
  seats and 30 life without a reload; a table with seated players keeps them.
- One line in `docs/battlefield-design.md` near the Settings defaults (check `git status` first). Done: npm test, check, build, Chromium
  e2e; one commit; row 33 marked done in `README.md`.
- Phone check for Norman: Settings, Players 6, life 30; Battlefield, "Clear table": 6 seats, 30 life, no reload needed.
