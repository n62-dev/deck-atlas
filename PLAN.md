# The plan

Agreed with Norman on 2026-12-15, and rethought with him the same day from what the group needs, not from what the old page had.

An installable web app (iPhone and Android) for a Commander group: the group's decks, a life counter that records games,
and the statistics that follow. It is plug and play: no accounts, no server that holds data, nothing to set up except
entering the group key once. Every phone keeps all of the group's data. Phones share by **sending a file through any
messenger**, and directly when they are **on Wi-Fi**, the same or another (2026-12-20), not on mobile data.

**Name:** Deck Atlas (decided 2026-12-15, after a survey of ~60 existing Commander tools). **Address:** `atlas.n62.dev`.
All open questions are listed in [BACKLOG.md](BACKLOG.md).

## Start here

1. **Built:** steps 1 to 6, 7a to 7d, the group's name and several groups, Planechase, merging, the design kit (et-44), and the script that
   moved the old data (4e). Each tick below links its design doc's "Built" section; git log has the rest.
2. **Open:** 4c (an iPhone reconnecting after it was locked), 7e (how games are won, decided with Norman from live games), et-45 (the
   filter window) and et-49 ("Delete for good" only on your own decks), then step 8 (moving in). Next: step 9, the Pi at home. Step 5 is done: the game night of
   2026-12-19 was recorded without Lifetap.
3. **Real data:** Norman moved the group on 2026-12-17; the move is over (step 8, 2026-12-18) and the old page is archived, so the app is
   the record. So a change to stored data needs an upgrade step and a test that opens old data (folder rule 4), and a group's database is
   never copied or moved.
4. The work is in packages for one agent at a time, in [work-packages/](work-packages/README.md); what Norman still tries on a phone is in
   [work-packages/phone-checks.md](work-packages/phone-checks.md).

Decided with Norman on 2026-12-15: the first game night with the app is Free-for-all with 3 or 4 players; the group moves after Chronicle
(step 8), and until then games in the app are tests whose results also go on the old page.

| Design | For |
|---|---|
| [docs/battlefield-design.md](docs/battlefield-design.md) | the game table; approved, with mockups |
| [docs/atlas-design.md](docs/atlas-design.md) | decks and the triangle map; approved, with mockups |
| [docs/chronicle-design.md](docs/chronicle-design.md) | ranking, list of games, adding a game |
| [docs/data-and-sync.md](docs/data-and-sync.md) | stored data, sharing, moving over from the old page |
| [docs/members-design.md](docs/members-design.md) | the security update: members, signed edits; planned |

**The mockups** were cleared on 2026-12-18 once their designs were built; every mockup the docs and comments name is in git at commit
945d17a (`git show 945d17a:mockups/<file>`). Only `mockups/games-tab.html` stays, for Head A. How home's device and the new-game screen
evolved is in a picture outside the repo (`~/Pictures/deck-atlas/design-progression.png`).

Stack: TypeScript, Svelte 5, Vite, IndexedDB through Dexie, Trystero for the connection between phones. No React, no
SvelteKit, no Rust. The life counter started from [forty-life](https://github.com/slicedearth/forty-life) (MIT, keep its
notice in `LICENSE`). Deck Atlas itself is AGPL-3.0-or-later since 2026-12-18 (Norman).

**Keep it simple:** build what the current step needs, nothing for "maybe later" and nothing "because the old page had it". Every
feature needs a situation that really happens in the group.

## Norman's part

| When | What |
|---|---|
| Now | The QR code: show it in Settings → the group → "Show the key" on one phone and tap "Scan QR code" on another that has no group yet. Try it with the Fairphone (Brave), the Jelly Star (Firefox) and the iPhone's installed app, each as the one that scans, in a dim room and in daylight. On the iPhone, close the app completely and scan again: does it ask for the camera again? Also once with the phone's own camera app: the link must open the app with the key filled in, and not join by itself. And once with the app already open in a browser tab: open a QR link in that same tab. |

