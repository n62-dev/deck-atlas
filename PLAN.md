# The plan

Agreed with Norman on 2026-12-15, after an independent review and a connection test on real phones.

An installable web app (iPhone and Android) for a Commander group: the group's decks, a life counter that records games,
and the statistics that follow. It is plug and play: no accounts, no server that holds data, nothing to set up except
entering the group key once. Every phone keeps all of the group's data. Phones share by **sending a file through any
messenger**, and directly when they are **on the same Wi-Fi**.

**Name:** not decided; the code still says "Deck Atlas". **Address:** waits for the name; may stay
`abc.n62.dev`, for **A**tlas, **B**attlefield, **C**hronicle. All open questions are listed in [BACKLOG.md](BACKLOG.md).

## Start here

1. **Finish step 1:** Norman installs the app on both phones. Rename it once the name is decided.
2. **Step 3, done so far** (2026-12-15): the record types for players and decks, reading an old Deck Atlas backup, the made-up
   backup, and the old standings, which match the old page on it and on the real backup.
3. **Next: the `changes` table, the merge code and importing into the database.** The fields, rules and examples to test are under
   "Changes" and "Conflict rules" in [docs/data-and-sync.md](docs/data-and-sync.md). `DeckRecord` needs
   `mergedInto`, as players have, and `standings()` has to follow it to its end for players and decks.

The Battlefield screens are being designed separately in [docs/battlefield-design.md](docs/battlefield-design.md). Its list
"What a game must record" is a draft until all screens are approved, so don't fix the stored form of a game before that.

Stack: TypeScript, Svelte 5, Vite, IndexedDB through Dexie, Trystero for the connection between phones. No React, no
SvelteKit, no Rust. The life counter started from [forty-life](https://github.com/slicedearth/forty-life) (MIT, keep its
notice in `LICENSE`).

**Keep it simple:** build what the current step needs, nothing for "maybe later".

## Norman's part

| When | What |
|---|---|
| Now | Install the app on an iPhone and an Android phone and try the life counter: tapping, holding, several fingers at once, Android's back button, closing it during a game, airplane mode. |
| Before real data goes on phones | Settle the name and then the address, and set it up with a host (see below). |
| Before step 5 | Say what the standings should show. It decides what the end-of-game form must record. |

**The web address.** A browser ties stored data to the address, so moving later leaves everyone's data behind. `abc.n62.dev`
can move between hosts without that. The host only delivers the app's files and never sees group data. Recommended:
Netlify, since `netlify.toml` and `public/_headers` are already here and the repo can stay private. GitHub Pages ignores
`public/_headers` and needs a public repo on the free plan.

**The name.** Leave "Magic" out, since it is a Wizards of the Coast trademark. Check their Fan Content Policy before the app is public.

## Screens

Four tabs at the bottom of the screen, in this order. The tab bar hides while a game is running.

| Tab | Contents |
|---|---|
| **Atlas** | deck grid with commander art, search and filters; deck page (colours, archetype mix, bracket, land count, average mana value, record, link); triangle map; import by pasting a list |
| **Battlefield** | the table: seat players and decks, play, end of game; enter a game by hand; list of games with notes and editing |
| **Chronicle** | standings, player pages, how games are won |
| **Settings** (far right) | group (key, join, members), who you are, share and import a file, sharing over Wi-Fi, backup and restore, game defaults, admin, credits |

The life counter is our own design. Norman plays with Lifetap and describes what they want from that experience; that
description is the only reference. Don't go through the Lifetap app or reproduce its screens.

### What a game records
The full list is "What a game must record" in [docs/battlefield-design.md](docs/battlefield-design.md). In short:
- At the start: type of game, Planechase or not, starting life, seats with players and decks (own, borrowed or a placeholder
  name), teams, who goes first, direction of play, turn order balance.
- As you play, in a timeline: life, poison, commander damage per commander, commander tax, turns, and who went out, when and how.
- At the end: winner or draw, the winning move and its type, a description, final places; the number of turns can be corrected.
- Counters that are only an aid during the game, and aren't saved with it: monarch, initiative, ascend, day/night, energy,
  experience, treasure, rad. They still survive a reload while it runs.

### What comes over from the old page
The claude.ai page is the reference for how decks, games and standings behave, not for its code or layout. Read these in
`../deck-atlas/playgroup/` before the step that needs them. Newer decisions in this repo win.

