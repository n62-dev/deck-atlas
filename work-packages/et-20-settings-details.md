# et-20: Settings details: burn-in protection, home navigation, game types, the "?", Invite, one look

**Norman, 2026-12-17 (evening).** After et-19 (Settings as topic pages). Decided:

1. **"OLED screen: Yes / No" becomes a switch "Burn-in protection"** on the Display page, with a "?" (`src/ui/Help.svelte`) saying, in
   plain words, roughly: "On OLED screens, pixels that stay lit for a long time can leave a lasting shadow (burn-in). With this on, the
   game table turns black, shows less and its numbers move slightly." Write it well and short. The stored preference stays `oled` (no
   data change). The first-start question (`OledQuestion.svelte`, "Does this phone have an OLED screen?") gets the same idea in its
   words (e.g. "Protect this screen from burn-in?" with a line why); its answers keep doing what they do.
2. **Commander art while burn-in protection is on:** the switch is greyed out with one line under it: "Turn off burn-in protection to show
   art." This replaces "Not with an OLED screen: a still picture would burn in." (Norman: unclear to a player.)
3. **"Home screen" becomes "Home navigation"** (Atlas · Bar with 4 tabs; values unchanged).
4. **Type of game on the Battlefield page becomes a row that opens a list:** "Type of game: Free-for-all ›" opens a list of all modes
   (from the game modes as data, `MODES`), each with a one-line description; a tap picks it and returns. It must grow to any number of
   modes. Players, life and the other defaults stay rows as they are. (The new-game window at home is not part of this package.)
5. **The "?" beside a row of chips** (Turn order balance today) pushes the last chip out of line with the other rows. Put the "?" beside
   the row's label instead, everywhere a "?" belongs to a chip row, so the chips line up with every other row.
6. **Invite looks finished** (Norman: "the QR code is super lame", not centred, "the key is just put there"). On the group's page, Invite:
   the QR code centred on the page in a white rounded card with a proper quiet zone, its size fitting the phone (not edge to edge, not
   tiny); one short line under it ("Scan with the other phone's camera or with this app"); the key below in a calm monospace box that
   can be selected, with a **Copy** button beside it (the clipboard, as the connection log's Copy does). "Show the key" stays the way in,
   so the key isn't on screen by default. Clean and simple, not fantasy: the settings may be mundane, but finished.
7. **One look across Settings' pages** (Norman: consistency and clean design, "apply some thought and make it all fit"). Walk every
   page (the list, Groups, join/start, the group's page, alias picker, Battlefield, the game-type list, Display, About) and make them
   share one set of rules: the same heading sizes and spacing above/below sections, buttons of one style and height, hint lines of one
   colour and size, rows ("›") alike, nothing stuck to an edge or off-centre, the connection log and "By file" tidy as small sub-parts
   of Share. About: build, credits, notice and licence laid out calmly (e.g. the build as a small line at the end, credits as a short
   list). Keep it plain; no new colours or fonts. Before and after screenshots at 412 px wide for every page go in the report (in the
   scratchpad, not the repo).

## Tests and done

- e2e: the burn-in switch and its "?", the art switch greyed with its line while protection is on and usable when off; the game-type list
  picks a mode and the new table uses it (et-9's rule: an empty table follows Settings); chips in line (the "?" row's chips start where
  the other rows' chips start). Update specs that use the old labels.
- Keep `e2e/touch.spec.ts`, `src/ui/press.test.ts`, tap-targets and zoom specs passing.
- Docs: the AMOLED section in `docs/battlefield-design.md` (the names), Settings' description where et-19 left it.
- Done: npm test, check, build, Chromium e2e; one commit; row 44 marked done in `README.md`; this file deleted.
- e2e: the key's Copy puts the key on the clipboard; the QR code's centre is the page's centre (within 2 px); tap-targets and zoom
  (150/200 %) still pass on every page.
- Phone check for Norman: Invite: the QR code centred in its card, scans from the other phone's camera, Copy copies the key; every
  Settings page looks of one piece; Display: "Burn-in protection" and its "?" read clearly; with it on, Commander art greyed with its line;
  "Home navigation"; Battlefield: "Type of game ›" opens the list; Turn order balance's chips in line with the others.
