# et-17: large text, the rest (Atlas, Settings, Chronicle pages, home)

et-13 made the table, its windows, the start screen and the Chronicle ranking usable at Chrome's zoom 150 % and readable at 200 %
(see "Large text: Chrome's zoom (et-13)" in `docs/battlefield-design.md`, `e2e/zoom.spec.ts`, `ZOOM_150`/`ZOOM_200` in `e2e/fit.ts`).
It left these (findings in `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/look.md`, screenshots in `shots/look/`, read only).
**Norman's rule, 2026-12-17: everything usable at 150 %; at 200 % readable and every button reachable, even if cramped.**

- **Atlas:** look-1, the map's "Tap a dot" card covers the lower triangle and its corner names on a short screen (150 %, and display
  size 560); look-2b, the search box is cut next to List/Map at 150 %. Deck page, deck form and style screen at 200 % (not seen yet).
- **Settings:** look-10, choice rows at 150 %: labels squeezed to two lines, chips wrap under the label; look-28, the turn-order help
  table is wider than its "?" panel at 150 %. "?" panels at 200 %.
- **Chronicle at 200 %:** look-11's rest: a player's page rows cut to "T…", the games list's night row wraps per letter, the
  Players/Decks/Games switch labels touch.
- **Home at 200 %:** the title is overlapped by the Atlas portal label; "Chronicle", the last-game line and "Settings" run into each
  other (look.md side remark, verified-v3.md shot v3-17-home200.png). The home device sizes itself from its container since et-10;
  landscape home is et-7's (`e2e/landscape.spec.ts`).

- Same approach as et-13: rules that hold by construction, no per-zoom cases; normal sizes look the same (before/after screenshots).
- Tests: extend `e2e/zoom.spec.ts` to Atlas (list, map, deck page, form), Settings (with a "?" panel open), Chronicle (player page,
  games list) and home: at 150 % nothing cut or overlapping (`expectFits`), at 200 % every button reachable and names readable. Keep
  tap-targets, touch, fit and landscape specs passing.
- A doc line under "Large text: Chrome's zoom (et-13)" (check `git status` first). Done: npm test, check, build, Chromium e2e; one
  commit; row 41 marked done in `README.md`.
- Phone check for Norman: Chrome zoom 150 %: Atlas list and map, a deck page, Settings and a "?" panel, Chronicle player page and
  games list, home: nothing cut or overlapping; 200 %: everything readable and reachable; 100 %: as before.
