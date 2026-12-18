# Phone checks for Norman (Fairphone and iPhone)

Collected by the coordinator from the agents' reports. Agents can't do these. Remove a line once Norman has checked it; anything wrong
becomes a fix.

## Live now (atlas.n62.dev)

- **Back button at every level:** an overlay, areas → home, start table → new-game window → home, end screen, "Press back again to
  exit", the first press right after the first tap; also Firefox on the Jelly Star.
- **Home:** portals by tap and by press-and-slide with a second finger; the first-start OLED question (not when opened with a QR link).
- **AMOLED, a long game:** things drift but never jump under a finger; End turn works on the first tap; hidden things come back after
  5 s; the border under 15 life; gravestone; end screen.
- **Commander art:** OLED "No" and art on: readable; partners show halves; the artist credit; airplane mode shows plain tiles; network
  back mid-game loads the art.
- **Atlas:** chips by player and style; adding a deck in under a minute (3 taps + typing; offline a typed name works); a duplicate offers
  "add it anyway"; change and delete reach the iPhone; style hold +/− to 100/0 with two fingers; taps on the map never move the page;
  "Which one?"; compare a deck's record (the owner's most-played, 5+ games) and its dot with the old page.
- **iPhone:** Safari swipe back; the device above the home indicator; the keyboard in the deck form; no long-press callout on −/+.
- The bigger End turn button size.

## Also live (since 2026-12-17)

Trimmed 2026-12-17 late evening (Norman): only what an emulator can't check stays. Table fixes (et-12), large text on the
table (et-13), sideways (et-14), one layer (et-15) and the small fixes (et-16) were checked on the emulators (re-check chunks A, A2, B in
~/Documents/source99/deck-atlas-tests/2026-12-17-recheck/findings/).

- **Home:** the last-game line is readable and well placed; tapping it opens Chronicle.
- **Artist line on the tile** (art on, 4 and 6 players): readable but faint; a tap on it changes life on that half.
- **Atlas:** grey squares in airplane mode, art once back online, no colour stripes; "No style yet" stays folded; on the map, with a
  player chip on, more names over faded dots.
- **Turn order balance:**
  - With balance on, the start screen's pills at 3–6 players; at 6 they read "4th · scry 1", "5th · scry 2", "6th · 1 mana".
  - At 5 and 6 players both scry buttons show, each goes on its own; "Scry 2" fits in its tile's corner. Tap them with several fingers.
  - Settings, the fold "How turn order balance works": the table and the footnote.
  - Settings with Two-Headed Giant chosen: starting life 60, commander damage "Team total" / "Per player". In a game, damage on one
    teammate shows in the other's window.
  - Start a game on the old version, update the app mid-game: the game is still there.
- **From the architecture pass:**
  - Android back: press back, then back again without touching the screen; and back, wait 3 s, back. Does the app close without
    "Press back again to exit"? Also during a game.
  - iPhone: Settings, "Send a file" with a group that has some games: does the share menu open, or does it download?
  - iPhone: type a commander with an apostrophe in Atlas's search (the iPhone types a curly one): is the deck still found?
- **Table rules (a-2):**
  - A duel where the second player goes out on their own turn: the end screen shows that turn, not one more. Same for a 2HG team
    conceding on its own turn.
  - At 3 life take 5 commander damage, add 1, then correct the 5 away: life reads 4.
  - Fairphone: the installed app and a Brave tab at atlas.n62.dev open at once. Change life in one, switch: the other shows it. Done in
    one: the other goes back to the start and saves no second game. Also after one window sat in the background for a few minutes.
  - The screen stays on through a whole game.
- **Holds (a-3):** hold + on one tile while someone else opens their player window or the menu, then lift: life stops (iPhone
  especially). Hold + and switch apps: it stops. Holding still counts in fives and stops on lifting.
- **Atlas:** a deck link pasted as "HTTPS://…" saves.
- **Sharing sends only what's missing (fb-4),** both phones updated, same Wi-Fi:
  - Add a deck offline on one; change a different field of the same guest deck on each. After connecting both show the same.
  - With a game running on one phone, open the app on the other: the game doesn't stutter.
  - Leave the group on one phone and join again: it gets everything.
- **Data rules (a-1),** two phones:
  - First, on phones with older test data: "That's not me", then pick your name again (old players count as not using the app).
  - A wrong tap: A picks Wren; B, before they share, picks Wren too. Share, then "That's not me" on B: Wren's decks stay locked on B.
    Pick Wren again on B: it says "already uses another phone"; "That's not me" again unlocks nothing.
  - Give one of your decks to a guest on A, share. On B pick the guest and edit the deck; edit it on A too, share: B's edit wins.
  - Leaving: with decks on the phone, the dialog suggests sending a file first. Installed app and a tab open, a game in one: the
    other's Settings says you can leave once the game is over.
