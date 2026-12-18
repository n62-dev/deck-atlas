# et-45: the filter window (design A)

Norman picked design A of `mockups/filters.html` on 2026-12-18. Build after et-44 (it uses the kit's chips, icon buttons and top bar).

- A filter button (a filled square, C7) beside the search in Atlas and beside the view switch in Chronicle opens a window from the bottom
  with every kind: Atlas players, style, bracket; Chronicle table size, year. Its main button carries the count ("Show 3 decks"); Clear
  is the undo arrow at its top.
- On the page only the chosen filters show, as removable chips with "3 of 18" and the undo arrow. "3 of 18 decks · Clear" and the chip
  rows go; with no match "No decks match" (et-40). The × in the search clears only the text. Atlas's search placeholder becomes "Search".
- One component for Atlas and Chronicle. The same for 4 or 40 players and 2 or 6 kinds. This fixes S1 (the list's top that scrolls away).

Tests: choosing, the count, removing a chip, the undo arrow, 12 players, Back closes the window, at 200 %; WebKit in CI. Docs: replace the
chip rows in docs/atlas-design.md and chronicle-design.md; README row; phone check.
