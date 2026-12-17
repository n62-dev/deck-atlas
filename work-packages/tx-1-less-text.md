# tx-1: less text on every screen

Norman, 2026-12-17: the app has too much text. Go through **all text in the app** (Home, Battlefield with the new-game window, the table
and its menu, Atlas, Chronicle, Settings, messages, empty screens, dialogs) and cut it down.

## Norman's rules

- **Self-explanatory things get no text**, or an icon, or a small one- or two-word line.
- **If something really needs explaining:** say it very briefly, or put it behind a help button, so it doesn't clutter the screen.
- **Help button (Norman's choice):** one shared small "?" icon part in `src/ui/` next to the thing it explains; a tap opens a short panel
  in the app's existing window style (`Overlay`), Back or a tap outside closes it. One part, used everywhere; no second way.
- **Warnings that protect data, and legal text (Norman's choice): keep them visible where the risk is, but shorten them** to the fewest
  words that still say what is lost ("Nothing is saved", "Everything counted is lost", deleting, leaving the group, the group key, the
  moving notes). The fan content notice in Settings, Credits and the README keeps its wording; `LICENSE` is not touched.
- Norman will see it on his phones and say what to put back. Prefer a bold cut over a timid one, but never cut what a player needs to
  avoid losing data or to understand a number.

## How

- Work area by area, **one commit per area** (for example: shared help part + Home; Battlefield; Atlas; Chronicle; Settings). If you run
  long, stop after a finished area and report what's left; the coordinator starts a fresh agent for the rest.
- An icon-only button keeps a spoken name (`aria-label`) with the words it lost. Tap targets stay at least 48 px.
- Keep the look and layout otherwise; no new features. Keep files under 300 lines (`tests/folders.test.ts`).
- Update the tests that look for changed words (`e2e/`, unit tests) in the same commit; don't weaken what they check.
  `e2e/touch.spec.ts` and `src/ui/press.test.ts` must keep passing.
- Where a design doc (`docs/*-design.md`) quotes a text you changed, update the quote in the same commit; add one short section
  "Less text (tx-1)" to each touched design doc naming the help panels and what moved into them.
- Check `git status` first: `docs/battlefield-design.md` and `mockups/` may be open in a design session. If another session has
  uncommitted changes in a file you need, report it and skip that file.
- Before each commit: `npm test`, `npm run check`, `npm run build`, and the Chromium e2e tests for what you touched (the whole
  Chromium suite before the last commit).
- Report: per area, the texts cut, shortened, turned into icons and moved into help panels (a short before → after list), and the phone
  checks for Norman. Mark row 25 done in `README.md` in the last commit.
