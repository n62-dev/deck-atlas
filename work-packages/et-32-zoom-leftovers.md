# et-32: The table and start screen at Chrome's 150 % and 200 % (the re-check's leftovers)

From the emulator re-check of 2026-12-17: `~/Documents/source99/deck-atlas-tests/2026-12-17-recheck/findings/A2-table-rest.md` (A2-1 S3,
A2-2 to A2-4 S4) and look-5 in `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/look.md`, plus the player window's sideways
scroll at 200 %. Read those findings first (read only; never write in deck-atlas-tests). Shared cause named there: the table's menu,
player window, who-won window and start-screen bars are laid out with minimum widths larger than a 206 to 2xx css px wide screen.

1. **A2-1 (S3):** the start screen at 200 %: the seats show no names or decks (4, 6 players and a duel).
2. **A2-2:** 6 players at 200 %: two names 4 px high, the "second" pill clipped. Also look-16: names cut to one or two letters.
3. **A2-3:** 6 players at 200 %: − and + covered, orbs over four fields, the life total over the field's numbers.
4. **A2-4:** the start screen at 150 %, 6 players: the "first?" disc covers a name.
5. **look-5:** the player window's labels cut at large sizes ("Monar…", "Initiati…").
6. **The player window at 200 %:** counters beyond a sideways scroll; make it fit or make the scroll obvious.
Fix with the smallest layout changes (KISS), keeping 100 % exactly as it is (screenshots before/after at 412 x 915). Tests in zoom.spec
for each. Keep touch.spec, press.test, tap-targets, table specs passing. Done: npm test, check, build, mobile-chromium e2e; one commit;
README row marked; this file deleted; a phone check line (Fairphone at its largest font/zoom).
