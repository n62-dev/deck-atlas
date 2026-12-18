# The plan

Agreed with Norman on 2026-12-15, and rethought with him the same day from what the group needs, not from what the old page had.

An installable web app (iPhone and Android) for a Commander group: the group's decks, a life counter that records games,
and the statistics that follow. It is plug and play: no accounts, no server that holds data, nothing to set up except
entering the group key once. Every phone keeps all of the group's data. Phones share by **sending a file through any
messenger**, and directly when they are **on the same Wi-Fi**.

**Name:** Deck Atlas (decided 2026-12-15, after a survey of ~60 existing Commander tools). **Address:** `atlas.n62.dev`.
All open questions are listed in [BACKLOG.md](BACKLOG.md).

## Start here

1. **The script that moves the old data over (step 4e) is done.** On 2026-12-15 Norman ran it with the real backup, opened its file on the
   Fairphone ("New: 16 games, 20 decks, 5 players") and joined with the key on the iPhone. Sharing by file and over the same Wi-Fi are built and can be tried in Settings.
2. **Step 5f (other games) is built.** Steps 5c to 5f are built and Norman tries them on a phone, then the first game night. The back button is built. Step 5g is built in three parts (the atlas device as home, the OLED question and AMOLED mode, commander art); Norman tries it on a phone. Step 6 (Atlas) is built in six parts, 6a to 6f, the last the commander art; Norman tries it on a phone. Next is step 7, Chronicle.
   The work from here is in packages for one agent at a time, in [work-packages/](work-packages/README.md).
3. Still open from step 1: Norman installs the app on both phones.
4. Still open from step 4: sending and opening a file on real phones, and whether an iPhone reconnects after it was locked. Android and iPhone do
   share with each other, and see each other in the group made by the script.

Decided with Norman on 2026-12-15:
- **Order:** the script (4e), then Battlefield in the parts 5a to 5g. Mockups for Atlas and Chronicle can be made in the meantime.
- **The first game night with the app** (after 5e) is Free-for-all with 3 or 4 players, nothing else.
- **The group moves after Chronicle** (step 8). Until then games in the app are tests and their results also go on the old page, because the move
  starts a new group and doesn't bring them along.

No phone holds real data yet, so stored data may still change freely.

| Design | For |
|---|---|
| [docs/battlefield-design.md](docs/battlefield-design.md) | the game table; approved, with mockups |
| [docs/atlas-design.md](docs/atlas-design.md) | decks and the triangle map; approved, with mockups |
| [docs/chronicle-design.md](docs/chronicle-design.md) | ranking, list of games, adding a game |
| [docs/data-and-sync.md](docs/data-and-sync.md) | stored data, sharing, moving over from the old page |

Stack: TypeScript, Svelte 5, Vite, IndexedDB through Dexie, Trystero for the connection between phones. No React, no
SvelteKit, no Rust. The life counter started from [forty-life](https://github.com/slicedearth/forty-life) (MIT, keep its
notice in `LICENSE`).

**Keep it simple:** build what the current step needs, nothing for "maybe later" and nothing "because the old page had it". Every
feature needs a situation that really happens in the group.

## Norman's part

| When | What |
|---|---|
| Now | Install the app on an iPhone and an Android phone and try the life counter: tapping, holding, several fingers at once, Android's back button, closing it during a game, airplane mode. |
| Now | The QR code: show it in Settings → the group → "Show the key" on one phone and tap "Scan QR code" on another that has no group yet. Try it with the Fairphone (Brave), the Jelly Star (Firefox) and the iPhone's installed app, each as the one that scans, in a dim room and in daylight. On the iPhone, close the app completely and scan again: does it ask for the camera again? Also once with the phone's own camera app: the link must open the app with the key filled in, and not join by itself. And once with the app already open in a browser tab: open a QR link in that same tab. |
| On moving day | Make a last backup on the old page, then join with the key that the script shows; the checklist is [docs/moving-day.md](docs/moving-day.md). |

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
| **Settings** (far right) | the group first, one tap to its page (et-26: Rename, your alias, Invite with the key, Share over the local network and by file, the connection log, Leave), each group a row (several since et-28: the open one ✓, the others "Switch"), a "+" at the top right to scan, type a key or start a group, a dashed "No group yet" without one; then a list of topics, each its own page (et-19): Battlefield (defaults; Type of game opens the list of modes), Display (home navigation, burn-in protection, art, reduce motion), About (credits, notice, licence, build); one look across the pages (et-20) |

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

Each step ends with something to try on a phone. Tick it here when its "done" is met.

- [x] **1. Skeleton.** Built, tests pass. The test on two phones passed (Fairphone and iPhone, 2026-12-17 evening). The folders above; `App.svelte`, `CommanderPicker.svelte` and `PlayerCounter.svelte` split up;
  `game.ts` moved to `core`; the four tabs, with Atlas and Chronicle still empty and the life counter in Battlefield;
  Settings with credits and forty-life's licence text; our own name and icon instead of Forty Life;
  Android's back button closes panels; relative paths, so it works at any address; our own small service worker in
  `offline/` (chosen over `vite-plugin-pwa`, which adds 324 packages) with an "update available" prompt that never appears
  during a game. A test for the folder rules.
  Done: it installs on both kinds of phone and the life counter works as before.