- **Cleanup (a-4):**
  - Choose who goes first on the start screen and start: Undo is greyed out ("Nothing has happened yet").
  - Set your own starting life (e.g. 60 in free-for-all), switch to Two-Headed Giant and back: it stays 60. Type 0: it becomes 1.
  - At 5 life with 16 commander damage from one commander, add 5 more: "Out?" says "21 commander damage", and the end screen
    prefills commander damage.
  - Deck form: a "Partner—Survivors" commander (Abby) or a Friends forever one offers only its own kind as second commander.
  - After a push that changes only docs, no "A new version is available".
- **New look (fb-3),** Fairphone and iPhone:
  - Home: tap each portal, its orb flies to the bottom and becomes the way back; tap it, it flies home. The halo shows only once the
    orb rests. iPhone: the way back sits above the home indicator. Press the Battlefield core: a soft inner glow.
  - Scroll Atlas, Settings and the deck form to the end: the last row ends above the orb; a focused field doesn't hide under it.
  - New game: the type orbs' places, the chosen one grows; tap it again: it goes into the core and the start screen opens out of it.
  - Table, 2–6 players and Two-Headed Giant: orbs, bars and the blue mark on every turn (slim bar at 5 and 6: corners). Tap the orbs
    while other fingers rest on the tiles: no turn ends. Planechase orb on and off.
  - AMOLED: the orbs come back only after the first tap. Reduce motion: nothing turns or flies.
- **Chronicle ranking (7b):**
  - Switch Players and Decks; tap the chips with several fingers at once.
  - Tap a deck, come back with the page's Back, Android's back button and the iPhone's swipe back: Chronicle, with the same choice.
  - Your own row and your decks are marked once "Who are you?" is answered. Year chips appear only with games from two years.
  - With the file made from the real backup (moving-day test): Players, "All tables": each "X of Y" equals the old page's wins and
    games minus draws they were in; the same under Decks for each owner's own decks. Places and percentages are new.
- **Player page (7c):**
  - Chronicle → tap a player: total and place, table sizes, own and borrowed decks, Against; compare with the old page using the
    moved data (Against leaves draws out, like the ranking).
  - Tap an opponent in Against, then back page by page (Android's button, iPhone swipe) to the ranking: the chips are as you left them.
  - On a player page tap a deck: back from Atlas returns to the player page.
  - Press two player rows, and two Against rows, with several fingers at once: only one page opens.
- **Games (7d),** with the moved data:
  - Chronicle → Games: a game after midnight is under the evening before; the wins per night are right.
  - Open a game on a few nights: a live game shows places, the turn and the way out; an old-page game players and decks, winners first.
  - Add or change a winning move with its type, and a note: it appears on the other phone over the same Wi-Fi.
  - On a game's page tap a player and a deck; back (Android's button, iPhone swipe) goes up one screen at a time, ending at the list
    with its night still open. Tap night and game lines with two fingers at once.
- **Group name (g-1),** two phones:
  - On a phone with no group: Settings, the group's name, Next, Back (the name is still there), Next, your name, Start. "<name> is
    ready" appears; Add your decks opens the new-deck form; Invite the others shows the key and QR code; home shows the name.
  - Join on the second phone: the name appears in Settings and at home once the data has arrived. Rename there: the first phone
    shows it after the next exchange. Android back in the second step leaves Settings; the start begins again at the name.
- **Deleted decks (8a):**
  - Delete a deck; find it under "Deleted decks" at the end of Atlas's list, open it, Restore: it's back, and adding the same deck
    again warns about it. Delete it again, then Delete for good: first "Keep it", then confirm. It leaves the fold; its games still
    count in Chronicle.
  - On a phone whose owner uses the app, another player's deleted deck shows no buttons.
  - Two phones: delete a guest's deck, share. B in airplane mode restores it; A deletes it for good. Share either way: deleted for
    good on both. Open an older backup file afterwards: the deck doesn't come back.
  - Press Restore and Delete for good with two fingers at once.