**The web address.** A browser ties stored data to the address, so moving later leaves everyone's data behind. `atlas.n62.dev`
can move between hosts without that. The host only delivers the app's files and never sees group data. It is GitHub
Pages (decided 2026-12-15): `.github/workflows/deploy.yml` publishes every push to `main` that passes CI. Pages can't send
our own headers, so the security policy is a tag in `index.html`.

**The name.** Keep "Magic" out of it and of the texts around it, since it is a Wizards of the Coast trademark. Check their Fan Content Policy before the app is public.

## Screens

Four areas, in this order. The app opens on the atlas device (Battlefield at its core, the other areas as portals around it), as
in the design (built in 5g); a setting swaps it for a bar with four tabs. Either way it is hidden while a game is running.

| Area | Contents |
|---|---|
| **Atlas** | list of decks with commander art, search and filters; deck page (style, bracket, record, who else played it, link); triangle map |
| **Battlefield** | the table: seat players and decks, play, end of game |
| **Chronicle** | ranking of players and decks, player pages, list of games, a page for each game, how games are won |
| **Settings** (far right) | the group first, one tap to its page (et-26: Rename, your alias, Invite with the key, Share over Wi-Fi and by file, the connection log, Leave), each group a row (several since et-28: the open one ✓, the others "Switch"), a "+" at the top right to scan, type a key or start a group, a dashed "No group yet" without one; then a list of topics, each its own page (et-19): Battlefield (defaults; Type of game opens the list of modes), Display (home navigation, burn-in protection, art, reduce motion), About (credits, notice, licence, build); one look across the pages (et-20) |

The life counter is our own design. Norman plays with Lifetap and describes what they want from that experience; that
description is the only reference. Don't go through the Lifetap app or reproduce its screens.

### What a game records
The full list is "What a game must record" in [docs/battlefield-design.md](docs/battlefield-design.md). In short:
- At the start: type of game, Planechase or not, starting life, seats with a player and a deck, teams, who goes first, direction of
  play, turn order balance.
- As you play, in a timeline: life, poison, commander damage per commander, commander tax, turns, and who went out, when and how.
- At the end: winner or draw, the winning move and its type, a note, final places; the number of turns can be corrected.
- Counters that are only an aid during the game, and aren't saved with it: monarch, initiative, ascend, day/night, energy,
  experience, treasure, rad. They still survive a reload while it runs.
- A game from the old page has only players, decks, the winner or a draw, the date, a note and sometimes the winning move. Every new game is
  played in Battlefield; adding one afterwards is for later.

### What comes over from the old page
The group's data, once, through a script outside the app: players, decks and finished games. See "Moving over from the old page"
in [docs/data-and-sync.md](docs/data-and-sync.md). Other groups start empty.

From its behaviour, only what is written in the design documents here. They replace the old page's README and plans as the reference.

### The live table
How it looks and behaves is in [docs/battlefield-design.md](docs/battlefield-design.md), with mockups. The main points:
- Battlefield first opens a window for the type of game and the number of players, then the table itself, where players, seats and decks are
  chosen. After a game it returns to the table.
- Commander damage, the counters and K.O. are in one window per player, opened from the small field on their tile. Commander
  damage lowers life by the same amount.
- Whoever picks the first player also picks the direction of play. Turn order balance is a house rule that can be switched on.
- Planechase can be added to any type of game. Plane cards follow later.
- Always dark, flat and clean: plain greys and one blue. Commander art on the tiles is a setting, off by default.
- The big button in the middle ends the turn; undo and ending the game are in the menu beside it.
- AMOLED mode, for phones with an OLED screen: full black, and the picture wanders so that nothing burns in. It never dims. The app asks once at
  first start whether the phone has an OLED screen; Settings can change the answer.
- Whoever is out gets a gravestone, and final places are saved for the statistics.

