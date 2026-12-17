# et-12: every tap target at least 48 px, the look unchanged

Emulator test 2026-12-17 (findings in `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/`, read only; screenshots in `shots/`): many controls are under the usual 48 px
(48 css px = 48 dp): atlas-3 (Atlas), look-7a (start screen top buttons 46 high), look-7b (table strip orbs Menu, Planechase, Dice, Mana
44x44; "starts"/"second" pills 44 wide; window Close and "Turn to another side" 44x44; menu items 46; who-won buttons 46; "Keep
playing"/"Discard" 46; end screen Change result 44, move chips 44, "One turn less/more" 44x44), look-8 (Chronicle switch 44 high,
table-size chips 38, a game page's player and deck names 26 high), look-9 (Settings buttons 44, choice chips 36, credit links 16).
**Norman, 2026-12-17: grow the tap area to 48 px, keep how buttons look,** where the room allows; a test keeps it.

- Make each control's tap area at least 48x48 css px: by padding, a larger hit box (e.g. a transparent `::before` or a min-size on the
  button with the visible part inside), or spacing, whatever is smallest and keeps the look the same. Neighbouring tap areas must not
  overlap. Inline text links in a sentence (the credit links) may keep their line height if a 48 px box would cover other links; say
  which you left and why.
- The table matters most (a game every Friday): strip orbs, pills, window buttons, menu, who-won, end screen. Then start screen,
  Chronicle, Settings, Atlas.
- Touch on the table has broken before: keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing; a bigger hit box must not take
  taps meant for a seat's life. Check with several fingers at once (touch.spec.ts style).
- Test: one e2e test that walks the main screens (as chunk 7's audit did: every visible button, link, switch and chip) and fails on a
  tap area under 48 px, with a short, named list of allowed exceptions. Fit tests (`e2e/fit.ts`) still pass.
- A doc line where the look of buttons is described (`docs/battlefield-design.md` or the relevant design doc; check `git status`
  first). Done: npm test, check, build, Chromium e2e; one commit; row 36 marked done in `README.md`.
- Phone check for Norman: a game on both phones; the small round buttons on the strip, the window's Close, the menu, the end screen's
  chips are easy to hit and look as before; life taps still land on the right seat.