- **Morning answers (fb-5):**
  - Settings → Credits: the "About" paragraph with Wizards' wording; the "Fan Content Policy" link opens.
  - "Art from Scryfall. ™ & © Wizards of the Coast" at the foot of Atlas's list, under the map's card, and under Chronicle → Decks.
  - Open the new-game window from home and close it with the way back: the type orbs fade quickly while moving down with the device
    (et-6; they used to fly back in). Tap a portal right away; try once with Reduce motion on (nothing moves).
  - A deleted deck's page: Restore asks "Restore this deck?"; Cancel, then Restore. Also press Restore and Cancel with two fingers.
  - Start one game with Planechase on and one with it off; tap the table's Planechase orb in each: dimmed, says which, no switch.
- **Split files (s-1),** nothing should look or behave differently:
  - Home's core glows while held, and shows "New game" with the type's line while choosing.
  - Android's "Press back again to exit", at home and during a game.
  - The message after adding or saving a deck in Atlas.
  - At the table: turn order balance, Scry and mana buttons.

## Norman's findings, walkthrough 2026-12-17 (Fairphone)

- **Bug, fixed in c329f6b:** a tap on the way back hops, the screen flickers, and it stays in the area (every area). The fan works.
  Cause: the browser's click after the tap landed on the portal flying home under the finger. Try on both phones once pushed:
  one tap on the orb from Atlas, Chronicle and Settings (also high on the orb, near "Last game") goes home and stays; the fan and
  Android back as before; in a game Menu, "Discard game", "Discard": the start screen with no player list open; Menu, "End game",
  a winner, the end screen, "Start over"; several fingers on the table still count once each.
- **Two-Headed Giant:** the blue halo that marks the team's turn should be about twice as big (or more), so it covers more of the two
  players it points to.
- Fine: home portals, switching areas by the fan; the new-game window, type orbs flying back, Undo greyed, starting life, Planechase orb.
- Table: ending the turn with the big orb while a finger holds a player's life works; Norman finds that fine as it is. The rest of
  the table round fine.
- Settings round fine (fan notice and link, room above the orb, group name, Reduce motion). Atlas and Chronicle skipped for now.
- **Bug, also on the iPhone:** the way back's tap (fixed in c329f6b, see above).
- **AMOLED table:** after the turn passes (or a tap on the orbs) the orbs' grey bars show, but the middle blue orb doesn't (the design
  leaves the turn mark out in AMOLED), and bars around an empty middle look bad. Norman: show the middle blue orb too, briefly, with
  the bars and orbs; then everything fades together and only the "End turn" text stays. A tap on the orbs shows everything briefly too.
- iPhone round otherwise not reported on in detail.
- **Table look (fb-6),** once pushed, both phones:
  - Two-Headed Giant: the blue halo covers most of both tiles of the team whose turn it is; their life stays easy to read; it moves
    to the other team after "End turn".
  - AMOLED, 4 players and 5 or 6: after "End turn" the blue middle orb shows with the small orbs and their bars; about 5 s later they
    fade together and only the blue "End turn" words stay. A tap on a hidden orb brings everything back without opening it; a second
    tap opens it. Ending the turn while another finger holds a life total still works.
- **AMOLED ring (e0f6f3d),** both phones, AMOLED on: end a turn with 4 players: the orb, its grey ring, the blue arc and the light on
  the next player come at once and fade together after about 5 s, leaving "End turn". Tap the menu orb while asleep: everything
  comes back, the menu doesn't open. Two-Headed Giant: the light on both teammates, out with the rest. 5 or 6 players: the slim
  bar's ring and mark the same. Reduce motion: gone after 5 s without a fade. Change life with several fingers while it shows.
- **running-game split (s-2),** short: a game with several fingers on life, end a turn and undo; end the game, "Back to game", Done;
  reload during a game.
- **One message part (s-3),** short, nothing should look different: save a deck in Atlas, "Saved" or "Added …" low on the screen for
  about 2.6 s; on a game's page save the winning move or the note, "Saved" above the way back.
- **Less text (tx-1),** both phones; say what to put back. Every screen has less text (Home, start screen, table menu, player window,
  end screen, Atlas, Chronicle, Settings). Tap each "?": the new-game window (turn order balance), a player's window (also from a top or
  side seat, and while another finger is on the table), deck style, Settings Display, turn order balance, sharing by file. Each panel
  closes with Back and with a tap beside it. The "1st" pill and the "same as last game" icon on the start screen; the menu without its
  small lines; the spacing of Settings headings with a "?".
- **Menu Back (et-1),** both phones (iPhone with swipe back): in a game, Menu, "End game", Back: the menu list; Back again: the table.
  The same from "Discard game" and "Start over". The X and a tap beside the menu still close it at once from a question.
