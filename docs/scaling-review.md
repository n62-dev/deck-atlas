# Scaling review

Written on 2026-12-16, from the code at commit 6993010. A review only: nothing in `src/` was changed. It looks for **assumptions that hurt when
something grows**: more game modes, more players at a table, more games over the years, more kinds of record and entry, newer and older app
versions side by side, more groups. General style and architecture are another session's review.

Each suggestion is marked:

- **now**: small, and worth doing before more is built on top of it;
- **with X**: belongs in an already planned package (fb-2 turn order and game types, fb-3 device family, g-1 group name, 7b to 7d Chronicle);
- **only when Y**: don't build it until Y happens. Written down so that Y isn't a surprise.

## What grows, and how fast

| What | Today | Likely later | When it hurts |
|---|---|---|---|
| Game modes | 3 | Emperor, Star, Archenemy are under "Later"; the device family mockup shows up to 7 orbs | the first mode that isn't Free-for-all, Duel or Two-Headed Giant |
| Players at a table | 2 to 6 | 6 is the phone's limit for tiles; stored games allow 8 | a 7th seat, or Two-Headed Giant with 6 (three teams) |
| Games | 16 from the old page | at 3 games a night and 50 nights a year, about 150 a year: 600 after 4 years, 1000 after 7 | the reads and the Wi-Fi exchange below, slowly |
| Players and decks | 5 players, 20 decks | every guest stays a player for good; decks grow by a few a year per person | long pickers, a crowded map; no code limit |
| App versions in use at once | 1 | a phone that wasn't opened for weeks still runs an old version | every new kind of entry or field, and every change to the running game |
| Groups on a phone | 1 | a second one "when someone is in a second group" | covered by [groups-design.md](groups-design.md) |

Size of a game, measured with made-up timelines (2026-12-16): about 14 kB stored with 200 entries, 26 kB with 400. 600 such games are 8 MB in the
database and 1.1 MB compressed (the file and Wi-Fi); 1000 games with 400 entries are 26 MB and 3.3 MB. Copying 1000 games in memory, which is
what IndexedDB does when it hands them over, took about 0.5 s on a computer for 1000 games of 200 entries; a phone is slower.

## Top findings

| # | Finding | How bad | Mark |
|---|---|---|---|
| 1 | Home's last game reads every game, all the time, also during a game | the table phone pauses longer with every year of games | **now** (tiny), index **with g-1** |
| 2 | An update that lands mid-game throws the running game away | a lost game at the table | **with fb-2** |
| 3 | Replaying a game uses today's rules, and silently drops what no longer fits | rule changes rewrite running and old games; the 2nd scry seat breaks | **with fb-2** |
| 4 | The game type is guessed, not kept; "has teams" means "Two-Headed Giant rules" | a new mode is saved and played as the wrong one | **with fb-2**, part **only when** |
| 5 | Exact field counts in `isResult` and `isEntry` | one new field hides whole games on older phones | **with fb-2** (where the bonuses go) |
| 6 | A new kind of record touches 7 places, one of them silently | the group name gets its permission by accident | **with g-1** |
| 7 | The seat limit is written in 7 places, with three different numbers | a 7th seat crashes the window for a new game | **with fb-2** |
| 8 | Sharing sends everything to every phone at every connect | grows with games × phones | **only when** measured too slow |
| 9 | The year chip uses the calendar day, nights end at 6 in the morning | a New Year's game is in two different years | **with 7b / 7d** |
| 10 | The ranking only knows the number of sides | a lopsided mode would count as a duel | **only when** such a mode comes |

### 1. Home's last game reads every game, all the time

- `src/App.svelte:40` keeps `live(() => readLastGame(db))` open for as long as the app runs, also while a game is on the table and home isn't shown.
- `src/db/last-game.ts:7` reads all games, with their whole timelines, to find one. A live query runs again after **every** write to games, players or
  decks, so after every Wi-Fi message that brings something.
- `docs/data-and-sync.md` measured the longest pause while receiving: 0.1 s with 100 long games, 0.4 s with 600, although every message holds the same
  50 records. A cost that grows with the whole database fits that; this query is the likely part of it (not proven).
- When a phone joins, 1000 games arrive in 20 messages, so the table phone reads all games 20 times per phone that joins.

