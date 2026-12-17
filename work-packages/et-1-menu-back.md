# et-1: Back in the table menu goes one step

From the emulator test (finding home-4, 2026-12-17). Norman decided: **Android Back on a step inside the table menu ("Who won?",
"Start over?", "Discard this game?") goes back to the menu list**, as "Keep playing" does. Back on the menu list itself closes the menu,
as now. Nothing else changes: the X and the other ways to close the menu stay as they are, unless they share Back's path and can't be
told apart (then report it, don't decide).

- Where: `src/features/battlefield/TableMenu.svelte` (`page`), the Back handling in `src/ui/Overlay.svelte` / `src/ui/back-button.ts`.
- Done: the three steps go back to the list on Back, the list closes on Back; an e2e test for "Who won?" and one ask page (Back is
  `page.goBack()` or however the existing back tests press it: see `e2e/` for Back tests); a line in `docs/battlefield-design.md` where
  the menu's Back is described; npm test, check, build, Chromium e2e pass. One commit, row marked done in `README.md`.
- Phone check for Norman: in a game, Menu, "End game", Back: the menu list; Back again: the table. Same from "Discard game".