- **End turn, one press one pass (et-3),** both phones: two thumbs on End turn at once: one pass; a fast double tap: one pass; pass,
  wait a second, pass again: two passes; tap life with several fingers while someone presses End turn: each life changes once.
- **Older browsers (et-2):** nothing on new phones; if a friend has an older phone (Chrome 111–118, iOS 16.4–17.3), share over Wi-Fi.
- **Nothing under the orb (et-4),** both phones: Atlas, "+ Deck", a short form: the form stops above the orb, "Add the deck" fully above
  it when scrolled; change a deck, scroll down, "Delete this deck": the question shows with both buttons; "Saved" and "Added …" readable
  above the orb; a game's page, add the winning move or the note: Save and Cancel above the orb; a tap just beside the orb's disc
  doesn't go home. Norman: is the form stopping at an invisible line above the orb all right? Should Settings end above it too?
- **Back twice (et-5),** Fairphone (iPhone swipe back as before): Settings, Back, Back: home, then "Press back again to exit"; a game's
  page in Chronicle, Back, Back: the list, then home; a game's page, "Add" a winning move, Back (keyboard), Back: the card closes, the
  page stays. Also Rename, "Delete this deck?", Restore and the end screen's "Change result": Back closes them first.
- **Type orbs fade (et-6),** both phones: home, tap the Battlefield core, then Back or the way back: the type orbs fade in about 0.2 s
  while moving down with the device; Atlas, Chronicle and Settings come out at the same time; nothing hangs in the air, crosses a portal
  or seems to vanish and come back; tapping Atlas right away opens it; with Reduce motion everything changes at once.
- **"That's me" (data-1 fix),** before moving day, two phones: phone A in a test group as you; phone B joins with the key and A's file,
  taps your name, "That's me": "You are …" shows, no "Couldn't save". (Every "That's me" for a name used on another phone failed before.)
- **Landscape (et-7),** both phones: sideways on home: title with the group name, the device and the last game side by side; Atlas,
  Chronicle and Settings with labels visible (Chronicle and Settings now stand beside the device; say if you prefer the portrait angles);
  tap each. Tap the Battlefield core: window right, device with type orbs left, big enough; choose Duel, then Two-Headed Giant; "To the
  table" works. Close with the way back: the orbs fade riding along, the fan works. Back to portrait: as before.
- **Start over and Discard (et-8),** both phones: in a game, Menu, "Start over": "Keep playing" is the blue main button, "Start over"
  grey with red text; tap Keep playing: the menu. Choose a starter (and the second player counterclockwise), count some life, Menu,
  Start over: turn 1, starting life, the same player starts the same way round, no "Who starts?". Menu, "Discard game": "Keep playing"
  highlighted. Norman: on the end screen, "Back to game" drops a winning move already typed without asking; should it ask?
- **Defaults (et-9),** both phones: seat a few players, Settings: Players 6, life 30; back in Battlefield the seated table stays; "Clear
  table": 6 seats, 30 life, no reload. With "Start on the last table" off, finish a game: the start screen is empty with 6 seats and 30
  life. (Switching "Start on the last table" off keeps a last table already shown; Norman: leave as is.)
- **Portals evenly round (et-10),** both phones, standing: Atlas, Chronicle and Settings at 120° round the device, nothing cut off,
  "Battlefield" clear of the core's rim; on the smaller phone the device is a bit smaller than before (about 15 % at 360 wide). Tap
  Battlefield: the three game types come out where the portals stand. Sideways as before ("Battlefield" a little larger on big phones).
  The table's End turn orb unchanged.
- **Back to game keeps the text (et-11),** both phones: end a game, type a winning move, pick a type, write a description, "Back to
  game", end again: all three still there; Menu, Start over, end again: empty. (Kept only while the app is open; Norman: no reload.)
- **Tap areas 48 px (et-12),** both phones: a game with 4 and with 6 players: the strip's small round buttons, a window's Close and
  "Turn to another side", the menu and its questions, the end screen's chips and -/+ are easy to hit and look as before; life taps right
  next to the orbs and scry/mana land on the right seat, also with several fingers. Settings: choice rows a little further apart
  ("Type of game" a little taller). (Norman: the 5-6-player middle row stays a bit smaller.)
