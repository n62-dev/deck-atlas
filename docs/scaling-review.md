# Scaling review

Written on 2026-12-16, from the code at commit 6993010: a review only, looking for **assumptions that hurt when something grows** (more game
modes, more players at a table, more games over the years, more kinds of record and entry, app versions side by side, more groups). Shortened
on 2026-12-18 once most findings were done: each finding keeps its number (the code and docs cite them) and one line on what became of it.
The full text, with file and line references of that day, is in git (before 2026-12-18's cleanup).

## What grows, and how fast

| What | On 2026-12-16 | Likely later | When it hurts |
|---|---|---|---|
| Game modes | 3 (4 since 2026-12-25, with Archenemy) | Emperor and Star are under "Later" | a mode with other sides or turns than those |
| Players at a table | 2 to 6 | 6 is the phone's limit for tiles; stored games allow 8 | a 7th seat, or Two-Headed Giant with 6 (three teams) |
| Games | 16 from the old page | about 150 a year: 600 after 4 years, 1000 after 7 | the reads and the Wi-Fi exchange, slowly |
| Players and decks | 5 players, 20 decks | every guest stays a player for good; decks grow by a few a year per person | long pickers, a crowded map; no code limit |
| App versions in use at once | 1 | a phone that wasn't opened for weeks still runs an old version | every new kind of entry or field, and every change to the running game |
| Groups on a phone | 1 | several, built in et-28 | covered by [groups-design.md](groups-design.md) |

Size of a game, measured with made-up timelines: about 14 kB stored with 200 entries, 26 kB with 400. 600 such games are 8 MB in the database
and 1.1 MB compressed (the file and Wi-Fi); 1000 games with 400 entries are 26 MB and 3.3 MB. Copying 1000 games of 200 entries in memory took
about 0.5 s on a computer; a phone is slower.

## Findings

1. **Home's last game read every game, all the time.** Done on 2026-12-16: the query runs only while home is shown. Not built: an index on
   `playedAt` so it reads only the newest games. **Only when** Atlas or Chronicle feel slow with about 1000 games: keep timelines in a table
   of their own on the phone so lists read only results; measure first, with 1000 and 2000 games and Atlas open.
2. **An update mid-game threw the running game away.** Done with fb-2: `upgrade` in `src/db/running-game.ts` turns an older running game
   into the current one, tested with frozen games (`src/db/frozen-games.test.ts`); folder rule 4 applies to `localStorage` too.
3. **Replays used today's rules.** Done with fb-2: the setup holds the balance row, the poison limit and how commander damage counts, `used`
   is per seat, and frozen games must replay to the same table after every change. A finished game's poison limit still comes from its mode.
4. **The type was guessed; teams meant Two-Headed Giant.** Done with fb-2: the running game keeps `type` and the game saves it; the list of
   modes holds teams and what they share. Table code still treats "shares a side" as Two-Headed Giant's sharing. **Only when** a mode with
   teams that don't share life, or Two-Headed Giant with 6, is wanted: the registry says what a team shares and which seats form one.
5. **Exact field counts decided what older phones can read.** Done with fb-2: `bonuses` and `commanderDamage` are top-level fields, and the
   rule "new things go in new top-level fields" is in [data-and-sync.md](data-and-sync.md).
6. **A new kind of record touches 7 places,** one of them silently (`KINDS` in `src/db/receive.ts` and the regex in `kindOf` aren't checked
   by the compiler; the group record's "everyone may edit" came from `mayEdit` by accident). Proposed with g-1, not built: `KINDS` from
   `Object.keys(FIELDS)`, and who may edit as one `Record<Kind, …>` in `core/permission.ts`. Worth doing with the next new kind.
7. **The seat limit was written in 7 places.** Done with fb-2: `PLAYER_COUNTS` and `MAX_PLAYERS` in `game-types.ts`, `MAX_SEATS` (8, for
   stored data) in `records.ts`; unit tests loop over `PLAYER_COUNTS`. The e2e tests still list counts by hand.
8. **Sharing sent everything, every time.** Done on 2026-12-16 with fb-4 (Norman wanted it now): lists of fingerprints first, then only what
   differs; measured with `tools/measure-sharing/run.mjs`. See "What a connect sends" in [data-and-sync.md](data-and-sync.md).
9. **Year and night disagreed.** Done with 7b: `eveningOf` in `src/core/evening.ts`; a game counts for the year of its night.
10. **The ranking knows only sides.** `resultsOf` counts a game by its number of sides; Archenemy (1 against 3) would count as a duel.
    Done on 2026-12-25: `ranked` in the registry; only Free-for-all counts, and `rankedOf` in `src/core/ranking.ts` is the one place that decides.

## Smaller findings still open

| Where | What | Mark |
|---|---|---|
| `core/timeline.ts` `AIDS` | a list beside `SHAPES`; a new kind of entry that is an aid but is forgotten here is saved with every game | **only when** a new kind of entry comes: `aid: true` next to its shape |
| `PlayerWindow.svelte` | the ways to go out are listed by hand; a new `KNOCK_OUT_HOWS` entry gets a gravestone but no button | **only when** a new way to go out comes: build the list from `KNOCK_OUT_HOWS` |
| the seat, player and deck pickers | every player and deck ever, by name; guests pile up | **only when** the lists feel long: who played lately first |
| `core/last-game.ts` and all screens | one language, words in `core` too | **only when** a second language is wanted; no layer before |
| `src/sync/connection.ts` `RELAYS` | a fixed list; a phone not updated for months meets the others only on a relay both lists still have | **only when** a relay goes away: replace one at a time |

The words for bonuses and the saved number of players were done with fb-2. Checked and fine on that day: the entry switches are typed per
kind, merging goes through `FIELDS`, turns and layout work for any count, the ranking, list and map scale, the QR code holds only the key.

## Decisions for Norman (2026-12-16), as recommended and built

1. Keep "send everything at every connect" until a measurement shows a pause over half a second. Overtaken: Norman wanted finding 8 now (fb-4).
2. A game with a new kind of entry or field on an older phone: keep as it is (the game is left out and the app says "update"), plus the rule
   in finding 5.
3. A game at 00:20 on 1 January belongs to the year of its night (finding 9).
4. No more than 6 at a table; stored games keep allowing 8.