### Who may do what
Decided on 2026-12-15. Everyone may add players, decks and games. A deck is changed only by its owner, whose version always wins; the decks of people
who don't use the app can be changed by everyone. A finished game is final, except for the winning move and the description, so it has to be right
before it is saved. There is no admin. Details: "Who may change what" in [docs/data-and-sync.md](docs/data-and-sync.md).

## Structure

```
src/
  core/       rules, records, statistics. Plain TypeScript: no browser, no Svelte, no database
  crypto/     keys, signing, sealing, hashing (members branch, docs/members-design.md); the only code that calls `crypto.subtle`
  db/         the only code that reads or writes the database; versions and upgrades
  sync/       the group key, the file, and the connection to other phones; knows neither Dexie nor screens
  features/   atlas/  battlefield/  chronicle/  settings/
  ui/         shared parts: atlas device, tab bar, buttons, dialogs, colours
```

There is **one database per group** with a table each for players, decks and games, and one for the group's name. Games point to decks and
players, so standings and deck records need them together. Several groups on one phone have a database each (et-28, section 10 of
[docs/groups-design.md](docs/groups-design.md)): `deck-atlas` the first group's, as it always was; inside a group it stays one.

1. `core` imports nothing from the other folders. Features don't import each other. A test enforces this.
2. Screens don't calculate statistics or touch the database directly. They call `core` and `db`.
3. Every rule and statistic has a test. Split a file before it passes about 300 lines; a test lists the files in `src/` over 300, tests aside.
4. A change to stored data comes with an upgrade step and a test that opens old data.

How data is stored, merged and shared: [docs/data-and-sync.md](docs/data-and-sync.md).

## Steps

Each step ends with something to try on a phone. Tick it here when its "done" is met. Done steps are one line each, with where the details
are; "left:" says what Norman still tries. The longer texts of the ticks are in git (before 2026-12-18's cleanup).

- [x] **1. Skeleton.** The folders above, our own name and icon, Android's back button, our own small service worker in `offline/` (chosen
  over `vite-plugin-pwa`, which adds 324 packages) with an "update available" prompt never shown during a game, a test for the folder rules.
  The test on two phones passed (Fairphone and iPhone, 2026-12-17).
- [x] **2. Connection test** (2026-12-15, results in [docs/data-and-sync.md](docs/data-and-sync.md)): same Wi-Fi works, mobile data and a
  hotspot didn't, a Pi wouldn't help without opening a port. Decided: files plus same Wi-Fi, no relay, no mailbox, no Pi. 2026-12-20: two different Wi-Fis work too (Simon's
  morning, "Two Wi-Fis" in data-and-sync.md); only mobile data fails.
- [x] **3. Data** (2026-12-15): players, decks and games stored. **3a** the old page's code only in `tools/move-old-data/`; **3b**
  `resultsOf`, `pick`, `winRate` and `ranking` in `src/core/ranking.ts`, matching the old standings ("Its test" in data-and-sync.md).