- **Large text, the rest (et-17),** both phones, Chrome zoom. 150 %: Atlas list, the map with nothing chosen ("Tap a dot" under the
  map; Norman: keep) and after a tap, a deck's page, its form, the style screen; Settings and the turn-order "?"; a player's page in
  Chronicle and the games list with a night open; home: nothing cut or overlapping. 200 %: everything readable and reachable; home
  shows the whole device smaller (Norman: shrink to fit); Chronicle's switch "Players" / "Decks Games" on two lines (keep). 100 %: as
  before, except "Type of game" on one line and the link hint "Moxfield, Archidekt …" (keep).
- **Connection log (et-18),** both phones: Settings, under sharing over the same Wi-Fi, "Connection log": Clear, search for phones, Copy,
  paste into a note: a start line with a 7-character build (not `local`), relays `open`, `ice … connected, pair …`, the other phone
  joining, the counts; no names, no key, no addresses. Copy after each test (it keeps the newest 500 lines).
- **Settings as topic pages (et-19),** both phones: Settings shows Groups, Battlefield, Display, About. Groups › your group: the name
  with Rename, "Alias: Norman" with Change (Change shows "Pick your alias", the names and "+ New alias"; pick yourself again),
  Invite (Show the key, the QR code), Share (Same Wi-Fi with the connection log, By file), Leave at the end. Back goes one level at a
  time (Android's button, the iPhone swipe, "‹ Settings"/"‹ Groups" at the top); a "?" closes alone. About: the build matches the
  commit. On a phone with no group, a QR link and Battlefield's "Open Settings" land on Groups. Open questions: "‹ Settings" or
  "‹ Back"? Anything besides the name on the Groups row? Is "Change" fine for the alias?
- **Settings details (et-20),** both phones: Invite: Show the key: the QR code centred in its white card, the other phone's camera
  scans it; hold the key: "Copied.", no text selection or menu; a short tap copies too; scrolling from the key doesn't; paste in a note.
  Every Settings page looks of one piece. Display: "Home navigation", "Burn-in protection" and its "?" read clearly; with it on,
  Commander art greyed (shown off) with "Turn off burn-in protection to show art."; off again brings back what you had. Battlefield:
  "Type of game ›" opens the list, a tap picks and goes back; Turn order balance's switch in line with the others. The first-start
  question reads "Protect this screen from burn-in?". (Norman: keep "‹ Settings"/"‹ Groups", "Change", the name alone on the Groups
  row, Show/Hide the key, art shown off while protected.) **Holding the key copies it, and "Connected to 1 phone" on both over the hotspot: passed 2026-12-17** (Norman).
- **iPhone back swipe (et-24),** iPhone, Safari tab and home-screen app: Battlefield → Discard → home → Chronicle, swipe back slowly: the
  picture under the finger is home, you land on home. A deck's page, its form, Settings › Groups › the group: each swipe shows the
  screen before. A "?" open: the swipe shows the page without it. At home two swipes leave. Known: right after the very first start the
  first swipe at home can still show the burn-in question once; from the start table the swipe can show an old picture of the window in
  between. Android: unchanged. **Passed 2026-12-17 on the iPhone** (Norman: "ios back swipe works perfectly").

## Tonight: the hotspot, before the trial move (2026-12-17)

Tomorrow's trial move runs over Norman's hotspot. Known: with Brave providing the hotspot it worked 10 of 10 when Brave started after the
hotspot and failed 0 of 10 when Brave was already open; an iPhone was never tested. The provider's mobile data must be on (the phones
find each other through the internet). For each test: Clear the log on both phones first, wait up to 30 s after "search", then Copy
both logs into a note named after the test (e.g. "2a Fairphone" and "2a iPhone") and pass them on.
Where the log is: Settings, under "Share over the same Wi-Fi"; once et-19 is live (About shows a newer build), Settings › Groups ›
your group › Share › Same Wi-Fi.

1. **iPhone provides, Fairphone is the guest.** a) The app already open on both, then the hotspot on, Fairphone joins it, search.
   b) Close the app/browser completely on both (Brave: force stop), hotspot on, Fairphone joins, then open the app, search.
2. **Fairphone provides, iPhone is the guest.** a) and b) the same way.
3. If any a) failed: on the phone that provides the hotspot, Settings, "Scan QR code" once (allow the camera, then Back), search again.
4. **Two guests of one hotspot** (the most important for tomorrow: friends' phones as guests of Norman's): Jelly Star and one of the
   others both join the third's hotspot; do the two guests connect to each other?
