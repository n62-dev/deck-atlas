# et-26: The group's page, tight and thought through (mockup first, then the app)

**Norman, 2026-12-17 (late evening), after using et-19/et-20 on his phones.** "The group screen is still lackluster, everything feels so
dumped, I need it to be tight … put some thought into it." His examples: Share, then "Same Wi-Fi" under it, then "Connected …" under
that ("terrible"); and the connection log's three buttons Copy, Send, Clear ("why do we need 3 buttons for that?"). Settings may stay
simple, even mundane (his words earlier: "consistency and clean design … apply some thought and make it all fit nicely"), not fantasy
styled. Also:

- **One group, two taps:** with one group on the phone (always, today), Settings › Groups shows a list with one row, and only its row
  opens the group. Get there in one tap; Back from the group's page then goes to Settings. Joining or starting a group (no group yet)
  must still be found where it is now. Several groups per phone come later (`docs/groups-design.md` §3); keep the way open, don't build it.
- **Settings' first page scrolls** (seen on Norman's Android, Brave; on the iPhone home doesn't scroll past its content) although everything fits (also check the topic pages). It should only scroll when its content is
  taller than the screen (zoom 200 %, small phones).

- **From the move rehearsal on emulators (2026-12-17, `~/Documents/source99/deck-atlas-tests/2026-12-17-recheck/findings/D-move-rehearsal.md`):**
  D-1 the result of "Open a file" ("New: …", "Nothing new.", "This file is from another group.") is the page's last line, below the
  fold when the alias list shows, half-hidden otherwise: a friend thinks nothing happened. Put it where the eye is (beside the button,
  or a message that can't be missed). D-2 the way-back orb covers the lower half of "Open a file" on the page's first view: a tap there
  goes back. Nothing on the page may sit under the way back (keep `--way-room` free). D-3 a join link opened on a phone already in a
  group is dropped silently: say why ("This phone is already in a group …"). D-4 two "Copy" buttons (key, log); the alias list marks
  no current alias and has no Cancel; "+ New alias" looks like one more name; "Copied." stays until you leave the page; the sent file
  is named only `deck-atlas-<date>.txt` (add the group's name).

## Phase 1: mockup, then stop

`mockups/group-page.html` (static HTML/CSS in the app's real look: copy the tokens and classes from `src/app.css` and the settings
components, no app code changed), a 412 x 915 frame per variant, ids G1, G2, G3 (two or three real alternatives, not three shades of one):

- Everything on the group's page today (`src/features/settings/Group.svelte` and what it uses: GroupName, Alias, Invite, SameWifi,
  ShareFile, ConnectionLog, Leave), each state that matters: right after starting a group ("… is ready"), normal, key shown, nearby
  phones found / none / searching, a running game (Leave after the game), the connection log present.
- Think about grouping and hierarchy: what someone does on this page (pick or change the alias, invite a friend, get data across,
  rarely leave), which is first, what is one row that opens a page vs. inline, what a status line is vs. a button. The Wi-Fi status
  in one tight line or row, not three stacked labels. The connection log: one action (e.g. "Send the log" that also offers copy where
  sharing fails), Clear only if it is needed at all, or the log on its own page under a row; it exists for tomorrow's trial (et-18,
  see `ConnectionLog.svelte` and where docs mention the connection log), so it must stay reachable.
- Consistent with the other topic pages from et-19/et-20 (Page, PageRow, Switch, the Invite card): same spacing, headings, rows.
- Show the one-tap way from Settings to the group and the first page not scrolling.
- Write under each variant in one or two lines what it changes and why. End the page with your recommendation.

Commit the mockup by name, report, and **stop**: Norman picks, then the coordinator resumes you for phase 2.

## Phase 2: the app (after Norman's pick)

**Norman's pick (2026-12-17, 23:00): T2 + G1, with changes** (his words in quotes):
- **T2:** the group is listed right at Settings' first page ("groups are listed right at settings root"), topics below. Without a group
  the row reads "Join or start a group". Keep the way open for several groups (a list of group rows), don't build it.
- **G1, one tight page,** with these changes:
  - Rename is an icon right after the group's name (no word button). The alias the same: an icon after the alias instead of "Change".
  - Invite gets an icon; drop "Only for your group".
  - "Same Wi-Fi" becomes **"Local network"** with a "?" whose help says it means the same Wi-Fi or a phone's hotspot.
  - By file: icons with the words: Send with a send/mail icon, Open with a file icon. The connection log's Send gets an icon too.
  - **Leave the group in red**, and its confirmation asks to type the group's name as written (like GitHub's delete confirm); the red
    button works only when it matches, Enter submits. The message about what leaving deletes stays.
  - The key and QR card: good, but **no Copy button**: holding the key copies it (that's standard); the tap-to-copy et-20 built stays.
  - **Picking the alias:** the names in a plain list, one per line (in boxes their different lengths look random). A tap highlights one,
    then a button locks it in ("That's me" or similar). "+ New alias" apart, as in the mockup.
  - **Who may pick which name:** it stays trust ("whoever has the group key is trusted", docs/data-and-sync.md), Norman agreed earlier
    to gentlemen's rules. A phone has one alias at a time; one person may pick the same name on several phones. Make it visible rather
    than forbidden: a name already picked on another phone shows that quietly in the list (e.g. "on 1 other phone"), and locking it in
    asks as today whether it is really you. Say in the report what you did and anything Norman should decide.
- Everything else as in the mockup (G1's states, the rehearsal's findings D-1 to D-4, nothing under the way back). Icons: inline SVG,
  simple strokes in the text colour, the same size everywhere, each with its word or an aria-label.

Build the pick. Keep every action and message that exists (wording may change where the pick changes it); keep the labels
`docs/moving-day.md` uses or update that doc in the same commit. Update e2e helpers in `e2e/phones.ts` (`openGroup`, `openSettingsTopic`,
…) and the specs that use them. Tests: the one-tap way and Back, the first page not scrolling at 412 x 915 but scrolling at zoom 200 %,
the connection log's action, tap-targets.

## Done

- Phase 1: mockup committed, row 50 of `README.md` says "phase 1 done, waiting for Norman's pick".
- Phase 2: npm test, check, build, full Chromium e2e; one commit; row 50 marked done; this file deleted; screenshots (scratchpad) in
  the report; a phone check line for Norman.