- [x] **2. Connection test.** Done on 2026-12-15 with two Android phones; results in
  [docs/data-and-sync.md](docs/data-and-sync.md). Same Wi-Fi works. Mobile data and a hotspot don't, and a Pi at home wouldn't
  help without opening a port. Decided: files plus same Wi-Fi, no relay, no mailbox, no Pi. An iPhone
  connected later, in the app itself; what is left to try with it is in 4c. The test page `connection-test/` is deleted, the app does the same.
- [x] **3. Data.** Done on 2026-12-15. Players, decks and games are stored. The changes and conflict rules built here were replaced in step 4a.
  - [x] **3a. Clean up.** Done on 2026-12-15. Deck fields as in [docs/atlas-design.md](docs/atlas-design.md), with a second commander
    and a style that may be empty. Nothing in `src/` knows the old page any more; the code that reads a backup, and the old
    standings, are in `tools/move-old-data/` for the script.
  - [x] **3b. Games and ranking functions.** Done on 2026-12-15. Live and entered games have the same form. `resultsOf`, `pick`, `winRate` and
    `ranking` from [docs/chronicle-design.md](docs/chronicle-design.md) are in `src/core/ranking.ts`, without screens. Games and wins match the
    old standings (see "Its test" in [docs/data-and-sync.md](docs/data-and-sync.md)).
- [ ] **4. Sharing.** Simplified with Norman on 2026-12-15, from the story of an evening in
  [docs/data-and-sync.md](docs/data-and-sync.md).
  - [x] **4a. Simpler data.** Done on 2026-12-15. No change history, signatures or conflict reports. Per field the owner's edit wins, otherwise the newest.
  - [x] **4b. By file.** Built, tests pass. On real phones 2026-12-17: an iPhone's file opened on the Fairphone (sent over the hotspot), and the moved group's file opened on the Fairphone. In Settings: start or join a group, who you are, send and open the file, leave the group. The same file is the backup.
    The evening is a test with three simulated phones.
  - [ ] **4c. Connection test with an iPhone** on the same Wi-Fi, also after it was locked. On 2026-12-15 an iPhone joined a group from
    an Android phone in the app itself, and data arrived both ways. Later the Fairphone and the iPhone found each other in the group made by
    the script. Left: reconnecting after it was locked.
  - [x] **4d. Over the same Wi-Fi.** Done on 2026-12-15, tried on the Fairphone and the Jelly Star; the iPhone is 4c. With the same import; the relays are allowed in the
    security policy in `index.html`.
  - [x] **4e. The script** that turns an old backup into such a file. Done on 2026-12-15: run with the real backup, its file opened on the Fairphone,
    the iPhone joined with the key.
  - [x] **Sharing sends only what's missing** (fb-4, Norman 2026-12-16): over the Wi-Fi, two phones first exchange a list of ids with a fingerprint of
    each record's edits, then send only what the other lacks or has in another version, and nothing back to where it came from; merging is unchanged,
    files and backups stay whole. An older phone sends no list; after 15 s it gets everything, as before. Built and measured on 2026-12-16 with
    `tools/measure-sharing/run.mjs`: with 2000 made-up games and both phones up to date, 39 KB each way instead of 2.5 MB, and the table's longest pause
    0.06 s instead of 0.7 s. Left: Norman tries it with two phones. Details in "What a connect sends" in [docs/data-and-sync.md](docs/data-and-sync.md).
  - [x] **Data rules from the architecture pass** (a-1, 2026-12-16), as Norman decided: "uses the app" is kept per phone (`phones` of a player, one
    entry per answer to "Who are you?", joined entry by entry), so "That's not me" takes back only this phone's answer; a player merged into another
    counts as using the app if either does. A deck that gets a new owner starts anew: every field edited at once, as the owner's only if the new owner
    did it, and edits from before (`since`) lose against it. Leaving the group isn't offered while a game runs, clears the running game and "Last
    table", and suggests sending a file first; saving on a phone in no group fails. Tested in `src/db/uses-the-app.test.ts`, `src/db/evening.test.ts`
    (two new rows of the evening) and `e2e/two-windows.spec.ts`. Left: Norman tries it with two phones. Details in "Who may change what", "Which
    version wins" and "Group" in [docs/data-and-sync.md](docs/data-and-sync.md).
  - [x] **Keeping the real data safe** (et-31, 2026-12-18), five findings of the architecture pass: the app asks the browser to keep its data
    after joining or starting a group, opening a file and a game, at most once per start, and Settings › About says whether it does (build-7);
    preferences are saved on top of what is stored, so a second window doesn't overwrite them (stats-11); an edit never stamps above the
    largest time (data-5); "Update" in one window offers it in the other (build-4); the offline copy is checked file by file with SHA-256
    (build-8). Tested in `src/db/keep-data.test.ts`, `src/preferences.test.ts`, `src/db/edit.test.ts`, `tests/offline.test.ts`,
    `e2e/keep-data.spec.ts` and `e2e/pwa.spec.ts`. Left: Norman reads Settings › About on each phone. Details in "Keeping the app and its data
    on the phone (et-31)" in [docs/data-and-sync.md](docs/data-and-sync.md).

  Done: edits made offline on two phones, one of them an iPhone, end up the same on both, once by file and once over Wi-Fi. A file
  opened on an empty phone brings everything back.
