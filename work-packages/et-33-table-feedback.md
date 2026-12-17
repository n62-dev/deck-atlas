# et-33: Norman's phone test, 2026-12-18 00:40 (the table, home's device, double-faced art)

Norman tested the live app on his phone and found these. Fix each, smallest change, tests for each; keep touch.spec, press.test,
tap-targets, zoom, start, planechase specs passing. Starts after et-32 (zoom) has landed (both touch the table's layout).

1. **Double-faced commanders' art:** Urabrask (a double-faced card) shows no picture in Atlas' decks (and wherever commander art shows:
   the table tiles with commander art on). Scryfall puts a double-faced card's pictures under `card_faces[n].image_uris`, not
   `image_uris`: use the front face. Check partner / two commanders too (both pictures, or the first, as the design says).
2. **Home's device rings jump or start over** (after leaving home and coming back, a reload, waking the phone). Norman's pick: **follow
   the clock**: each ring's angle comes from the time (e.g. a negative `animation-delay` from `Date.now() % period`), so it always
   carries on where it would be. Reduce motion and AMOLED still stand still / pause as now (et-22).
3. **The turn-order balance's "1 mana" tap** flashes the cell's white heal/damage overlay, though nothing changes. Taps on any badge or
   button on a cell must not show the life overlay.
4. **The player window's X**: closing it can flash the white overlay on the cell underneath (an opponent's), without changing anything.
   The tap that closes the window must not reach the cell, not even as a flash.
5. **Day/night more visible:** a big sun or moon as the backdrop of the middle orb, slightly transparent (still readable; AMOLED: dim).
6. **The turn halo** highlights the part of the circle facing the active seat: in a 4-player game exactly a quarter, covering the angle
   of that seat's cell as seen from the centre. Other sizes: the arc covers the angle the active cell takes from the centre (compute it
   from the layout, so it always fits: 2, 3, 5, 6 players, duel, sideways).
7. **+ and −** centred in the cell's half between the middle edge and the outer edge (4 players leaves the most room; 6 may already be
   close; do it rigorously for every size). At 100 % the rest of the table looks as now.
8. Player Rename stays as it is (Norman, after the question).

Done: npm test, check, build, mobile-chromium e2e; one commit; README row marked; this file deleted; a phone check line.
