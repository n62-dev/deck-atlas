# Work packages

Briefs for a coordinator that gives one package at a time to an agent, in the order below. [PLAN.md](PLAN.md) stays the place where a
step is ticked; this file only holds what an agent needs to start. Delete a package here once its step is ticked in the plan.

Written 2026-12-16. Steps 6 and 7 were split with Norman by their design sessions (6a to 6f, 7a to 7e in the plan); the briefs here add
what an agent needs to know for each part.

## For the coordinator

- **One package at a time, in order.** Before spawning, check that the packages it needs are ticked in `PLAN.md`, and run `git status`: if
  another session has uncommitted changes in files the package touches, wait or ask Norman.
- **Norman is not in the agent's conversation.** Ask him the package's "Ask Norman first" questions *before* spawning, and put the answers
  into the brief. An agent that meets a decision that is his stops and reports it; it doesn't guess.
- **Prompt** = "Every brief starts with" below + for steps 6 and 7 "what every part's brief adds" + the package's brief + Norman's answers.
- **After each package:** read the report and `git show --stat` of its commits, check that it committed only its own files, and run
  `npm test` once more. Then ask Norman before pushing. After a push, `git fetch` first and look at what else would go along; after it, check CI
  with `gh run list -R n62-dev/deck-atlas` (the iPhone tests only run there).
- **Phone checks** can't be done by agents. A part is ticked when it is built and tested in Chromium, with "left: Norman tries it on a phone",
  as 5c to 5f were. Collect what Norman should try from each report and give it to him as one list.

### Every brief starts with

```text
Read CLAUDE.md, then PLAN.md from "Start here". You do one work package, described below. Norman is not
in this conversation: if a decision is his and isn't answered below or in the docs, stop and report the
question instead of guessing.

Before you start, run git status and git log. Several sessions work in this folder. If another session
has uncommitted changes in a file you need, stop and report it. Never commit them.

Keep it simple (KISS), and keep the folder rules in PLAN.md. Touch has broken before: keep
src/features/battlefield/press.test.ts and e2e/touch.spec.ts passing, and test anything you press with
several fingers at once. The iPhone (WebKit) tests can't start on this computer; CI runs them.

Before committing: npm test, npm run check, npm run build. Commit only the files you changed, by name
(git commit -- <files>). Never push. Write what was decided while building into the design doc the
package names. Tick your part in PLAN.md when its "done" is met, with "left: Norman tries it on a phone"
where a phone is needed.

End with a short report: commits, what you decided while building, numbers asked for, what Norman
should try on the Fairphone (Android) and the iPhone, and open questions.
```

## Order