5. **The fallback:** with everyone on the hotspot, "Send a file" from one phone and "Open a file" on the other: same data afterwards.
- **Home's look (et-22),** both phones: home at rest and while choosing a game: the grey sockets under the orbs, beams that stay while
  choosing (fade only where places differ, sideways); the three dashed orbits turning very slowly (once in 10-18 minutes), the dark
  vignette in the corners; still with Reduce motion, black and paused with burn-in protection. "Deck Atlas" in Philosopher (no jump
  when it loads). The ring's groove and 8 ticks with 4, 6 players and Two-Headed Giant (all blue lights). Settings on top, Chronicle
  left, Atlas right, sideways too; the way back's fan: Chronicle, Settings, Battlefield, Atlas. The motion of portals, type orbs, the
  fan, the start screen opening and the table's turn mark (E3, 2-8 % settle). Ten quick taps on the title roll the credits; a tap or
  Back closes. iPhone: quick taps on the title don't zoom the page. Smooth on the Fairphone (home at rest costs ~1 ms/s now, was 55).
- **Home doesn't scroll (et-27),** Fairphone (Brave): swipe up and down on home: nothing moves; Chrome/Brave zoom 200 %: open each orb,
  each opens at its top, the way back at the bottom. iPhone: home and areas as before, the way back above the home indicator, typing in
  a deck field with the keyboard open as before.
- **The group page (et-26),** both phones: Settings shows your group first ("Alias: …", phones connected); one tap opens it, Back returns.
  Pencils rename the group and change the alias; the alias list: tap a name, "That's me"; Cancel leaves it. Invite · Show the key: hold
  or tap the key → "Copied." for 2 s, no Copy button. Local network "?" (hotspot hint), Searching… → Connected. By file: Send names the
  file after the group; Open shows its result right under the buttons. Connection log: one Send. Leave (red): the dialog wants the name
  letter for letter (a capitals variant is refused), **then Cancel**. Nothing under the way-back orb.

- **Merging duplicates (et-30),** both phones, a test group only (not the real one): before they connect, add a guest "Tobin" on each
  phone and play a game with him on one; connect. Chronicle says "Two players are called Tobin." with Check and Close, and asks Keep
  mentioning / Don't mention again. Check → the two side by side → "Merge for good": the other phone shows one Tobin with all games.
  Two players who sat in the same game are greyed "Played together". Atlas › a deck › Change the deck › "Merge with another deck"
  (same commander only). Settings › Display › "Mention possible duplicates". "Already in the list" offers "Seat Tobin" in Battlefield.
- **Keeping the data (et-31),** each phone (Fairphone Brave, iPhone installed app, Jelly Star Firefox if at hand): Settings › About shows
  one storage line ("This phone keeps the data." or the hint to install). Firefox may ask once after a game or a file, never twice.
  Updating still works: after the next deploy, Update shows and About › Build shows the new commit (the iPhone above all: the offline
  copy is now checked file by file; if this failed the phone would stay on the old version, data unharmed). Fairphone with the installed
  app and a Brave tab: Update in one, the other offers Update too; a Display change in one shows in the other.
- **Planechase (et-29),** a 4-player game with Planechase on, online: the Planechase orb opens the window facing the active player; Roll
  twice ("costs 2"); Planeswalk, then "Back to …"; "Read the card", a tap beside it back to the text (the window keeps its size); arrows
  turn it; End turn and reopen: Roll is free again; the plane's name under End turn. Settings › Battlefield › Planechase › Download
  planes; then a game with Wi-Fi off. 3 or 5 players: the end seat's window.
- **Several groups (et-28),** both phones, after Update: the real group is all there (home's name, Settings one row "Alias: …", Atlas,
  Chronicle, Last table as before). On one phone: Settings › "+" › Start a new group "Test pod", your name, Start; switch back and forth
  (the other row's "Switch"): each group only its own decks and games; home's name opens the list with two groups. The other phone stays
  in the real group only; sharing over the same Wi-Fi still works there. Leave "Test pod" (typed name): back to the real group,
  untouched on both. During a game: the "+" is hidden, other groups say "After the game".
- **Zoom leftovers (et-32),** Fairphone at Chrome's zoom 200 %, then 150 %: 6 and 4 players: every side tile shows its name (two
  letters at least), life clear of the small field, − and + visible beside it; several fingers on them. The start screen after a game:
  names readable at 200 %; at 150 % with 6 players none under "first?". A player window at 150 %: "Experience", "Monarch" whole; at
  200 % its edge fades and a finger sliding on a button scrolls. iPhone: the start screen after a game has no empty grey box per seat.