| For | Read | Comes over |
|---|---|---|
| Step 3 | `SCHEMA.md`; `standings()` in `deck_pentagon_playgroup.html` | all records, unknown fields, "This is me" claims, par and +/− |
| Step 5 | `README.md`, "Games" and versions 19 to 22 | borrowed decks, decks not listed and whose they are, one deck per seat, games belong to the whole table, the date played can be edited, Verified is cleared by an edit |
| Step 6 | `README.md`, "The map" and "Archetype rulings" | four archetypes, triangle map with its zones, tempo folded in, exact ties show both, claiming earlier "not listed" games for a new deck |
| Step 7 | `stats-plan.md`; `README.md`, version 21 | +/− against par, any pilot or owner only, filters, games grouped by night |

Not coming over: accounts and areas, the AI prompt as the main way to import, the Storage panel.

**Open, ask Norman before the step:**
- Step 6: where a new deck's archetype mix, bracket and game plan come from. A pasted list and Scryfall give colours, types
  and mana values, but not these. Deck pictures: Scryfall art only, fetched automatically when a deck is added or imported
  (decided 2026-12-15); no uploads, so shared files stay small. Old uploaded pictures don't come over.
- Step 7: what the standings should show. Norman isn't happy with the current ones.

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
- **Everyone in the group:** add and edit their decks, start, record and edit games, add players and guests.
- **Admin (Norman, or whoever creates a group), to keep it usable:** also fix or delete anything, merge duplicate players,
  remove members, restore a backup for the group, tick games as Verified, make someone else admin.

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

How data is stored, merged, signed and imported: [docs/data-and-sync.md](docs/data-and-sync.md).

## Steps

Each step ends with something to try on a phone. Tick it here when its "done" is met.

- [ ] **1. Skeleton.** Built, tests pass. Left: the new name and the test on two phones. The folders above; `App.svelte`, `CommanderPicker.svelte` and `PlayerCounter.svelte` split up;
  `game.ts` moved to `core`; the four tabs, with Atlas and Chronicle still empty and the life counter in Battlefield;
  Settings with credits and forty-life's licence text; our own name and icon instead of Forty Life;
  Android's back button closes panels; relative paths, so it works at any address; our own small service worker in
  `offline/` (chosen over `vite-plugin-pwa`, which adds 324 packages) with an "update available" prompt that never appears
  during a game. A test for the folder rules.
  Rename: every "Deck Atlas" that a user sees, the manifest, the package name, the cache prefix in `offline/` and the tests.
  Done: it installs on both kinds of phone and the life counter works as before.
- [x] **2. Connection test.** Done on 2026-12-15 with two Android phones; results in
  [docs/data-and-sync.md](docs/data-and-sync.md). Same Wi-Fi works. Mobile data and a hotspot don't, and a Pi at home wouldn't
  help without opening a port. Decided: files plus same Wi-Fi, no relay, no mailbox, no Pi. Not tested: an iPhone, and
  recovery after a phone was locked; both belong to step 4. `connection-test/` stays until then.
- [ ] **3. Data.** Database, signed changes, import of an old Deck Atlas backup, **backup and restore**. The standings match the
  old page on the made-up and the real backup. Left: the `changes` table, the merge code, importing into the database (twice,
  and on two devices), games once their stored form is settled, backup and restore.
  Done: the import test in `docs/data-and-sync.md` passes and a backup restores on another phone.
- [ ] **4. Sharing.** Create a group, or join one by entering its key.
  **First by file:** export, send it through a messenger, import. Only missing changes are added.
  **Then over the same Wi-Fi,** with the same changes and the same merge code. Allow the chosen relays in `public/_headers`.
  Done: edits made offline on two phones, one of them an iPhone, end up the same on both, once by file and once over Wi-Fi.
- [ ] **5. Battlefield.** Built from [docs/battlefield-design.md](docs/battlefield-design.md): the table as start screen, game
  timeline with full undo that survives a reload, player window, turns, knock-outs, end of game, protection against burn-in;
  then entering a game by hand and the game list, once they are designed. Live table for 2 to 6 players and Two-Headed Giant; larger or
  unusual formats are entered by hand.
  Done: a whole game night is recorded without Lifetap.
- [ ] **6. Atlas.** Deck grid, deck page, paste import through Scryfall, triangle map.
- [ ] **7. Chronicle.** Standings and player pages.
- [ ] **8. Groups.** Members, admin rights, the key as a QR code with a scanner (allow the camera in `public/_headers`), the
  "unofficial fan content" notice. Removing a member means a new group key. Then publish, move the group over and make the old page read-only.

## Later

Life charts (the data is recorded from step 5), trends, sharing over a hotspot (see [BACKLOG.md](BACKLOG.md)), Emperor, Star and Archenemy on
the live table, dice and mana buttons, plane cards, following a running game on another phone.

## Not doing

Accounts, any server that holds or passes on group data (also an encrypted mailbox or relay; decided 2026-12-15), an
always-on Raspberry Pi, Bluetooth (web apps can't link two phones with it), tournaments, card collections, who caused ordinary life loss.