- [ ] **5. Battlefield.** Built from [docs/battlefield-design.md](docs/battlefield-design.md): the table as start screen, game
  timeline with full undo that survives a reload, player window, turns, knock-outs, end of game, protection against burn-in.
  A game starts only when every seat has a player and a deck, and is stored and shared on Done.
  For 2 to 6 players and Two-Headed Giant. It replaces the life counter that came from forty-life.
  - [x] **5a. Rules,** without screens: the kinds of timeline entries, and life, damage, turns and knock-outs worked out from them. Undo takes
    back the latest entry, without a limit and also after a reload. Done on 2026-12-15: `src/core/timeline.ts`, `src/core/table.ts`,
    `src/db/running-game.ts`; the entries are in [docs/data-and-sync.md](docs/data-and-sync.md#games). Teams came with 5f.
  - [x] **5b. Table** for 3 and 4 players: tiles, life, warnings, "End turn", the menu. Built on 2026-12-15, tried in Chromium with several fingers
    at once; left: Norman tries it on a phone, at [atlas.n62.dev](https://atlas.n62.dev).
  - [x] **5c. Start:** seats with players and decks from the database, adding a new one right there, who goes first and the direction. Built on 2026-12-15, tried in Chromium
    (`e2e/start.spec.ts`); left: Norman tries it on a phone. It replaces the old start screen and the saved pod; "Last table" brings back the latest game's seats and decks.
    Details in [docs/battlefield-design.md](docs/battlefield-design.md#built-in-step-5c).
  - [x] **5d. Player window:** commander damage, counters (monarch, initiative, ascend, day/night, energy, experience, treasure, rad: not saved),
    knock-outs. Built on 2026-12-16, tried in Chromium with several fingers at once (`e2e/player-window.spec.ts`); left: Norman tries it on a phone. "I win" is part of 5e.
    Details in [docs/battlefield-design.md](docs/battlefield-design.md#built-in-step-5d).
  - [x] **5e. End of game:** winner or draw, winning move, places, gravestones, Done. Built on 2026-12-16 and played whole in Chromium (`e2e/end-game.spec.ts`: a game of four, a draw,
    "I win", Back to game, a reload on the end screen, Done twice, saving that fails); left: Norman tries it on a phone. Then the first game night, 3 or 4 players. There is no
    burn-in protection yet, so use a phone without an OLED screen. Nothing of forty-life's life counter is left except its commander search (`scryfall.ts`, used for new decks); its
    notice in `LICENSE` stays. The gravestone lines are placeholders until Norman has the real ones. Details in [docs/battlefield-design.md](docs/battlefield-design.md#built-in-step-5e).
  - [x] **5f. Other games:** 2, 5 and 6 players, Duel, Two-Headed Giant, turn order balance. Settings gets the matching defaults (game type, turn order balance) and the player count offers the new numbers. Done on 2026-12-16 in three parts: tables for 2 to 6 players and Duel (the Duel is top and bottom, as in the design session's working mockup), turn order balance (scry and mana entries), Two-Headed Giant (`teams` in `src/core/table.ts`). Checked on five phone sizes by `e2e/table-fit.spec.ts`; Norman tries it on a phone. Afterwards 5 and 6 players got the slim atlas device (a long End turn bar between the tiles). Details in [docs/battlefield-design.md](docs/battlefield-design.md#built-in-step-5f).
  - [x] **Back button (before 5g).** Built on 2026-12-16; left: Norman tries it on an Android phone, since Chrome's handling of history entries can't be
    fully tested here. Android's back button (and Safari's swipe back) never leaves the app by accident. What back does, first match wins:
    an overlay is open (sheet, menu, player window, dialog, QR scanner): it closes, and the scanner's camera goes off. In an area that is not home
    (Atlas, Chronicle, Settings): home. On an inner screen, today only Battlefield's end screen: what "Back to game" does (Norman 2026-12-16). At home (the
    Battlefield tab, also during a game): "Press back again to exit" for 2 seconds; a second press in that time leaves, a tap or the end of the 2 seconds puts the guard back.
    `src/ui/back-button.ts` adds history entries only after the first tap (on pointerup, when a touch counts as a tap for the browser)
    and without the address's #, so a join link never returns; a step back onto an address with a # is a link being opened, no back press. Home is "the first screen":
    `App.svelte` answers "am I at home?", so 5g changes only that answer. Back closes the newest overlay or open card through `close-on-back.ts`.
    In Chrome back goes to the app's one CloseWatcher, opened again after each press, and one guard entry waits for the press that leaves; Chrome skips an
    entry added without a tap, so with entries alone a second Back in a row left the app (et-5). Outside Chrome (Safari, Firefox) the history holds one
    entry per level, screens (`src/screen-levels.ts`), overlays and cards, so Safari's swipe shows the screen below (et-24). The message is a tap-through pill low on the screen, above the tab bar or, in a game, between the big numbers
    and the small fields. Tested with simulated back presses (`e2e/back-button.spec.ts`), also with several fingers down and during a hold.
  - [x] **5g. Look:** the atlas device as home screen and its window for a new game, the first-start OLED question, AMOLED mode, commander art on
    the tiles. Settings gets the switches for OLED mode, the home screen (atlas device or tab bar) and commander art.
    In three parts (2026-12-16), briefs in [work-packages/](work-packages/README.md):
    - [x] **Part 1. Home:** the atlas device as home with the half-visible way back, the window for a new game, the device behind the round button, the home screen switch.
      Built on 2026-12-16, tried in Chromium, also press and slide with several fingers down (`e2e/home.spec.ts`); left: Norman tries it on a phone. Back's "am I at home?"
      now means the atlas device (with the tab bar, Battlefield). Details in [docs/battlefield-design.md](docs/battlefield-design.md#built-in-step-5g-part-1).
    - [x] **Part 2. AMOLED mode:** the first-start OLED question, AMOLED mode, the OLED switch, burn-in measured in the real app.
      Built on 2026-12-16, tried in Chromium, also with several fingers at once (`e2e/amoled.spec.ts`); burn-in measured with `tools/measure-burn-in.mjs`. Left: Norman tries it
      on a phone. Details in [docs/battlefield-design.md](docs/battlefield-design.md#built-in-step-5g-part-2).
    - [x] **Part 3. Art:** commander art on the tiles and its switch, looked up on each phone; 6f uses the same lookup.
      Built on 2026-12-16, tried in Chromium with Scryfall faked, also with several fingers at once (`e2e/art.spec.ts`); left: Norman tries it on a phone. The lookup is
      `src/ui/card-art.ts`: one request for a table, kept on the phone; the pictures stay in the browser's cache, not the service worker's. The artist is in the
      player's window. Details in [docs/battlefield-design.md](docs/battlefield-design.md#built-in-step-5g-part-3).
  - [x] **Table fixes from Norman's feedback** (2026-12-16): the big button in the middle (it stood 23.5 px to the right with 2 to 4 players), the
    player window a card with room round it that a tap there closes and nothing else, holding − or + counts 5 a step and slower (`COUNT_HOLD` in
    `src/ui/press.ts`), home's last-game query only while home is shown, and Reduce motion without any transition. Built and tried in Chromium,
    also with several fingers at once (`e2e/table-fit.spec.ts`, `e2e/player-window.spec.ts`, `e2e/touch.spec.ts`); left: Norman tries it on a
    phone and judges the pace of holding. Details in [docs/battlefield-design.md](docs/battlefield-design.md#table-fixes-from-normans-feedback-2026-12-16).
  - [x] **Turn order balance from one table, game modes as data** (fb-2, 2026-12-16): Norman's table (malus, scry 1, scry 2, mana by turn position for 3 to 6
    players) in one list of modes (`MODES` in `src/core/game-types.ts`), which the start screen, the tiles, the window for a new game and Settings read; Archenemy,
    Emperor and Star are listed but can't be started. A game keeps the rules it started with (`bonuses`, `commanderDamage`), a running game survives an update
    (version 3 is upgraded), Two-Headed Giant's starting life and commander damage (team total by default) are settings, and Settings has a fold with the table.
    Built and tried in Chromium, also every first player and both directions at 3 to 6 players (`e2e/table-fit.spec.ts`); left: Norman tries it on a phone.
    Details in [docs/battlefield-design.md](docs/battlefield-design.md#built-turn-order-balance-from-one-table-game-modes-as-data-2026-12-16).
  - [x] **Table rules from the architecture pass** (a-2, 2026-12-16), as Norman decided: the number of turns is the turn in which the game ended (going out on
    one's own turn passes the turn only while more than one side is left), life gained from below 0 and then commander damage corrected ends as if the damage
    had never been dealt (3 life, 5 damage, +1, the 5 corrected: 4), the draw after going out on one's own turn stays as it was (the doc now says so), and the
    app open twice on one phone: a window takes over the running game another window changed, or lets it go once it was saved there, so a game is saved once.
    The screen's wake lock is asked for once per game. Tried in Chromium with two pages of one browser (`e2e/two-windows.spec.ts`); left: Norman tries it on a
    phone. Details in [docs/battlefield-design.md](docs/battlefield-design.md#built-table-rules-from-the-architecture-pass-2026-12-16).
  - [x] **Tests and small fixes from the architecture pass** (a-3, 2026-12-16): 13 findings, each test checked against the change it guards;
    holds also end when the finger lifts on a window opened over them; deck links in capitals save; two picture lookups keep both results.
    Tried in Chromium with several fingers at once; left: Norman tries it on a phone.
  - [x] **Cleanup from the architecture pass** (a-4, 2026-12-16): Tailwind reads only `src/`, so a docs commit no longer asks phones to update;
    `.gitignore` keeps backups, moved files and keys out; Deploy publishes only the tip of `main`; the service worker is type-checked. Rules kept
    twice moved to `core` (start life, who may be second); an out at a hit that reached two limits takes the telling one; Undo leaves who goes first
    from the start screen; an own starting life survives a change of type; one rule for names in search and duplicate checks; Partner of a kind
    ("Partner—Survivors") looks only for its kind. The moving script's gate is tested and its stops name the game. What waits is in BACKLOG.md
    ("From the architecture pass"). Tried in Chromium; left: Norman tries it on a phone.
  - [x] **The table's look from Norman's phone checks** (fb-6, 2026-12-17): Two-Headed Giant's halo reaches twice as far, over both teammates'
    tiles; in AMOLED mode the big button shows as its blue orb with the small orbs and bars while they are awake, and they fade together.
    Tried in Chromium (`e2e/two-headed-giant.spec.ts`, `e2e/amoled.spec.ts`); left: Norman tries it on a phone. Details in
    [docs/battlefield-design.md](docs/battlefield-design.md#built-the-tables-look-from-normans-phone-checks-fb-6-2026-12-17).
  - [x] **Home's look from Norman's picks** (et-22, 2026-12-17): Settings on top, Chronicle left, Atlas right (the fan in that order); a
    socket where each orb rests, also under the way back; three slow dashed orbits behind the device and a vignette; "Deck Atlas" in
    Philosopher (self-hosted); a whitish groove and eight ticks on the device's ring; Two-Headed Giant's lights all blue; E3's curve on every
    motion with 2 to 8 % overshoot by a rule (`src/ui/settle.ts`); the credits roll after ten taps on the title. The small orbs' rings now
    turn on the compositor (home at rest 1 ms/s of main thread, was 55). Tried in Chromium (`e2e/home-look.spec.ts`, `e2e/home.spec.ts`);
    left: Norman tries it on a phone. Details in [docs/battlefield-design.md](docs/battlefield-design.md#homes-look-from-normans-picks-et-22).
  - [x] **No stray scroll** (et-27, 2026-12-17): the app (`main`) is fixed to the window instead of 100dvh tall, so the page itself never
    scrolls (on the Fairphone in Brave 100dvh was taller than the window: home scrolled a little, and the screen opened from it opened scrolled
    as far); each screen scrolls inside itself, as before. Tried in Chromium with a 100dvh 56 px taller than the window
    (`e2e/no-stray-scroll.spec.ts`); left: Norman tries it on a phone.
  - [x] **Chrome's zoom, the re-check's leftovers** (et-32, 2026-12-18): at 200 % the tiles on the long sides show the small field at half
    size with the life total and − and + clear of it and of the orbs, and the names keep two letters (4 and 6 players fit); the start screen's
    seats show their names at 200 % (upright where they are too low) and keep clear of "first?" at 150 %; the "same as last game" mark no
    longer looks like a button; the player window's labels are whole at 150 %, and at 200 % it shows that it scrolls. Normal size unchanged
    (412x915, pixel for pixel). Tried in Chromium (`e2e/zoom.spec.ts`); left: Norman tries it on the Fairphone at 200 %. Details in "Large
    text" in [docs/battlefield-design.md](docs/battlefield-design.md).
  - [x] **Norman's phone test of 00:40** (et-33, 2026-12-18): a commander with two faces shows its front's picture; home's rings follow the
    clock (no jump or start over after a reload, back home or waking); no white flash on a tile from turn order balance's mana or the player
    window's X; a big faint sun or moon behind End turn; the mark for whose turn it is covers that tile's angle from the middle (a quarter
    with 4 players); − and + in the middle of their half, clear of scry and mana also at Chrome's zoom. Tried in Chromium; left: Norman tries
    it on a phone. Details in "Norman's phone test, 2026-12-18 00:40" in [docs/battlefield-design.md](docs/battlefield-design.md).
  - [x] **The night's small leftovers** (et-37, 2026-12-18): after "Merge for good" the page of the one that stays, and a second tap meanwhile
    does nothing (E2-1); Settings sideways uses the whole height (E1-3); a life total of three digits keeps clear of − and + at every size;
    at 200 % the tiles at the ends fit with 2, 3 and 5 players, the start screen's arrow no longer covers "40 life" and the duel window's
    Close stays round; the player window's labels fit their cells in any font, and partners' Tax cell reads as one. Normal size unchanged
    (412x915, pixel for pixel with two digits) but for the window's labels in narrow cells. Tried in Chromium; left: Norman tries it on a
    phone. Details in "Small leftovers (et-37)" in [docs/battlefield-design.md](docs/battlefield-design.md).
  - [x] **Tester round 2** (et-38, 2026-12-18): the big button's words fit it at any size (the plane's name on one line with "…" on the slim
    bar and on a small round button); turn order balance fits at Chrome's 150 and 200 % with 3 to 6 players (scry and mana half their size
    beside the life total or in the corner at 200 %); the slim bar's turn mark has round ends; commander art's line keeps between − and + at
    150 %; the pick list of a merge names whose phone can; Merge for good merges with a touch-only tap; Update at 200 % was already free
    (et-35). 412x915 unchanged with 2 to 4 players; with 5 and 6 only the slim bar. Tried in Chromium; left: Norman tries it on a phone.
    Details in "Tester round 2 (et-38)" in [docs/battlefield-design.md](docs/battlefield-design.md).
  - [x] **Polish extras** (et-39, 2026-12-18, Norman's picks P10 to P14 from the audit): chip rows that scroll fade out at the edge where they
    go on (Atlas, Chronicle); a long deck name in Chronicle takes two lines; "Still in" is the last, quiet button in the row of ways out;
    the Planechase window keeps its size while the text's box ends with the text, and "Read the card" is a quiet pill with the die and
    Planeswalk; merging a deck says "Merge Yuriko". 412x915 unchanged elsewhere. Tried in Chromium; left: Norman tries it on a phone.
    Details in "Polish extras (et-39)" in [docs/battlefield-design.md](docs/battlefield-design.md) and the Atlas and Chronicle docs.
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

  Done: a whole game night is recorded without Lifetap.
- [x] **6. Atlas.** List of decks, deck page, adding a deck, triangle map, from [docs/atlas-design.md](docs/atlas-design.md) and its mockups (approved 2026-12-16).
  Split with Norman on 2026-12-16; each part ends with something to try on a phone.
  - [x] **6a. Deck list:** rows (name, owner, main style, bracket, record, style bar) from the database, "No style yet" folded at the end, search with
    player and style chips. Matching and the deck record in `core`, with tests. Grey squares instead of art until 6f.
    Done: in the data the script moved over, a deck is found by player and by style on a phone.
    Built on 2026-12-16, tried in Chromium with a made-up group, also chips pressed with several fingers at once (`e2e/atlas.spec.ts`); left: Norman tries it on a
    phone with the data the script moved over. Details in [docs/atlas-design.md](docs/atlas-design.md#built-in-step-6a).
  - [x] **6b. Deck page:** style, bracket, record, played by others, the link; "Change the deck" only for whoever may.
    Done: a deck's record on the phone is the same as on the old page.
    Built on 2026-12-16, tried in Chromium with a made-up group, also rows and Back pressed with several fingers at once (`e2e/atlas.spec.ts`); left: Norman
    tries it on a phone and compares a deck's record with the old page. "Change the deck" is shown disabled until 6c. Details in
    [docs/atlas-design.md](docs/atlas-design.md#built-in-step-6b).
  - [x] **6c. Adding and changing a deck:** the form as in the mockup, with the duplicate box and "add it anyway", short name, bracket, link, delete. The
    new-deck form and the Scryfall search move from `features/battlefield` to `src/ui`, and Battlefield uses them from there.
    Done: a deck is added on a phone in under a minute and arrives on the second phone.
    Built on 2026-12-16, tried in Chromium with a made-up group, also pressed with several fingers at once (`e2e/deck-form.spec.ts`), and sent to a second
    simulated phone over Wi-Fi (`e2e/wifi.spec.ts`). Adding takes 3 taps and the commander's name. Left: Norman tries it on a phone and sees it arrive on the
    second one. Details in [docs/atlas-design.md](docs/atlas-design.md#built-in-step-6c).
  - [x] **6d. Entering the style:** − and + in steps of 5 with holding, "left to give", the small map. The map geometry (corners, midrange as m/3, zones) in
    `core`, with tests. Done: a style is entered one-handed on a phone, also with several fingers at once, and the dot lands where the old page put it.
    Built on 2026-12-16, tried in Chromium with a made-up group, also held and pressed with several fingers at once (`e2e/deck-style.spec.ts`); a test
    checks the dot against the old page's formula. `HoldButton.svelte` and `press.ts` moved to `src/ui`. Left: Norman tries it on a phone. Details in
    [docs/atlas-design.md](docs/atlas-design.md#built-in-step-6d).
  - [x] **6e. Triangle map:** the Map view with the 24-pixel tap, "Which one?", the card that keeps its place, names only when filtered, the line for decks
    without a style; on a computer map and list side by side, pointing links them. Done: a tap never moves the page.
    Built on 2026-12-16, tried in Chromium with a made-up group on a phone, a small phone and a computer, also with several fingers at once on the map
    and the card; a test checks that taps leave the scroll place as it was (`e2e/deck-map.spec.ts`). Where names go is `placeNames` in
    `src/core/deck-map.ts`, with tests. Left: Norman tries it on a phone. Details in [docs/atlas-design.md](docs/atlas-design.md#built-in-step-6e).
  - [x] **6f. Commander art:** picture from Scryfall, looked up on each phone and kept there, filled in later when offline. If 5g has built
    that lookup for the tiles already, 6f only uses it. Done: art in the list, card and deck page; grey squares in airplane mode, art once online.
    Built on 2026-12-16, tried in Chromium with Scryfall faked: online, offline, coming online later, also rows and the card pressed with several
    fingers at once (`e2e/atlas-art.spec.ts`). The lookup is the tiles' `src/ui/card-art.ts`; the square is
    `src/ui/CommanderArt.svelte`, plain grey until the picture is there (the colour stripes were dropped with Norman on 2026-12-16). The artist is on the deck page. Left: Norman tries it on a phone, in
    airplane mode and back online. Details in [docs/atlas-design.md](docs/atlas-design.md#built-in-step-6f).

  Done: a deck is added on a phone in under a minute and shows up on the map.
  All six parts built by 2026-12-16; left: Norman adds a deck on a phone and finds it on the map.
- [ ] **7. Chronicle.** Ranking, player pages, list of games, a game's page, how games are won, from
  [docs/chronicle-design.md](docs/chronicle-design.md). Mockups approved on 2026-12-16; adding a game afterwards moved to Later the same day.
  Split into five parts with Norman on 2026-12-16:
  - [x] **7a. Rules,** without screens: order and places in `ranking` (at the same percentage fewer games first; only the same games too share a
    place: 1, 1, 3), and saving refuses a game without a winner or a draw. Done on 2026-12-16, with tests for both: `ranking` in `src/core/ranking.ts`,
    `saveGame` in `src/db/finish-game.ts`. The moving script stops on an old game that is neither a draw nor has a winner and names it; Norman fixes it
    on the old page and runs the script again. [docs/data-and-sync.md](docs/data-and-sync.md) describes live games and games from the old page.
  - [x] **7b. Ranking:** the switch Players | Decks | Games, the table-size and year chips, players and decks below the line, the luck line, your own row.
    A deck opens its page in Atlas once step 6 has built it. Done: with the real data, games and wins are the same as on the old page.
    Built on 2026-12-17, tried in Chromium with made-up groups, also pressed with several fingers at once (`e2e/chronicle.spec.ts`), which also runs the
    script on the made-up backup and compares every player's and own deck's games and wins with the old standings. A game counts for the year of its
    evening (`eveningOf` in `src/core/evening.ts`). Games in the switch comes with 7d, the "?" with its backlog task. Left: Norman compares the ranking
    with the old page on a phone, with the data the script moved over. Details in [docs/chronicle-design.md](docs/chronicle-design.md#built-in-step-7b).
  - [x] **7c. Player page:** total and place, table sizes, own and borrowed decks, Against.
    Built on 2026-12-17, tried in Chromium with a made-up group, also pressed with several fingers at once (`e2e/player-page.spec.ts`). Against
    (`src/core/player-page.ts`) leaves draws out and has tests for Two-Headed Giant, draws and a merged player. A tap on an opponent opens
    their page on top; back goes page by page to the ranking with its chips, and from a deck's page in Atlas back to the player's page.
    Left: Norman tries it on a phone. Details in [docs/chronicle-design.md](docs/chronicle-design.md#built-in-step-7c).
  - [x] **7d. Games:** the list by night, a game's page, changing the winning move and the note.
    Built on 2026-12-17, tried in Chromium with a made-up group, also pressed with several fingers at once, and the winning move and the note
    written on one phone reached the other over the simulated Wi-Fi (`e2e/games.spec.ts`). A night runs until 6 in the morning by
    `eveningOf`, tested at midnight, 05:59, 06:00 and both changes of the clocks (`src/core/nights.ts`). Left: Norman tries it on a phone.
    Details in [docs/chronicle-design.md](docs/chronicle-design.md#built-in-step-7d).
  - [ ] **7e. How games are won.** Decide with Norman first, from live games (see [BACKLOG.md](BACKLOG.md)). The "?" beside the ranking's heading
    follows once its backlog task is decided.

  Done: with the real data, games and wins are the same as on the old page.
- [x] **The group's name** (g-1, 2026-12-17), the first step of [docs/groups-design.md](docs/groups-design.md): the record `group/this` with
  `name`, shared and merged like any record, which everyone may rename (the newest name wins); starting a group in Settings in two steps (the
  group's name, then yours) that ends with "Add your decks" and "Invite the others"; the name under "Deck Atlas" at home; Rename in Settings; the
  moving script takes the name as its second argument. No code for groups without a name. Built and tried in Chromium, also pressed with several
  fingers at once, and a rename made on a second simulated phone reached the first over Wi-Fi (`e2e/group-name.spec.ts`). Left: Norman tries it
  on the phones. Details in section 7 of [docs/groups-design.md](docs/groups-design.md).
- [x] **Several groups on one phone** (et-28, Norman 2026-12-17: now): a database per group, `deck-atlas` the first group's and untouched,
  another's `deck-atlas-<group id>`; Settings lists the groups (a tap on another switches, which starts the app anew; never during a game), a
  "+" at the top right to scan a QR code, type a key or start a group, a dashed "No group yet" without one; home's name opens the list with two
  or more; Last table per group; leaving deletes the group's database; only the open group shares, and a file or link of another group on the
  phone says which. Tried in Chromium (`e2e/several-groups.spec.ts`: a database written as before opens untouched, two groups stay apart, two
  phones in different groups don't connect). Left: Norman tries it on the phones. Details in section 10 of
  [docs/groups-design.md](docs/groups-design.md). Hardened from the night tester's findings (et-35): Start acts once and empty databases go
  at the next start, a broken key in a link says so on Join, a window still in the old group follows the other window, the waiting page says
  why, the old alias after joining again, the list keeps its rows, the field is ready, the update bar above the way back
  (`e2e/groups-hardening.spec.ts`). Left: Norman tries it on a phone.
- [x] **Less text on every screen** (tx-1, Norman 2026-12-17): Home, Battlefield, Atlas, Chronicle and Settings cut down; self-explanatory
  things lost their text, warnings that protect data are shorter but stay where the risk is, and what needs explaining is behind one shared
  "?" (`src/ui/Help.svelte`, opened as the finger lifts, closed by Back or a tap beside it): turn order balance (new game and Settings, where
  it replaced the fold), counting in the player's window, the deck's style, Display and sharing by file. The fan content notice and credits
  keep their wording. Tried in Chromium, the "?" also with another finger down (`e2e/touch.spec.ts`). Left: Norman tries it on the phones
  and says what to put back. Details in "Less text (tx-1)" in [docs/battlefield-design.md](docs/battlefield-design.md),
  [docs/atlas-design.md](docs/atlas-design.md), [docs/chronicle-design.md](docs/chronicle-design.md) and section 8 of
  [docs/groups-design.md](docs/groups-design.md).
- [ ] **8. Moving in.** Restoring deleted things, the "unofficial fan content" notice. Then publish, move the group's data over, make the old
  page read-only, and delete `tools/move-old-data/`.
  - [x] **Restoring deleted decks, deleting one for good** (8a, Norman 2026-12-16): only decks; games and players can't be deleted, merges stay
    final. A folded "Deleted decks" at the end of Atlas's list, shown only when there is one; a deleted deck's page has Restore and "Delete for
    good" (which asks first), for whoever may change the deck. Restore is an edit newer than the delete. "For good" (`goneAt`, Dexie version 3)
    wins whole over every version without it, whatever the times, so neither a phone that restored it meanwhile nor an old backup brings it back;
    a deck without games is wiped down to what sync needs. Built on 2026-12-17, tried in Chromium with the made-up group, also pressed with
    several fingers at once (`e2e/deleted-decks.spec.ts`); two phones that disagree in either order in `src/db/deleted-decks.test.ts`. Left:
    Norman tries it on the phones, also restoring on one while the other is away and then sharing. Details in "Restoring and deleting for good"
    in [docs/data-and-sync.md](docs/data-and-sync.md#restoring-and-deleting-for-good) and "Built in 8a" in
    [docs/atlas-design.md](docs/atlas-design.md#built-in-8a).
  - [x] **The "unofficial fan content" notice** (fb-5, Norman 2026-12-17): Wizards' wording, unchanged, in Settings → About under "Notice" (et-20; under "Credits" in et-19),
    with "Fan Content Policy" linking to the policy, and in the README's "Credits" with a line that card names and art belong to Wizards and
    aren't covered by the MIT licence; `LICENSE` stays. The small art in Atlas's list, under the map's card and in Chronicle's deck standings
    has one line "Art from Scryfall. ™ & © Wizards of the Coast" at its foot. Built and tried in Chromium (`e2e/settings.spec.ts`,
    `e2e/atlas-art.spec.ts`, `e2e/chronicle.spec.ts`). Left: Norman reads Scryfall's two pages once and tries it on a phone. Details in
    [docs/fan-content.md](docs/fan-content.md).
  - [x] **The key as a QR code with a scanner.** Built on 2026-12-16, tried in Chromium with a canvas as the camera (`e2e/qr-code.spec.ts`):
    scanning joins, another code is refused, a refused camera, no camera, Back, the camera stops, a link only fills in the field. Left:
    Norman tries it on real phones (see "Norman's part"). Details in "Group" in [docs/data-and-sync.md](docs/data-and-sync.md#group).

## Later

Statistics from final places (2nd, 3rd, 4th are known for every live game from step 5, but don't count in the ranking), removing a
member (a new group key that everyone else enters), life charts (the data is
recorded from step 5), trends, sharing over a hotspot (see [BACKLOG.md](BACKLOG.md)), Emperor, Star and Archenemy, adding a game afterwards
(also team games) in a careful way, like an admin (see [docs/chronicle-design.md](docs/chronicle-design.md)), dice and mana buttons, plane cards, following a running game on another phone.

## Not doing

From the old page: Verified, "This is me", +/− and the "any pilot / owner only" switch, decks that are only a name, the AI prompt, pasted deck
lists, uploaded pictures, land counts and other numbers, theme, key cards and game plan.

Admin rights, importing old backups in the app, a separate backup format, merging two recordings of the same game, accounts, any
server that holds or passes on group data (also an encrypted mailbox or relay; decided 2026-12-15), an always-on Raspberry Pi,
Bluetooth (web apps can't link two phones with it), tournaments, card collections, who caused ordinary life loss.
