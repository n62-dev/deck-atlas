# et-36: Polish, second round: the table's menu log, partners in the player window, one "Are you sure?"

From the audit (`mockups/polish-audit.html`, read each id's card and screenshots in `mockups/polish-audit/`), the unfinished ones left
after et-34, now that et-33 (Norman's table feedback) has landed. Norman: consistency and clean design, the app's own look.

1. **P1, the table menu's "Changes" log:** a thin strip beside four big buttons, its second entry cut in half. Give it the rest of the
   menu, newest first, fading out instead of cutting a line. The menu's buttons and their order stay.
2. **P2, the player window with partner commanders:** "I win" stretches over four rows, the tax labels are cut. The grid holds with two
   commanders as with one (2, 4, 6 players, at 100 %, 150 %, 200 %; et-32's narrow rules and et-33's changes stay).
3. **P5, "Are you sure?" in four looks:** one look for every confirmation (ConfirmDialog's, as et-34 left it: the soft blue main button,
   no teal), the same order of buttons, the same wording pattern (the safe choice focused, the risky one named for what it does). List
   each confirmation you changed. The red "Merge for good" and Leave keep red for the risky action.
Keep everything else at 100 % as it is (before/after screenshots at 412 x 915). Tests for each. Done: npm test, check, build,
mobile-chromium e2e; one commit; README row marked; this file deleted; a phone check line.