**Fix, now:** open the query only while home is shown (inside `Home.svelte`, or under `{#if area === null}`). One file, no stored data.
Done on 2026-12-16: `App.svelte` opens it while `area` is home and closes it otherwise.
**With g-1** (which raises Dexie to version 2 anyway): an index on `playedAt` (`games: 'id, playedAt'`), and `readLastGame` reads only the newest
games until one isn't deleted. No upgrade code: Dexie builds the index.
**Only when** Atlas or Chronicle feel slow with ~1000 games (`src/db/deck-list.ts:9`, `:18`, and 7b's ranking read all games too): keep timelines
in a table of their own on the phone, so lists read only results. The shared record stays as it is. Measure first: the existing measurement with
1000 and 2000 games, also with Atlas open.

### 2. An update mid-game throws the running game away

- `src/db/running-game.ts:56`: a saved running game whose `version` isn't exactly 3 is ignored, and the table is empty.
- The service worker waits "until the app is closed" (`offline/service-worker.js:14`). Android closes a browser in the background often, so a game
  can start on one version and resume on the next.
- fb-2 changes the running game's setup (the bonuses each seat gets). Raising `VERSION` for that loses every game running at that moment.

**Fix, with fb-2:** read version 3 and turn it into version 4 (an upgrade step, like Dexie's), instead of refusing it. A test loads a version-3
game and finds it running. This is folder rule 4 ("an upgrade step and a test that opens old data"), applied to `localStorage` too. The same
for "Last table" (`:96`).
Done on 2026-12-16 with fb-2: `upgrade` in `src/db/running-game.ts`, tested with frozen version-3 games (`src/db/frozen-games.test.ts`). "Last table" kept
version 1, which already had the mode; its fallback asks the list of modes.

### 3. Replays use today's rules

- `resume` (`src/core/running.ts:21`) replays every entry through `fit`, and drops the ones that don't fit **now**. `fit` for `scry` and
  `bonus-mana` asks `bonusesLeft`, which asks today's `bonusesAt`. So when fb-2 moves the scry from the 3rd to the 4th seat at 5 players, an old
  game's `scry` entry is dropped on replay, and a running game loses it after the update. This is why fb-2 says "a game saves its own rules";
  here is where it bites.
- `used` is one flag per bonus for the whole table (`src/core/table.ts:84`, `:109`, `:282`). Norman's table gives two seats a scry at 5 and 6
  players (scry 1 and scry 2). The first one tapped hides the other.

**Fix, with fb-2:**
- The setup carries everything the rules need: what each seat gets, its side, its poison limit. `core/table.ts` reads the setup and never the
  type or the rule table. A running game stores that setup, a finished game stores what each seat got, and replays use what was stored.
- `used` per seat (or worked out from the seat's own entries).
- A test with **frozen games**: a few finished and running games as saved by today's version, kept as data in the tests, that must replay to the
  same table after every change. That catches the next rule change too.

Done on 2026-12-16 with fb-2: the setup holds the balance row (by place in the turn order), the poison limit and how commander damage counts; `used` is per
seat; the frozen games are `src/db/frozen-games.test.ts`. The poison limit of a finished game still comes from its mode.

### 4. The type is guessed; teams mean Two-Headed Giant

- The running game doesn't keep its type: `start` gets `type` (`running-game.svelte.ts:23`) but `TableSetup` has no place for it. `saveGame` then
  guesses it from teams and seat count (`src/db/finish-game.ts:29`). A fourth mode with 4 seats and no teams would be saved as Free-for-all.
- Rules hang on "some seats share a side" instead of on the mode: shared life, shared poison and poison 15 (`core/table.ts:93`), turns by team,
  direction always clockwise (`Start.svelte:115`), teams as left column against right column (`table-layout.ts:99`), "Team A/B"
  (`StartTable.svelte:124`), the team colour round the device (`App.svelte:122`, `seatLights`).
- Emperor and Archenemy have teams that **don't** share life. Two-Headed Giant with 6 players has three teams, which left against right can't
  give.

**Fix, with fb-2:** keep `type` in the running game's setup and copy it into the game; the registry holds starting life and the poison limit
(today `life` is there, the poison limit isn't). fb-2's list already names `finish-game.ts`, `running-game.ts:99`, `Start.svelte` and `App.svelte`.
**Only when** a mode with teams that don't share life, or 2HG with 6, is wanted: the registry says what a team shares and which seats form one, per
player count. Not before.
Done on 2026-12-16 with fb-2: the running game keeps `type` (beside the setup), and the game saves it. The list holds teams and what they share as data;
table code still treats "shares a side" as Two-Headed Giant's sharing until a mode with other teams is built.

### 5. Exact field counts decide what older phones can read

- A record's unknown **top-level** fields are ignored by an older phone (`readStored`, `src/core/merge.ts`), and come back after its update:
  designed and safe.
- But `isResult` wants exactly 5 fields (`src/core/fields.ts:88`), `isSeat` exactly 3 (`:98`), and `isEntry` exactly the fields of its kind
  (`src/core/timeline.ts:83`). One more field there, or a new kind of entry, makes the **whole game** unreadable on an older phone. It is left out
  of its ranking until it updates. A phone that gets the game only through an older one gets it without the new field until it meets a newer one.

**Fix, with fb-2:** store what each seat got as a **new top-level field of the game** (for example `bonuses`), not inside `result`, not inside an
existing entry. The `scry` entry keeps its shape; how much to scry comes from the stored bonuses. Write the rule into `docs/data-and-sync.md`:
"Never add a field to `result`, a seat or an existing kind of entry. Add a top-level field, or a new kind of entry, and say what an older phone
sees." See decision 2 for the alternative.
Done on 2026-12-16 with fb-2: `bonuses` and `commanderDamage` are top-level fields; the rule is in `docs/data-and-sync.md`.

### 6. A new kind of record touches 7 places

Adding `group` in g-1 means: `Records` and `FIELDS` (`src/core/fields.ts`), the regex in `kindOf` (`:67`), `KINDS` in `src/db/receive.ts:6`, the
counts in `receive.ts:25`, the table and version in `src/db/database.ts:25`, and the words in `src/features/settings/summary.ts`. The compiler
catches the counts; it doesn't catch `KINDS` or the regex.

Permission: `src/db/edit.ts:55` tells a game by `'result' in record`; everything else goes to `mayEdit`, which takes `record.player` or the
record's own id as the owner (`src/core/permission.ts:18`). A `group` record has no owner, so `!owner?.usesApp` (`:14`) lets everyone edit it.
That is g-1's rule, but by accident.

**Fix, with g-1:** `KINDS` from `Object.keys(FIELDS)`, the regex from `KINDS`. Who may edit as one `Record<Kind, …>` in `core/permission.ts`
(players and decks: the owner or everyone; games: three fields; group: everyone), so a new kind doesn't build until someone decides.

### 7. The seat limit, seven times

| Where | Limit |
|---|---|
| `src/core/game-types.ts:25` `PLAYER_COUNTS` | 2 to 6, by hand next to the registry's `counts` |
| `src/core/fields.ts:90`, `:99` | 2 to 8 seats, side 0 to 7 |
| `src/core/timeline.ts:53` `SEAT` | 0 to 7 |
| `src/db/running-game.ts:30`, `:96` | 2 to 6 |
| `src/features/battlefield/table-layout.ts:84` `AROUND` | 2 to 6, a `Record<number, …>` the compiler doesn't check: 7 crashes `seatLights` |
| e2e and unit tests | counts written out by hand in 12 places |

8 for stored data is deliberate (old page). The rest should follow the registry.

**Fix, with fb-2:** `PLAYER_COUNTS` worked out from the registry's counts; one `MAX_SEATS` (8) in `core` for stored data, used by `fields.ts` and
`timeline.ts`; the running game checks against the registry. A unit test that every count the registry offers has `placesFor`, `rowsFor` and
`AROUND`; tests loop over the registry's counts instead of a written-out list. **With fb-3:** the type orbs' places worked out from the number of
types, as the mockup already does, and a test with the most types that fit.
Done on 2026-12-16 with fb-2 (the fb-3 part is fb-3's): `PLAYER_COUNTS` and `MAX_PLAYERS` in `game-types.ts`, `MAX_SEATS` in `records.ts`; the unit tests
loop over `PLAYER_COUNTS`. The e2e tests still list counts by hand.

### 8. Sharing sends everything, every time

- On connect, each phone sends everything to each new phone (`src/sync/connection.ts:78`), in messages of 50 records (`:27`). What is new is passed on
  to all others (`src/nearby.svelte.ts:22`). Every received record is compared field by field; for an unchanged game this compares two whole
  timelines as text (`src/core/merge.ts:37`).
- With 5 phones and 1000 games, every phone receives about 4 × 20 messages when the evening starts, each one a database transaction.
- Norman decided "sending everything is simpler" (data-and-sync.md), and with finding 1 fixed it should last for years.

**Only when** the measurement shows a pause at the table of more than about half a second: first a list of ids with their newest edit time, then only
what differs. That changes the protocol and needs an older-phone story. See decision 1.

Done on 2026-12-16 with fb-4, which Norman wanted now rather than later: the measurement is `tools/measure-sharing/run.mjs`, the lists and the
older-phone story are in "What a connect sends" in [data-and-sync.md](data-and-sync.md). The newest edit time alone wasn't enough: each record's
list entry is a fingerprint of all its edit times and values.

### 9. Year and night disagree

`pick` takes the calendar year (`src/core/ranking.ts:73`). 7d's list of games groups by night, which ends at 6 in the morning. A game at 00:20
on 1 January is in the old year's last night, but in the new year's ranking.

**Fix, with 7b or 7d:** one function in `core` for "the evening a game belongs to"; the year chip uses its year. Small, but 7b comes first, so
whichever package is first builds it. See decision 3.

### 10. The ranking knows only sides

`resultsOf` counts a game by its number of sides (`src/core/ranking.ts:52`), and `winRate` assumes sides of equal strength. Two-Headed Giant as 2
sides was decided. Archenemy (1 against 3) is also 2 sides, and would count as a duel.

**Only when** such a mode comes: a field in the registry that says how its games count (or that they don't). `resultsOf` is already the one place
that decides; keep it that way.

## Smaller findings

| Where | What | Mark |
|---|---|---|
| `Tile.svelte:128`, `StartTable.svelte:132`, `changes.ts:35`, `NewGame.svelte:45`, `BattlefieldSettings.svelte:55`, `core/preferences.ts:12` | "Scry 1", "1 mana", "the 3rd player scries 1", "(Free-for-all)" written by hand; anything but `scry` is drawn as mana | done with fb-2: words from `BONUSES` and the list of modes |
| `core/preferences.ts:62` | the saved number of players is checked against Free-for-all's counts | done with fb-2: against `PLAYER_COUNTS` |
| `core/timeline.ts:88` `AIDS` | a list beside `SHAPES`; a new kind of entry that is an aid but is forgotten here is saved with every game | **only when** a new kind of entry comes: put `aid: true` next to its shape, so each kind says it |
| `PlayerWindow.svelte:71` | the ways to go out are listed by hand; a new `KNOCK_OUT_HOWS` entry gets a gravestone (`GRAVES` is checked) but no button | **only when** a new way to go out comes: build the list from `KNOCK_OUT_HOWS` |
| `Sheets.svelte:98`, the deck picker | every player and deck ever, by name; guests pile up | **only when** the lists feel long: who played lately first |
| `core/last-game.ts:13`, `:33`, and all screens | one language, words in `core` too | **only when** a second language is wanted; no layer before |
| `src/sync/connection.ts:11` `RELAYS` | a fixed list; a phone that wasn't updated for months meets the others only on a relay both lists still have | **only when** a relay goes away: keep replacing one at a time, as the comment says |

## Checked and fine

- `fit`, `apply` and `describe` are switches with a return type, so the compiler refuses a kind of entry without its case. `SHAPES`, `HOW`,
  `GRAVES`, `ICONS` and `Received` are typed per kind. `MOVE_TYPES` has a test against `WINNING_MOVE_TYPES`.
- Merging, `readStored` and `create` go through `FIELDS`, so a new field is one entry there.
- Turns (`turnPosition`, `nextSeat`, `nextTeam`) and the layout (`placesFor`, `rowsFor`) work for any count; only `AROUND` is a table.
- The ranking, the deck list and the map are linear or close to it in games and decks; `placeNames` is quadratic in dots, fine for hundreds.
- The QR code holds only the key, so it never grows. A file of 1000 long games is about 3 to 4 MB, fine for messengers.
- Commander art asks Scryfall for 75 names at once and keeps them per name.
- Times are milliseconds since 1970; days and nights are worked out in the phone's time zone, and 7d plans tests for a change of the clocks.
- Storage asks to be kept (`JoinOrStart.svelte:55`), so the browser doesn't clear years of data under pressure.

## Decisions for Norman

| # | Question | Recommended | Why |
|---|---|---|---|
| 1 | Keep "send everything at every connect"? | **Yes, until a measurement with 1000 and 2000 games shows a pause over half a second at the table.** Add that measurement now | It is simple and proven; finding 1 removes the likely main cost |
| 2 | A game with a new kind of entry or field, on an older phone | **Keep it as now:** the game is left out and the app says "update". Plus the rule in finding 5 | The other way (keep unknown entries, skip them when replaying) shows a game whose numbers may be wrong |
| 3 | Which year does a game at 00:20 on 1 January belong to? | **The year of its night**, so the year chip and the list of games agree | One rule for "when was it played" |
| 4 | More than 6 at a table? | **No; stored games keep allowing 8** | 6 tiles is the phone's limit; nobody asked for more |