- **Polish, first round (et-34),** Fairphone and iPhone: one soft blue everywhere (Settings' switches and chips, "‹ Settings", the
  New version bar, dialogs' main button), readable in daylight. Airplane mode: Atlas and Chronicle › Decks show lettered squares in the
  style colours; a deck's page has no grey block. A test phone without a group: Battlefield, Atlas, Chronicle show one "No group yet"
  card; Open Settings lands with the "+" in view. Join a group / Start a new group with the keyboard open. The duplicates notice's switch.
- **Norman's table feedback (et-33),** Fairphone and iPhone: Urabrask (double-faced) shows its front art in Atlas and on its tile, alone
  and as a partner. Home's rings stand at the same angle on both phones, after a reload, coming back home and waking the phone. Tapping
  a turn-order "1 mana", scry, or the player window's X over another tile lights nothing; holding − or + lights its half, sliding off
  ends it. The faint sun/moon behind End turn (dimmer in AMOLED). The turn mark covers exactly the active tile's quarter with 4 players
  (other sizes: the tile's angle). − and + in the middle of each half; several fingers at once; at 150/200 % with turn-order balance
  clear of scry and mana.
- **Several groups, hardened (et-35),** Fairphone (iPhone: the join link and the focus): tap Start in "Start a new group" fast several
  times: one group only. A join link with one wrong character: Join opens with "Key incomplete or mistyped". Scan another group's QR with
  the camera while the app is open: the old tab follows the new group (the other phone's old group shows "None found"). Leave and rejoin
  a group: your own old alias isn't "on 1 other phone". "Start a new group": the keyboard comes up. Switching groups: the rows don't
  blink. With "New version" showing, the bar sits above the orb. The joining page says "The other phone must have this group open."
- **Polish, second round (et-36),** Fairphone and iPhone: a 4-player game with ~15 changes, open the menu: the log beside the buttons,
  scrolling, fading at its end. A partner deck's player window: one Tax cell with two halves, each counting on its own, "I win" next to
  K.O.; both halves with two fingers at once. Delete a deck, Restore, Delete for good, a merge, Leave, Discard: the blue Keep/Cancel
  always first; a quick tap on it loses nothing.
- **Small leftovers (et-37),** Fairphone at Chrome's 200 %: 3 and 5 players: the bottom player's name, "starts" and life don't touch;
  choosing who goes first: the arrow beside "40 life"; a duel's player window: Close round. Any phone, life at 120: − and + clear of
  it. Sideways: Settings and the group page use the full height, Leave reachable by scrolling. Merge on a player's page and tap twice
  quickly: you land on the kept player's page, no deck opens. iPhone: a sideways player window shows "Experience" whole; partners' Tax
  reads as one cell with two halves.
- **Tester round 2's fixes (et-38),** Fairphone at 150 % and 200 %: 6 players, 120 life, Planechase on, turn order balance: the eye and
  mana buttons beside the totals without covering names, the bar's words inside the bar. 5 players with a long plane name ("Stronghold
  Furnace"): one line inside the slim bar, the turn mark's ends soft. A duel at 200 % with a plane: the name ends in "…" inside the
  circle. iPhone: 5 or 6 players before anyone starts: "Who starts?" fits the bar. A merge's pick list: a locked player says "Only on
  X's phone". Commander art on at 150 %: the artist's line between − and +.
- **Polish extras (et-39),** Fairphone and iPhone: Atlas with 6 players: the player chips fade at the right edge, at both while scrolled,
  at the left at the end; Chronicle › Decks: "Thrasios + Tymna" on two lines, the table-size chips fade where cut. A K.O. on a long side:
  "Still in" last in the row of four (one row on the iPhone too?). Planechase on a long side and standing (a duel): a short plane leaves the
  window its size with the text's box short; Read the card, Planeswalk and the die together; Read the card fills the same window. Merge a
  deck without a short name: "Merge Yuriko".
- **Chronicle, Norman's test (et-42),** Fairphone and iPhone: "42 games · 9 nights" on the title's line, also at 200 %; the "?" above the
  ranking opens three sentences, closes with back. Decks with "Table of 4": "Other · N" folded, opened it shows the grey line and the
  pictures at the row's left; ranked pictures in one column; open "Other", tap a deck, back: still open. Your own row blue, no "you".
  Games: › on each night, ⌄ on the open one; its games indented with faint L lines (visible but quiet in daylight, and in AMOLED?), no
  box. iPhone: "Other" shows no extra triangle beside the word.
- **Table orbs (et-43),** Fairphone and iPhone: the four orbs round End turn stand still, each turned differently; a tap spins that
  one for about a second and it stops at a new angle, while the menu opens (or Planechase, "Dice: later") as quickly as before; two
  fingers on one orb do it once. With Reduce motion no spin. End turn: light at the top inside, shade at the bottom, a light blue ring
  round it (grey with "Who starts?"), also the slim bar with 5 and 6. Is the blue turn mark on that ring still easy to see?
- **Home device and title (Norman, 2026-12-18),** Fairphone and iPhone: the device's outer band has one thin 8-point star with hollow
  sides instead of the 8 ticks, turning with the rings; seat lights over it while a game is chosen cut it cleanly. "Deck Atlas" in STIX Two
  Math (regular, lighter than before), also in the credits roll (ten taps); no jump while it loads; Settings › About credits STIX Two Math.
- **Planechase, Norman's test (et-46),** Fairphone (Brave) and iPhone: the die and Planeswalk the same size, "Roll · free" / "costs 2"
  whole, standing (a duel) and on a long side (4 players), also on a 360 px phone and at Chrome's 150 %; "Show card" a blue link under the
  text, opens the picture, a tap on it goes back; a tap on the table beside the window closes it and changes no life total, also with a
  quick or slightly moving finger.
- **Norman's test of Atlas (et-40),** Fairphone (Brave) and iPhone: + Deck: your name and the switch right of "New deck"; the list
  under it, pick someone, tap beside it, Back closes only the list; "+ Someone new" and a name that exists ("Pick …" then Add works).
  The brackets are round. A description of a few lines grows the field; the deck's page shows it under the owner line. Change the deck
  opens from the pen; "Deck list ↗" ends the owner line and opens the list. The style: grey "35 left" until all are given, then blue
  "Set"; the undo arrow clears at once and Back leaves the deck without a style. On the FP6 (Brave's bars): does New deck fit without
  scrolling? Where a page scrolls (Change the deck, a long deck page), Back and the title stay at the top and Save at the bottom, clear
  of the orb. Chrome's 200 %: the pages scroll whole (sticky only from 440 px high), is that fine? The map tab: the greyed example card,
  "Select" for close dots, "9 decks" beside "Atlas". The list: "Other" at the end, "No decks match" for a search that finds nothing.
- **Swipe in Chronicle (et-48),** Fairphone and iPhone: on Players swipe left: the list follows the finger, Decks slides in and the switch
  shows Decks; again to Games, then back right to Players. Swipe right on Players and left on Games: it gives a little and snaps back. A
  short slow move snaps back, a quick flick goes on. Scroll Decks down, swipe to Games and back: Decks is where you left it. Scroll a long
  list up and down with a slightly crooked finger: it never switches. Two fingers across the list: nothing switches, no page opens. A
  swipe that starts on a row or the "?" opens nothing; taps still work right after. Start a swipe away from the screen's edge (Android's
  back gesture and Safari's take the edge). With Reduce motion on: a swipe switches without sliding. Does it feel like a photo gallery?
- **One design kit (et-44),** Fairphone (Brave) and iPhone: buttons everywhere 48 px with rounded corners, the main one blue with dark
  words, Delete / Leave / Delete for good dark red and filled; "+ Deck" (Atlas) and "+ Group" (Settings) blue pills at the top right. Every
  inner page (a deck, New deck, Change the deck, the style, a game, a player, each Settings page) starts with blue "‹ Back" (New deck and
  Change the deck: "Cancel") and the title on one line; where a page scrolls (a long player page, the group's page with the key) Back stays
  at the top. Chips are round, grey, blue when chosen; brackets and Players 3 to 6 circles. Chronicle: no "All tables" / "All years"; tap
  "Table of 4", tap it again: back to all. Scroll the Decks ranking: the title and Players | Decks | Games stay. In "Other" the pictures
  line up with the ranked ones. "Other", "Deleted decks" and the nights show › closed, ⌄ open. Battlefield: the New game window says
  "Enter"; on the seating screen "‹ Back" opens the New game window again, the orb still goes home; no Back on the running table. At
  Chrome's 200 % the seating screen scrolls a little: still usable? The search's × clears it. Does anything look out of place, or too big?
- **Delete for good, only your own (et-49),** Fairphone and iPhone: delete one of your own decks, open it under "Deleted decks": Restore
  and the red "Delete for good" side by side, as before. Delete a guest's deck (someone who doesn't use the app): its page has only
  Restore, full width, and under it "Only <name> can delete it for good." in grey. Does that line read clearly, or does it puzzle?
  Restore still asks first and works. Someone else who uses the app: their deleted deck shows no buttons, as before.