| # | Package | Needs | Ask Norman first |
|---|---|---|---|
| 1 | [A. Back button](#a-back-button) | nothing open | yes |
| 2 | [5g-1. Atlas device as home](#5g-1-atlas-device-as-home-and-the-window-for-a-new-game) | A | no |
| 3 | [5g-2. OLED question and AMOLED mode](#5g-2-oled-question-and-amoled-mode) | 5g-1 | yes |
| 4 | [5g-3. Commander art on the tiles](#5g-3-commander-art-on-the-tiles) | 5g-2 | yes |
| – | Norman: the first game night, which is step 5's "done" | 5g-3 or earlier | |
| 5 | [6a. Deck list](#6a-deck-list) | 5g-1 (Atlas is reached through the device) | no |
| 6 | [6b. Deck page](#6b-deck-page) | 6a | no |
| 7 | [6c. Adding and changing a deck](#6c-adding-and-changing-a-deck) | 6b, 5g-3 | no |
| 8 | [6d. Entering the style](#6d-entering-the-style) | 6c | no |
| 9 | [6e. Triangle map](#6e-triangle-map) | 6d (geometry in `core`) | no |
| 10 | [6f. Commander art in Atlas](#6f-commander-art-in-atlas) | 6e, 5g-3 | no |
| 11 | [7a. Ranking rules](#7a-ranking-rules) | nothing; may run beside any package | yes |
| 12 | [7b. Ranking](#7b-ranking) | 7a, 5g-1, and 6b for the link to a deck page | no |
| 13 | [7c. Player page](#7c-player-page) | 7b | no |
| 14 | [7d. Games](#7d-games) | 7c | no |
| 15 | 7e. How games are won | live games | yes, he decides what it shows; then a brief like 7d's |
| 16 | [Step 8](#step-8-moving-in) | 6 and 7 | yes, it isn't designed |

Atlas (6) and Chronicle (7b to 7d) touch different folders and could run side by side, but both change `src/App.svelte` for their inner
screens and the back button. One at a time is safer.

## A. Back button

Plan: "Back button (before 5g)". Touches `src/ui`, `src/App.svelte`, Battlefield's end screen, e2e.

Ask Norman first: on the end screen, does back do what "Back to game" does? (Recommended: yes; that is what the brief says.)

```text
Implement the plan step "Back button (before 5g)".

Goal: Android's back button must never leave the app by accident.
- A dialog or overlay is open: back closes it. Overlay.svelte already does this through
  src/ui/close-on-back.ts (CloseWatcher). Keep that, and don't add history entries for overlays. The QR
  scanner (src/features/settings/Scanner.svelte) is an overlay too: closing it with back must also turn
  the camera off; e2e/qr-code.spec.ts must keep passing.
- Inside an area, on a screen above its first one: back goes back one screen. Today that is only
  Battlefield's end screen, where back does what "Back to game" does. Atlas and Chronicle have no inner
  screens yet (deck pages come in step 6), so build nothing for them.
- In an area that is not home (Atlas, Chronicle, Settings): back goes home.
- At home, also during a running game: the first press shows "Press back again to exit". A second press
  within about 2 seconds leaves the app. After that the message goes away and the next press shows it again.
- "Home" is the first screen: today the Battlefield tab, after 5g the atlas device. The module only asks
  "am I at home?", so 5g needs no change to it.

How:
- One small module in src/ui next to close-on-back.ts, with a small test file.
- Keep a guard entry on top of the browser history (history.pushState). On popstate, work out what back
  means, then push the guard again. Only the "press back again" case lets the second press through.
- Chrome skips history entries that were added without a tap (its history manipulation intervention).
  Push the guard after the first tap (pointerdown), not at startup.
- The guard uses the address without its hash. The QR join link (#join=...) holds the group key, and
  openedToJoin() in src/features/settings/join-link.ts removes it on purpose; it must never come back
  into the history.
- In src/App.svelte, where the area is chosen, keep the guard in step with the area the user is on.
- The message is a short toast: easy to see, not blocking, never over the life counter's buttons, and it
  respects reduce motion.
- iPhone has no back button, but Safari's swipe back goes through popstate too: nothing may break there.

Tests: e2e with simulated back presses (page.goBack(), popstate) for each level above, including a running
game and the end screen, and back with several fingers down on the life counter.

Write what back does at each level into the plan step's text when you tick it. Say in your report that
Norman still has to try it on an Android phone, because Chrome's behaviour can't be fully tested here.
```

## 5g-1. Atlas device as home, and the window for a new game

Plan: 5g, part 1. Touches `src/App.svelte`, `src/ui` (device, way back), Battlefield's start, Settings (Display), preferences, many e2e helpers.

```text
Do part 1 of step 5g: the atlas device as home screen and the window for a new game. Parts 2 (OLED,
AMOLED mode) and 3 (commander art) are other packages; don't start them.

Read first: docs/battlefield-design.md ("Look", with "New look, atlas as home, AMOLED mode", and "Built in
step 5f"), then mockups/3-atlas.html with atlas.js, device.js, device.css, choose-game.js, middle-menu.js
and looks.css. Commit f1e147d changed the mockup after the doc was written: the device turns faintly
behind the big round button, an arc points at whoever's turn it is, and the device's core has one size on
home and at the table. Read its diff. 5 and 6 players already have the slim device (SlimDevice.svelte,
"Built in step 5f"); keep it as it is.

What to build:
- The app opens on the atlas device: Battlefield at its core, Atlas, Chronicle and Settings as portals
  around it. Inside an area the whole screen belongs to that area. Moving between areas is a quick plain
  fade, none with reduce motion.
- The way back: the device waits half visible at the bottom edge. A tap goes home; press and slide goes
  straight to another area. Hidden during a game.
- Battlefield opens the new-game window on top of the atlas first (type of game, number of players, a light
  per seat, the turn order balance switch), then the start table. The first button on the table screen
  opens it again. Use what 5f built (Sheets.svelte, typeFor, the preferences); don't build it twice.
- For 2 to 4 players and Two-Headed Giant: the device behind the round button, with the arc, as in f1e147d.
- The device is drawn once, in src/ui (a shared part, see the folder rules); features don't import each other.
- Settings, Display: "Home screen: atlas or bar with 4 tabs", atlas by default. Per phone, in
  src/core/preferences.ts like the other settings, never shared.
- The back module's "am I at home?" now means the atlas device. Back from the start table goes to the
  new-game window, then home.
- A QR join link still opens Settings with the key filled in.

Tests: e2e for opening each area and coming back by tap and by press and slide (also with a second finger
down), the new-game window, the tab-bar setting, back at each level. Many e2e tests reach areas through
the tab bar: give them a helper, but don't run the whole suite with the tab bar on, because the device must
be covered. Keep table-fit.spec.ts passing.

Write a "Built in step 5g" section in docs/battlefield-design.md, like 5f's.
```

## 5g-2. OLED question and AMOLED mode

Plan: 5g, part 2. Touches the table, tiles, Settings (Display), preferences, a measuring script in `tools/`.

Ask Norman first: is "Spotlight" (`mockups/spotlight.*`, a second AMOLED mode that darkens every tile but the active one) part of 5g? If
undecided, the brief builds only the agreed wandering mode.

```text
Do part 2 of step 5g: the first-start OLED question and AMOLED mode. Part 1 is committed; part 3
(commander art) is another package.

Read: docs/battlefield-design.md "Look" with "New look, atlas as home, AMOLED mode" and "Built in step 5g",
then mockups/looks.css, looks.js, table-looks.js, check-looks.mjs and measure-burn-in.mjs.
[Norman's answer about Spotlight goes here. Without one: build only the agreed mode below.]

What to build (all agreed; details in the doc):
- At first start the app asks once whether the phone has an OLED screen, with "Yes, or not sure" as the
  first answer. Never during a game, and never in the way of a QR join link. Settings, Display: "OLED
  screen" yes or no. Per phone, in src/core/preferences.ts, never shared.
- AMOLED mode: full black (#000 tiles). Zeros, plus, minus, borders, the other middle buttons and the names
  of waiting players are hidden and come back for 5 seconds after a touch. Three dots stand for an empty
  small field. Only the words are left of "End turn", and it always works on the first tap. Warnings light
  the border for 5 seconds, then the life total keeps the colour.
- It never dims. Numbers wander 1 pixel every 2 seconds, never while a finger is down, and the areas to tap
  don't move. The floating "+1" lies beside the number and must not catch taps.
- AMOLED mode off: everything stays in its place.
- 2 to 6 players, Duel, Two-Headed Giant, the slim device, gravestones, the player window and the end
  screen all work in it.

Tests:
- e2e, in CI: nothing overlaps while it wanders (as check-looks.mjs checks), tap areas keep their place, no
  wandering while a finger is down, the "+1" doesn't catch taps, at the phone sizes of table-fit.spec.ts.
  Several fingers at once in AMOLED mode.
- Measure burn-in in the real app the same way as mockups/measure-burn-in.mjs, with a script under tools/
  that CI doesn't run. Put the numbers (busy pixels, hardest 1%) for 4 and 6 players, AMOLED mode on and
  off, into the table in the doc and into your report.
```

## 5g-3. Commander art on the tiles

Plan: 5g, part 3, and 5g done. Touches the tiles, Settings (Display), preferences, a picture lookup in `src/ui`, maybe `offline/`.

Ask Norman first: does art show in AMOLED mode? A still picture burns in (recommended: no art while AMOLED mode is on). How are two
partner commanders shown, if he has a wish?

```text
Do part 3 of step 5g: commander art on the tiles. Then 5g is done.

Read: docs/battlefield-design.md "Look" and "Built in step 5g", the Decks section of docs/atlas-design.md
(pictures come from Scryfall), and PLAN.md steps 6c and 6f, which will use what you build.
[Norman's answers about AMOLED mode and partners go here.]

What to build:
- Settings, Display: "Commander art", off by default. Per phone, never shared.
- When on, a tile shows its deck's commander art from Scryfall. Every phone looks it up for itself and
  keeps it there; nothing about the picture is stored with the deck or shared. Offline the tile simply
  stays plain, with no error and no waiting. Life and name stay readable on any picture.
- Show the artist's name somewhere sensible (Scryfall's image guidelines ask for it).
- The lookup goes in src/ui, where step 6c moves the Scryfall search, so that 6f only uses it. Build
  nothing else for step 6.
- Few requests (one for all of a table's commanders if Scryfall allows it). The security policy in
  index.html already allows cards.scryfall.io. Decide whether the service worker in offline/ keeps the
  pictures, and keep it simple.

Tests: unit tests for the lookup without network; e2e with Scryfall faked: art on and off, offline.
Keep table-fit.spec.ts passing.

When it works: update battlefield-design.md "Look" (and atlas-design.md if the lookup changes what it
says), tick 5g in PLAN.md and update "Start here". In your report, list what Norman should try on the
Fairphone (OLED) and the iPhone: home and areas, press and slide, the first-start question, AMOLED mode
in a long game, art on and off, airplane mode, the back button.
```

## Steps 6 and 7: what every part's brief adds

The parts were split with Norman in `PLAN.md`; their text there is the scope. Put this between "Every brief starts with" and the part's
own brief:

```text
Do part [6a / ...] of PLAN.md, as its text there says, and nothing of the next part.

Read: the design doc the step names (docs/atlas-design.md or docs/chronicle-design.md) with its "How to
use the mockups", the part's mockups (named below; open them and follow them), and docs/data-and-sync.md
before touching stored data.

Good to know:
- Rules and statistics go in src/core with tests; screens call core and db and calculate nothing.
  src/core/ranking.ts (resultsOf, pick, winRate, ranking) is the only place for records and the ranking.
  Who may change what is mayEdit in src/core/permission.ts; who "you" are is `me` from src/db/group.ts.
- A change to stored data comes with an upgrade step and a test that opens old data.
- An inner screen (deck page, player page, a game's page) is a screen above the area's first one: back
  goes up one screen through the back module in src/ui. Features don't import each other: a link from
  Chronicle to a deck page goes through src/App.svelte.
- The mockups' check script (mockups/check-areas.mjs for Atlas, check-chronicle.mjs for Chronicle) shows
  what was checked at phone and computer size; do the same in e2e for the real screens.
- Tests use made-up names only (like mockups/example-group.js). The group's real data never goes into the
  repo. Where a "done" needs the real data, test with made-up data and say in your report how Norman
  checks it on the phone.
```

## 6a. Deck list

```text
Mockups: mockups/3-atlas.html → Atlas portal, decks.js and decks.css (List view).
- Atlas's first screen (src/features/atlas/Atlas.svelte is empty so far): a row per deck with a grey square
  where the art will go (6f), short name, "Owner · main style · B4", the record and the style as a thin bar.
- The record is the owner's games with the deck ("2 of 5", wins of games), the same rows as the deck
  ranking in ranking.ts; don't count it a second way.
- "No style yet": decks without a style in one folded group at the end; it opens by itself when a search
  finds only such decks.
- Search and chips as "Search and filters" in atlas-design.md: every word must match short name, both
  commanders, owner or main style; one row of player chips, one of style chips, at most one of each; a style
  chip finds decks whose largest share is that style (both on an exact tie); "3 of 18 decks · Clear".
- The matching and the main style are plain functions in src/core with tests (ties, no style, partners,
  words in any order). The map in 6e uses the same result.
- An empty group and a group of 60 decks both work (example-group.js has both).
Report: how Norman finds a deck by player and by style in the data the script moved over.
```

## 6b. Deck page

```text
Mockups: mockups/deck-page.js (opens from a row).
- Art (grey square until 6f), the full commander names, "Wren's deck · Bracket 4", "Change the deck"
  only when mayEdit allows (the button leads nowhere until 6c: leave it out until then, or show it
  disabled; say which), "Deck list ↗" when there is a link.
- Style: bar, numbers, and the small map's place left empty until 6d draws it.
- Record: a percentage from 5 games on (winRate), before that "2 of 4". "Played by others": the deck's
  results where owner isn't the player, by player, with their wins.
- A merged or deleted deck: follow "Rules for special cases" in chronicle-design.md.
- It is the first inner screen: back goes to the list, and the list keeps its search, chips and scroll place.
Report: which deck Norman should compare with the old page's record.
```

## 6c. Adding and changing a deck

```text
Mockups: mockups/deck-edit.js ("+ Deck" and "Change the deck").
- Move first, without changing what they do: NewDeck.svelte, CardSearch.svelte and scryfall.ts from
  src/features/battlefield to src/ui, next to the picture lookup 5g-3 put there. Battlefield's start screen
  uses them from there; e2e/start.spec.ts and e2e/scryfall.spec.ts must keep passing. Commit the move on
  its own.
- The form: commander (Scryfall suggestions, free text offline), a second commander, short name that fills
  itself in (shortNameOf in src/core/deck-names.ts), bracket, link; the owner is you unless "+ A deck for
  someone else". Style is 6d: leave its place in the form.
- The same owner and commander as an existing deck: "You already have this deck" (or "Tobin already has
  this deck") with a button that opens it, and a quiet "It's a different deck, add it anyway".
- Changing: only when mayEdit allows. A new commander keeps the deck and its games. Delete sets deletedAt
  (data-and-sync.md); the deck's games still count.
- The deck reaches the other phones like everything else: test it with the simulated phones the other
  sharing tests use (src/db/test-phones.ts, e2e/wifi.spec.ts).
Report: how long adding a deck takes on a phone, in taps.
```

## 6d. Entering the style

```text
Mockups: mockups/deck-style.js (from the form), and the small map on the deck page.
- A row per archetype (aggro, control, combo, midrange) with − and + in steps of 5, "20 left to give", and
  a dot on a small map, hollow until all 100 are given. Save when nothing is left, or "Leave the style
  empty" when all four are empty.
- Holding: one step when the finger goes down, then about six a second after half a second; stops at 0 and
  100, when the finger lifts or slides off; only one finger counts at a time. Battlefield has
  HoldButton.svelte and press.ts for this: move what both need to src/ui instead of copying it, and keep
  press.test.ts and touch.spec.ts passing. Test several fingers at once on the style rows.
- The geometry in src/core with tests ("Geometry, taken over from the old page" in atlas-design.md):
  corners, midrange pulling m/3 on each corner, the zones (midrange hexagon max <= 0.55, tempo band). The
  old page's code is in ../deck-atlas: read it to check that a dot lands where it did, and copy no real
  names or decks from there.
- The deck page (6b) and the form (6c) get the small map.
```

## 6e. Triangle map

```text
Mockups: mockups/deck-map.js, the Map view of decks.js; read "Triangle map" in atlas-design.md whole.
- Phone: List and Map are two views of the same search and chips (the matching from 6a). The map takes
  the height that is left; below it the one-row card of the chosen deck, which keeps its place when nothing
  is chosen and stays just above the bottom edge if it would fall off. A tap on the card opens the deck page.
- A tap picks the nearest dot within 24 pixels; several close ones give "Which one?" with small rows. Decks
  on exactly the same spot are one bigger dot with their number. A line says how many decks have no style.
- Names: on a phone only for found decks once something filters, and the chosen deck; on a computer every
  dot where it fits. A name never covers another name or a dot; the chosen deck goes first.
- Computer: map and list side by side; pointing at a deck in one lights it in the other; a click shows the card.
- No zooming or moving. A tap never moves the page: test that the scroll position doesn't change.
- How the decision of where names go is made is a plain function with tests.
```

## 6f. Commander art in Atlas

```text
- Use the lookup 5g-3 put in src/ui; build no second one. Add what Atlas needs and the tiles didn't
  (colours, if 5g-3 has only the picture).
- Art in the list rows, the map's card and the deck page; the artist's name on the deck page. Grey squares
  offline, filled in once the phone is online again, without a reload.
- Nothing about pictures is stored with the deck or shared.
- e2e with Scryfall faked: online, offline, coming online later.
Then step 6 is done: tick it in PLAN.md and update "Start here".
```

## 7a. Ranking rules

Ask Norman first: `tools/move-old-data/move.ts` lets an old game through that is neither a draw nor has a winner. After 7a such a game
can't be saved in the app. Should the script stop on it (recommended: yes, then Norman fixes it in the old backup), or does the app keep
leaving it out of the ranking as now?

```text
No screens. Read "To change in step 7" and "Rules for special cases" in docs/chronicle-design.md.
[Norman's answer about old games without a winner goes here.]
- ranking in src/core/ranking.ts: the higher percentage as shown first; at the same shown percentage fewer
  games first; only the same percentage and the same games share a place, and the next is skipped (1, 1, 3).
  Rows below 5 games keep having no place. Tests for each, including ties of three.
- A saved game has one winning side or a draw: saving refuses empty winners (src/db/finish-game.ts), with a
  test. Battlefield's end of game already always has one; check it still passes.
- Old games without a winner: as Norman answered above (move.ts, compare.ts and their tests if the script
  changes).
- docs/data-and-sync.md: the winners line ("none if nobody knows") and the "Added afterwards" column, which
  describes something that moved to Later. Then delete "To change in step 7" from chronicle-design.md.
- tools/move-old-data's comparison with the old standings must still pass with the made-up backup.
```

## 7b. Ranking

```text
Mockups: mockups/3-atlas.html → Chronicle, chronicle.js.
- Chronicle's first screen (src/features/chronicle/Chronicle.svelte is empty so far): the switch
  Players | Decks | Games, Players first. Games is 7d: leave it out until then.
- Rows from ranking: place, name, percentage, "7 of 16"; your own row stands out, your own decks have their
  owner in blue. Below a line, everyone with fewer than 5 games with only the record. The line about luck
  under the list.
- Chips for table size ("All tables", "Table of 3" ... for the sizes that occurred; the heading then says
  "Win rate at tables of 3") and year (only once games come from two years), through pick. Players and
  Decks only.
- Leave out the "?" beside the heading: its page is a backlog task ("Explaining the number in Chronicle").
- A deck opens its page in Atlas (through App.svelte); a player opens their page once 7c is built.
- Check the screen's numbers against the old standings in e2e: load tools/move-old-data/made-up-backup.json
  through the script and compare with made-up-standings.json.
Report: how Norman compares the ranking on the phone with the old page.
```

## 7c. Player page

```text
Mockups: mockups/chronicle-pages.js (tap a player).
- The total with the place, a row per table size (fewer than 5 games: only the record), their own decks,
  the decks they borrowed, and Against: for every opponent the games both played and how many each won. A
  teammate in Two-Headed Giant is no opponent.
- Pages always show all games; the chips don't apply.
- Against is a plain function in src/core with tests (2HG, draws, a merged player).
- An inner screen: back goes to the ranking with its chips. Decks open their page in Atlas.
```

## 7d. Games

```text
Mockups: mockups/chronicle.js (Games) and chronicle-pages.js (tap a game); chronicle-games.js shows what
a live game has.
- The list by night: a night runs until 6 in the morning (00:20 belongs to the evening before), in the
  phone's own time zone. One line per night with date, number of games, wins per player and "1 draw"; a tap
  opens its games (who won with which deck, against whom, table size); a tap on a game opens its page.
  Grouping by night is a plain function in src/core with tests (midnight, 05:59, 06:00, a change to
  summer time).
- A game's page as in "A game's page" in chronicle-design.md: live games by place with the turn and the
  way out; old-page games just players and decks, winners first. "How did it end?" for a draw.
- Only the winning move and the note can be changed, by whoever "Who may change what" in data-and-sync.md
  allows, and they reach the other phones (test with the simulated phones).
- Names open their pages. Back goes up one screen at a time.
Then tick 7d. Step 7 stays open until 7e.
```

## Step 8. Moving in

Not split yet; ask Norman before spawning anything. The QR code is done.
- **Restoring deleted things** isn't designed: which things, where, and who may. A design talk with Norman first, then a package like the
  ones above.
- **The "unofficial fan content" notice:** check Wizards' Fan Content Policy, then Norman approves the text.
- **Moving day** is Norman's: last backup on the old page, publish, join with the key, make the old page read-only. After it, an agent
  deletes `tools/move-old-data/` and its tests.
