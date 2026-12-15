# The plan

Agreed with Norman on 2026-12-15, and rethought with him the same day from what the group needs, not from what the old page had.

An installable web app (iPhone and Android) for a Commander group: the group's decks, a life counter that records games,
and the statistics that follow. It is plug and play: no accounts, no server that holds data, nothing to set up except
entering the group key once. Every phone keeps all of the group's data. Phones share by **sending a file through any
messenger**, and directly when they are **on the same Wi-Fi**.

**Name:** Deck Atlas (decided 2026-12-15, after a survey of ~60 existing Commander tools). **Address:** `atlas.n62.dev`.
All open questions are listed in [BACKLOG.md](BACKLOG.md).

## Start here

1. **Next: clean up the data code (step 3a).** The replan made parts of it unnecessary. Remove them before building on them.
2. Then **store games and build the ranking functions (3b)**. Their stored form is settled in
   [docs/data-and-sync.md](docs/data-and-sync.md), the ranking in [docs/chronicle-design.md](docs/chronicle-design.md).
3. Still open from step 1: Norman installs the app on both phones.

No screen uses the database yet, and no phone holds real data, so stored data may still change freely.

| Design | For |
|---|---|
| [docs/battlefield-design.md](docs/battlefield-design.md) | the game table; approved, with mockups |
| [docs/atlas-design.md](docs/atlas-design.md) | decks and the triangle map |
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
| Before real data goes on phones | Set up `atlas.n62.dev` with a host (see below). |
| Before steps 6 and 7 | Look at mockups of the Atlas and Chronicle screens. |
| On moving day | Make a last backup on the old page; see "Moving over from the old page". |

**The web address.** A browser ties stored data to the address, so moving later leaves everyone's data behind. `atlas.n62.dev`
can move between hosts without that. The host only delivers the app's files and never sees group data. Recommended:
Netlify, since `netlify.toml` and `public/_headers` are already here and the repo can stay private. GitHub Pages ignores
`public/_headers` and needs a public repo on the free plan.

**The name.** Keep "Magic" out of it and of the texts around it, since it is a Wizards of the Coast trademark. Check their Fan Content Policy before the app is public.

## Screens

Four tabs at the bottom of the screen, in this order. The tab bar hides while a game is running.

| Tab | Contents |
|---|---|
| **Atlas** | list of decks with commander art, search and filters; deck page (style, bracket, record, who else played it, link); triangle map |
| **Battlefield** | the table: seat players and decks, play, end of game |
| **Chronicle** | ranking of players and decks, player pages, list of games, add or correct a game, how games are won |
| **Settings** (far right) | group (key, join), who you are, save and open a file, sharing over Wi-Fi, game defaults, restoring deleted things, credits |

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
- A game added afterwards has only players, decks, the winner or a draw, the date and a note.

### What comes over from the old page
The group's data, once, through a script outside the app: players, decks and finished games. See "Moving over from the old page"
in [docs/data-and-sync.md](docs/data-and-sync.md). Other groups start empty.

From its behaviour, only what is written in the design documents here. They replace the old page's README and plans as the reference.

### The live table
How it looks and behaves is in [docs/battlefield-design.md](docs/battlefield-design.md), with mockups. The main points:
- The Battlefield tab opens on the table itself, where players, seats and decks are chosen. After a game it returns there.
- Commander damage, the counters and K.O. are in one window per player, opened from the small field on their tile. Commander
  damage lowers life by the same amount.
- Whoever picks the first player also picks the direction of play. Turn order balance is a house rule that can be switched on.
- Planechase can be added to any type of game. Plane cards follow later.
- Black or white tiles, following the phone; commander art on them is a setting, off by default.
- Nothing may burn into the screen: the picture shifts, it never dims.
- Whoever is out gets a gravestone, and final places are saved for the statistics.

### Who may do what
Everyone in the group may add, correct, merge and delete everything. There is no admin. Deleted things can be restored.

## Structure

```
src/
  core/       rules, records, statistics. Plain TypeScript: no browser, no Svelte, no database
  db/         the only code that reads or writes the database; versions and upgrades
  sync/       exchanges changes with other phones through a small store interface; knows neither Dexie nor screens
  features/   atlas/  battlefield/  chronicle/  settings/
  ui/         shared parts: tab bar, buttons, dialogs, colours
```

There is **one database** with a table each for players, decks, games and changes. Games point to decks and players, so
standings and deck records need them together.

1. `core` imports nothing from the other folders. Features don't import each other. A test enforces this.
2. Screens don't calculate statistics or touch the database directly. They call `core` and `db`.
3. Every rule and statistic has a test. Split a file before it passes about 300 lines.
4. A change to stored data comes with an upgrade step and a test that opens old data.

How data is stored, merged and shared: [docs/data-and-sync.md](docs/data-and-sync.md).

## Steps

