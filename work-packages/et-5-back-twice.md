# et-5: Back twice in a row stays in the app

From the emulator test (2026-12-17, Android 16, Chrome 133). Findings with steps: `~/Documents/source99/deck-atlas-tests/2026-12-17/
findings/chronicle.md` (chronicle-1, chronicle-2); read them, don't change that folder.

1. **chronicle-1:** two Android Back presses in a row, without a tap on the page between them, leave Chrome for the launcher: from a
   game page (Back: the list, right; Back: Chrome leaves, instead of Chronicle's list then home), from a player page, and from Settings
   or Chronicle (Back: home, right; Back: Chrome leaves instead of "Press back again to exit"). With a tap between the presses it works.
   The tester's guess: `guard()` in `src/ui/back-button.ts` puts the guard entry back inside the popstate handler, without a user
   activation, and Chrome marks such entries skippable for the back button. Find the real cause and fix it so every Back goes one step
   and only a second press at home within the exit window leaves, also with no tap between presses. Look at what Chrome offers for this
   (CloseWatcher, which the overlays already use; the Navigation API; how the history intervention treats entries); keep it simple and
   keep Safari's swipe back and the other browsers working as now. If no fix exists for some case, say exactly which and why.
2. **chronicle-2:** on a game's page with the winning move's (or note's) "Add" card open: the first Back hides the keyboard, the second
   closes the whole page and drops what was typed. Norman's rule from et-1 (Back goes one step): Back closes the card first (as Cancel
   does), the page stays. Do the same for any other card or inline edit you find that Back skips over; list them.
- e2e: the Back tests in `e2e/back-button.spec.ts` (and `pwa.spec.ts` for CloseWatcher) gain two Backs in a row with no tap between,
  from a page two deep and from an area to home and the hint; and the card case. A Playwright Chromium test may not reproduce Chrome's
  intervention: say so if it doesn't, and describe how the coordinator can check it on the emulator (adb `input keyevent 4` twice).
- One line in `docs/battlefield-design.md` (or wherever Back is described; check `git status` first). Done: npm test, check, build,
  Chromium e2e; one commit; row 29 marked done in `README.md`.
- Phone check for Norman (Fairphone; iPhone swipe back): a game's page in Chronicle, Back, Back: the list, then home, then the hint;
  Settings, Back, Back: home, then the hint; a game's page, "Add" a winning move, Back (keyboard), Back: the card closes, the page stays.