- [ ] **4. Sharing.** Simplified with Norman on 2026-12-15, from the story of an evening in
  [docs/data-and-sync.md](docs/data-and-sync.md).
  - [x] **4a. Simpler data** (2026-12-15): no change history, signatures or conflict reports; per field the owner's edit wins, otherwise the newest.
  - [x] **4b. By file:** the same file is the backup; on real phones 2026-12-17 (an iPhone's file opened on the Fairphone over the hotspot).
  - [ ] **4c. Connection test with an iPhone** on the same Wi-Fi, also after it was locked. On 2026-12-15 an iPhone joined a group from
    an Android phone in the app itself, and data arrived both ways. Later the Fairphone and the iPhone found each other in the group made by
    the script. Left: reconnecting after it was locked.
  - [x] **4d. Over the same Wi-Fi** (2026-12-15, the Fairphone and the Jelly Star); the relays are allowed in the policy in `index.html`.
  - [x] **4e. The script** that turns an old backup into a file: run with the real backup on 2026-12-15.
  - [x] **Sharing sends only what's missing** (fb-4): lists of fingerprints first, then only what differs; 39 KB instead of 2.5 MB with 2000
    games ("What a connect sends" in data-and-sync.md). Left: Norman tries it with two phones.
  - [x] **Data rules from the architecture pass** (a-1): "uses the app" per phone, a deck's new owner starts anew, leaving clears the running
    game ("Who may change what", "Which version wins", "Group" in data-and-sync.md). Left: Norman tries it with two phones.
  - [x] **Keeping the real data safe** (et-31): storage protection, preferences saved on top, capped edit times, the offline copy checked
    ("Keeping the app and its data on the phone (et-31)" in data-and-sync.md). Left: Norman reads Settings › About on each phone.

  Done: edits made offline on two phones, one of them an iPhone, end up the same on both, once by file and once over Wi-Fi. A file
  opened on an empty phone brings everything back.
- [x] **5. Battlefield.** Built from [docs/battlefield-design.md](docs/battlefield-design.md): the table as start screen, a timeline with
  full undo that survives a reload, player window, turns, knock-outs, end of game, burn-in protection; for 2 to 6 players and Two-Headed
  Giant. It replaced forty-life's life counter (only its commander search is left; its notice in `LICENSE` stays). Each part below was
  tried in Chromium, touch with several fingers at once; "left: phone" means Norman tries it on a phone. Details in the doc's sections
  by topic.
  - [x] **5a. Rules** without screens: timeline entries, life, damage, turns and knock-outs (`src/core/timeline.ts`, `table.ts`).
  - [x] **5b. Table** for 3 and 4 players. Left: phone.
  - [x] **5c. Start:** seats, players and decks, who goes first, "Last table" ([built in step 5c](docs/battlefield-design.md#start-screen)). Left: phone.
  - [x] **5d. Player window:** commander damage, counters (not saved), knock-outs ([5d](docs/battlefield-design.md#player-window)). Left: phone.
  - [x] **5e. End of game:** winner or draw, winning move, places, gravestones (placeholder lines until Norman has the real ones)
    ([5e](docs/battlefield-design.md#end-of-game)). Left: phone, then the first game night.
  - [x] **5f. Other games:** 2, 5 and 6 players, Duel, Two-Headed Giant, turn order balance ([5f](docs/battlefield-design.md#game-table)). Left: phone.
  - [x] **Back button:** never leaves the app by accident; Chrome through one CloseWatcher, Safari and Firefox one history entry per level
    (et-5, et-24; `src/ui/back-button.ts`). Left: Norman tries it on an Android phone.
  - [x] **5g. Look:** the atlas device as home ([part 1](docs/battlefield-design.md#home-and-the-new-game-window)), the OLED question and AMOLED
    mode ([part 2](docs/battlefield-design.md#amoled-mode-and-burn-in)), commander art on the tiles
    ([part 3](docs/battlefield-design.md#commander-art)). Left: phone.
  - [x] **Table fixes from Norman's feedback** (fb-1, [details](docs/battlefield-design.md#game-table)).
    Left: phone, and the pace of holding.
  - [x] **Turn order balance from one table, game modes as data** (fb-2,
    [details](docs/battlefield-design.md#turn-order-balance)). Left: phone.
  - [x] **Table rules from the architecture pass** (a-2,
    [details](docs/battlefield-design.md#end-of-game)). Left: phone.
  - [x] **Tests and small fixes** (a-3) and **cleanup** (a-4) from the architecture pass; what waits is in BACKLOG.md. Left: phone.
  - [x] **The table's look from Norman's phone checks** (fb-6,
    [details](docs/battlefield-design.md#amoled-mode-and-burn-in)). Left: phone.
  - [x] **Home's look from Norman's picks** (et-22, [details](docs/battlefield-design.md#home-and-the-new-game-window)): the
    title is in STIX Two Math and the ring's band a star since 2026-12-18 (et-47; 6 points since et-50), a hexagon since that evening. Left: phone.
  - [x] **No stray scroll** (et-27): the app is fixed to the window. Left: phone.
  - [x] **Chrome's zoom** (et-13, et-17, et-32, "Large text" in the doc). Left: Norman tries it on the Fairphone at 200 %.
  - [x] **Norman's phone test of 00:40** (et-33), **the night's small leftovers** (et-37), **tester round 2** (et-38), now in the doc's
    sections by topic. Left: phone.
  - [x] **Polish extras** (et-39, P10 to P14 of the polish audit; "Polish extras (et-39)" in the Atlas and Chronicle docs). Left: phone.
  - [x] **Norman's test of Atlas** (et-40, 2026-12-18, blocks 1 to 5, all but the filters, which are et-45): whose deck as a name and
    a switch beside the title of New deck and Change the deck, "Deck name", "Link", round brackets; the style page's one button ("35 left",
    then "Set") and Clear beside "?"; Back and the title at the top and the main button at the bottom of a page that scrolls, tighter so that
    New deck and the style fit at 412 x 915; the map tab's example card, "Select" and the count beside the title; the deck page's pen and
    link, and a deck's description, shared like its other fields; "Other", "No decks match". Tried in Chromium; left: Norman tries it on a
    phone. Details in "Norman's test, 2026-12-18" in [docs/atlas-design.md](docs/atlas-design.md).
  - [x] **One design kit** (et-44, 2026-12-18, Norman's picks C1 to C10 of the consistency audit): every button, chip, field, icon button,
    switch and top bar outside the table measures and looks the same (`src/ui/kit.css`, `TopBar.svelte`, `Fold.svelte`), written down in
    [docs/ui-kit.md](docs/ui-kit.md); "+ Deck" and "+ Group" blue pills, red always filled, one blue; folds with › and ⌄; "Enter" in the
    New game window and "‹ Back" on the start screen; Chronicle's head stays at the top and "Other" keeps its place column; the scroll
    leftovers tightened or with the top bar kept. Tried in Chromium (`e2e/kit.spec.ts`, `e2e/scroll-leftovers.spec.ts`); left: Norman tries it
    on a phone.
  - [x] **The filter window** (et-45, 2026-12-18, design A of `mockups/filters.html`): a filter button beside Atlas's search and Chronicle's
    switch opens a window from the bottom with every kind (Player, Style, Bracket; Table size, Year), "Show 3 decks" on its main button and
    the undo arrow at its top; on the page only the chosen filters with × and "3 of 18"; Atlas's title and search stay at the top of a long
    list (S1). One component for both. Tried in Chromium and WebKit (`e2e/filters.spec.ts`); left: Norman tries it on a phone. Details in
    "Filter window (et-45, built)" in [docs/atlas-design.md](docs/atlas-design.md) and docs/chronicle-design.md.
  - [x] **Seat lights J** (et-50, 2026-12-18, Norman's pick of `mockups/seat-lights.html`,
    [details](docs/battlefield-design.md#seat-lights)): a hexagon with six sockets on its corners, always there; while choosing
    the lights ride in them in balanced patterns and only fade, the inner section glows and the inner ring turns the other way 3× as fast;
    home's spins no longer jump back. Tried in Chromium (`e2e/home-look.spec.ts`); left: Norman tries it on a phone.

  Done: a whole game night is recorded without Lifetap (Norman, 2026-12-19: four games, 3 players, all with a timeline).
- [x] **6. Atlas.** From [docs/atlas-design.md](docs/atlas-design.md) and its mockups (approved 2026-12-16), split into six parts, all
  built on 2026-12-16 and tried in Chromium with a made-up group, touch with several fingers at once:
  **6a** the deck list ([details](docs/atlas-design.md#built-in-step-6a)), **6b** the deck page ([details](docs/atlas-design.md#built-in-step-6b)),
  **6c** adding and changing a deck ([details](docs/atlas-design.md#built-in-step-6c)), **6d** entering the style
  ([details](docs/atlas-design.md#built-in-step-6d)), **6e** the triangle map ([details](docs/atlas-design.md#built-in-step-6e)), **6f**
  commander art ([details](docs/atlas-design.md#built-in-step-6f)). Left: Norman adds a deck on a phone, sees it arrive on the second one
  and on the map, compares a deck's record with the old page, and tries the art in airplane mode and back online.
- [ ] **7. Chronicle.** Ranking, player pages, list of games, a game's page, how games are won, from
  [docs/chronicle-design.md](docs/chronicle-design.md). Mockups approved on 2026-12-16; adding a game afterwards moved to Later the same day.
  - [x] **7a. Rules** without screens: places in `ranking` (1, 1, 3) and no game saved without a winner or a draw.
  - [x] **7b. Ranking** ([details](docs/chronicle-design.md#built-in-step-7b)): a game counts for the year of its evening. Left: Norman
    compares it with the old page on a phone.
  - [x] **7c. Player page** ([details](docs/chronicle-design.md#built-in-step-7c)): Against leaves draws out. Left: phone.
  - [x] **7d. Games** by night, a game's page, the winning move and the note ([details](docs/chronicle-design.md#built-in-step-7d)). Left: phone.
  - [ ] **7e. How games are won.** Decide with Norman first, from live games (see [BACKLOG.md](BACKLOG.md)). The "?" beside the ranking's heading
    follows once its backlog task is decided. Then a package like 7d: statistics in `src/core` with tests (`ranking.ts` stays the only place
    for records and the ranking), screens calculate nothing, tests with made-up names, and the report says how Norman checks it with the real data.

  Done: with the real data, games and wins are the same as on the old page.
- [x] **The group's name** (g-1, section 7 of [docs/groups-design.md](docs/groups-design.md)): the record `group/this`, starting a group in
  two steps, the name at home, Rename. Left: phone.
- [x] **Several groups on one phone** (et-28, section 10 of [docs/groups-design.md](docs/groups-design.md)), hardened in et-35. Left: phone.
- [x] **Less text on every screen** (tx-1): one shared "?" (`src/ui/Help.svelte`); "Less text (tx-1)" in the battlefield, Atlas and
  Chronicle docs and section 8 of groups-design.md. Left: Norman says on the phones what to put back.
- [x] **8. Moving in** (done 2026-12-18, Norman: the move is done). Restoring deleted things, the "unofficial fan content" notice. Then publish, move the group's data over, close the old
  page (everyone agrees to enter nothing there; no code, Norman 2026-12-17), and delete `tools/move-old-data/` (done; the old folder is archived privately).
  - [x] **Restoring deleted decks, deleting one for good** (8a, Norman 2026-12-16): only decks; games and players can't be deleted, merges stay
    final. A folded "Deleted decks" at the end of Atlas's list, shown only when there is one; a deleted deck's page has Restore and "Delete for
    good" (which asks first), for whoever may change the deck. Restore is an edit newer than the delete. "For good" (`goneAt`, Dexie version 3)
    wins whole over every version without it, whatever the times, so neither a phone that restored it meanwhile nor an old backup brings it back;
    a deck without games is wiped down to what sync needs. Built on 2026-12-17, tried in Chromium with the made-up group, also pressed with
    several fingers at once (`e2e/deleted-decks.spec.ts`); two phones that disagree in either order in `src/db/deleted-decks.test.ts`. Left:
    Norman tries it on the phones, also restoring on one while the other is away and then sharing. Details in "Restoring and deleting for good"
    in [docs/data-and-sync.md](docs/data-and-sync.md#restoring-and-deleting-for-good) and "Built in 8a" in
    [docs/atlas-design.md](docs/atlas-design.md#built-in-8a).
  - [x] **The "unofficial fan content" notice** (fb-5, [docs/fan-content.md](docs/fan-content.md)): Wizards' wording in Settings › About
    and the README, and "Art from Scryfall. ™ & © Wizards of the Coast" under the small art. Left: Norman reads Scryfall's two pages once.
  - [x] **The key as a QR code with a scanner** ("Group" in [docs/data-and-sync.md](docs/data-and-sync.md#group)). Left: Norman tries it
    on real phones (see "Norman's part").
- [ ] **9. The Pi at home** (Norman, 2026-12-20). Since two different Wi-Fis connect ("Two Wi-Fis" in
  [docs/data-and-sync.md](docs/data-and-sync.md)), Norman's Pi 5 runs the app all day and night as one more member of the group, so a phone
  on any Wi-Fi can share at any time, also when no other phone is open. It is not a relay (still not wanted, 2026-12-19) and opens no port;
  it keeps the group's data and key like a phone. Phones on mobile data still can't reach it: by file. Nothing in the app changes.
  - The Pi runs Raspberry Pi OS Lite (Debian 12, no desktop). Chromium from the OS, headless (`--headless=new`) with a profile of its own,
    opens `https://atlas.n62.dev`, started by a systemd user service that restarts it after a crash and every night: a new version only takes
    over once the browser has closed (`app-update.svelte.ts`). Trystero reconnects a dropped relay by itself, without the page being shown again.
  - Norman enters the key once: Chromium's debugging port only on the Pi's 127.0.0.1, reached through an SSH tunnel from his laptop
    (chrome://inspect shows the page); it picks no alias. The key never passes through an agent, and nothing is served on Tailscale.
  - Built 2026-12-20 (the Pi's own session; its notes are in Norman's Pi folder, outside the repo): starts at boot, restarts at 04:30.
    The Pi asks for reduced motion: home's turning rings and orbits kept a full core busy without a GPU, about 5 % with it. So Reduce
    motion must keep stopping every endless animation (the rule in `src/app.css`, checked in `e2e/home-look.spec.ts`). The debugging tunnel
    stays open only while it is used: meanwhile any program on the laptop can control that browser and read the key.
  - Done: the Pi has run for 48 h; a phone on another Wi-Fi changes a deck while no other phone is open, and a second phone opened later on
    yet another Wi-Fi gets it; a new build reaches the Pi after a night (Settings › About); the Pi's connection log shows the relays coming
    back after a drop.

- [ ] **10. Members instead of a shared key** (Norman, 2026-12-20). A secret per phone, a list of members signed by one admin, signed edits. On the
  branch `members`, in its own folder; the plan and its steps M0 to M7 are in [docs/members-design.md](docs/members-design.md).

## Later

Statistics from final places (2nd, 3rd, 4th are known for every live game from step 5, but don't count in the ranking), removing a
member (a new group key that everyone else enters), life charts (the data is
recorded from step 5), trends, sharing over a hotspot (see [BACKLOG.md](BACKLOG.md)), Emperor, Star and Archenemy, adding a game afterwards
(also team games) in a careful way, like an admin (see [docs/chronicle-design.md](docs/chronicle-design.md)), dice and mana buttons, plane cards, following a running game on another phone.

## Not doing

From the old page: Verified, "This is me", +/− and the "any pilot / owner only" switch, decks that are only a name, the AI prompt, pasted deck
lists, uploaded pictures, land counts and other numbers, theme, key cards and game plan.

Admin rights (until the security update: one admin, see step 10), importing old backups in the app, a separate backup format, merging two recordings of the same game, accounts, any
server that holds or passes on group data (also an encrypted mailbox or relay; decided 2026-12-15), an always-on Raspberry Pi,
Bluetooth (web apps can't link two phones with it), tournaments, card collections, who caused ordinary life loss.
