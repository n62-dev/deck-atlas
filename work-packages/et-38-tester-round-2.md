# et-38: Tester round 2's findings (the table at zoom, the update bar, a merge hint)

From `~/Documents/source99/deck-atlas-tests/2026-12-18/findings/R2.md` (read it and its screenshots in `../shots/R2/`; read only). Round 2
found no S1 or S2. Starts after et-37 (which fixes et-32's leftovers at 200 % and a three-digit life against − and +): read its
section first and don't redo it; some of these may be gone after it.

1. **R2-2 (S3):** 6 players at Chrome zoom 150 % and 200 %: the Planeswalk button covers a "120", the eye (scry) buttons cover names and
   totals, the middle bar's words run together.
2. **R2-1 (S3):** 5 players with Planechase and a long plane name: the middle bar's label is 9 px wider than the 55 px bar and its
   border strikes through "Turn 1". The plane's name must fit or shorten with "…".
3. **R2-3 (S3):** a duel at 200 %: End turn's text doesn't fit its circle (the commander name wraps and is clipped).
4. **R2-4 (S3):** at 200 % the "New version" bar's Update button is half under the way-back orb (et-35 moved the bar above the orb:
   check whether R2 saw it before or after that deploy, 04:31; fix if it still happens at 200 %).
5. **R2-9 (S4):** the player pick list in merging says "Can't be merged on this phone" without naming whose phone can (MergePair's
   `only` has it).
6. **R2-7 (S4):** hard edges on the slim bar's turn mark (et-33): soften them as the round button's mark is.
R2-5/R2-6 (three-digit life near − and +) belong to et-37. R2-8 ("Merge for good" with synthesised touch did nothing 3 of 3; a real
finger merged) is likely a test artefact: check that a touch-only tap (no mouse events after it) merges, add a test, fix if it doesn't.
Done: npm test, check, build, mobile-chromium e2e; one commit; README row marked; this file deleted; a phone check line.

**Added (et-37 found it, now in BACKLOG):** with commander art on, at 150 % the artist's line overlaps − and + on 4-player tiles and the
5-player end tile; the zoom tests run without art. Fix it and add art to a zoom test; remove the BACKLOG line.