Each step ends with something to try on a phone. Tick it here when its "done" is met.

- [ ] **1. Skeleton.** Built, tests pass. Left: the test on two phones. The folders above; `App.svelte`, `CommanderPicker.svelte` and `PlayerCounter.svelte` split up;
  `game.ts` moved to `core`; the four tabs, with Atlas and Chronicle still empty and the life counter in Battlefield;
  Settings with credits and forty-life's licence text; our own name and icon instead of Forty Life;
  Android's back button closes panels; relative paths, so it works at any address; our own small service worker in
  `offline/` (chosen over `vite-plugin-pwa`, which adds 324 packages) with an "update available" prompt that never appears
  during a game. A test for the folder rules.
  Done: it installs on both kinds of phone and the life counter works as before.
- [x] **2. Connection test.** Done on 2026-12-15 with two Android phones; results in
  [docs/data-and-sync.md](docs/data-and-sync.md). Same Wi-Fi works. Mobile data and a hotspot don't, and a Pi at home wouldn't
  help without opening a port. Decided: files plus same Wi-Fi, no relay, no mailbox, no Pi. Not tested: an iPhone, and
  recovery after a phone was locked; both belong to step 4. `connection-test/` stays until then.
- [ ] **3. Data.** Players and decks are stored as changes with conflict rules (done 2026-12-15). Left:
  - [ ] **3a. Clean up.** Deck fields as in [docs/atlas-design.md](docs/atlas-design.md): remove the old texts and numbers, add the second
    commander, and let the style be empty (an empty one now counts as 100% midrange). Take the import of old backups out of `src/`,
    with "This is me", the `imported` mark in changes and the `extra` fields. Keep the code that reads a backup, and the old
    standings, in `tools/move-old-data/` for the script.
    Done: nothing in `src/` knows the old page, and the remaining examples in `docs/data-and-sync.md` pass as tests.
  - [ ] **3b. Games and ranking functions.** Store games, live and entered ones in the same form. Build `resultsOf`, `pick`, `winRate` and `ranking`
    from [docs/chronicle-design.md](docs/chronicle-design.md) in `core`, without screens.
    Done: example 14 and the ranking tests pass. On the made-up backup without draws and undecided games, games and wins match
    the old standings, for players and for decks played by their owner.
- [ ] **4. Sharing.** Create a group, or join one by entering its key.
  **First by file:** save a file, send it through a messenger, open it. Only missing changes are added. The same file is the backup.
  **Then over the same Wi-Fi,** with the same changes and the same merge code. Allow the chosen relays in `public/_headers`.
  **And the script** that turns an old backup into such a file, tried with the real one.
  Done: edits made offline on two phones, one of them an iPhone, end up the same on both, once by file and once over Wi-Fi. A file
  opened on an empty phone brings everything back.
- [ ] **5. Battlefield.** Built from [docs/battlefield-design.md](docs/battlefield-design.md): the table as start screen, game
  timeline with full undo that survives a reload, player window, turns, knock-outs, end of game, protection against burn-in.
  For 2 to 6 players and Two-Headed Giant.
  Done: a whole game night is recorded without Lifetap.
- [ ] **6. Atlas.** List of decks, deck page, adding a deck, triangle map, from [docs/atlas-design.md](docs/atlas-design.md). Mockups first.
  Done: a deck is added on a phone in under a minute and shows up on the map.
- [ ] **7. Chronicle.** Ranking, player pages, list of games, add or correct a game, how games are won, from
  [docs/chronicle-design.md](docs/chronicle-design.md). Mockups first.
  Done: with the real data, games and wins are the same as on the old page, and a forgotten game is added in under a minute.
- [ ] **8. Moving in.** The key as a QR code with a scanner (allow the camera in `public/_headers`), restoring deleted things, the "unofficial
  fan content" notice. Then publish, move the group's data over, make the old page read-only, and delete `tools/move-old-data/`.

## Later

Statistics from final places (2nd, 3rd, 4th are known for every live game from step 5, but don't count in the ranking), removing a
member (a new group key that everyone else enters), picking the other value after a conflict, life charts (the data is
recorded from step 5), trends, sharing over a hotspot (see [BACKLOG.md](BACKLOG.md)), Emperor, Star and Archenemy, entering team games
afterwards, dice and mana buttons, plane cards, following a running game on another phone.

## Not doing

From the old page: Verified, "This is me", +/− and the "any pilot / owner only" switch, decks that are only a name, the AI prompt, pasted deck
lists, uploaded pictures, land counts and other numbers, theme, key cards and game plan.

Admin rights, importing old backups in the app, a separate backup format, merging two recordings of the same game, accounts, any
server that holds or passes on group data (also an encrypted mailbox or relay; decided 2026-12-15), an always-on Raspberry Pi,
Bluetooth (web apps can't link two phones with it), tournaments, card collections, who caused ordinary life loss.
