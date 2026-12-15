# Deck Atlas app: the plan

Agreed with Norman on 2026-12-15, after an independent review. **Now: step 1, the skeleton.** It is built and passes the
automated tests; what is missing for its "done" is installing it on an iPhone and an Android phone.

An installable web app (iPhone and Android) for a Commander group: the group's decks, a life counter that records games,
and the statistics that follow. Groups share data directly between their phones. There is no central server, and nobody
but the group holds its data.

Stack: TypeScript, Svelte 5, Vite, IndexedDB through Dexie, Trystero for the connection between phones. No React, no
SvelteKit, no Rust. The life counter started from [forty-life](https://github.com/slicedearth/forty-life) (MIT, keep its
notice in `LICENSE`).

**Keep it simple:** build what the current step needs, nothing for "maybe later".

## Norman's part

| When | What |
|---|---|
| Before step 3 | Export a fresh backup in the current Deck Atlas (Decks tab, footer, **Back up everything**) and save it in `deck-atlas/playgroup/backups/`, never in this repo. The only copy there is from 2026-11-13, has no games and can't be restored. |
| Step 2 | Two phones, ideally one iPhone and one Android, with mobile data, and the Raspberry Pi. Which Pi model is it? |
| Before real data goes on phones | Choose the web address (see below). |
| Before step 5 | Say what the standings should show. It decides what the end-of-game form must record. |

**The web address.** A browser ties stored data to the address, so moving later leaves everyone's data behind.
Recommended: an own domain, because it can move between hosts. GitHub Pages needs this repo to be public on the free
plan and ignores `public/_headers`; Netlify (`netlify.toml` is already here) and Cloudflare Pages work with a private repo.

## Screens

Four tabs at the bottom of the screen, in this order. The tab bar hides while a game is running.

| Tab | Contents |
|---|---|
| **Atlas** | deck grid with commander art, search and filters; deck page (colours, archetype mix, bracket, land count, average mana value, record, link); triangle map; import by pasting a list |
| **Battlefield** | start a game, life counter, end-of-game form; enter a game by hand; list of games with notes and editing |
| **Chronicle** | standings, player pages, how games are won |
| **Settings** (far right) | group (key, join, members), who you are, sharing status, backup and restore, game defaults, admin, credits |

The life counter is our own design. Norman plays with Lifetap and describes what they want from that experience; that
description is the only reference. Don't go through the Lifetap app or reproduce its screens. Ask Norman when building step 5.

### What a game records
- As you play: life, poison, commander damage per commander, commander tax, length. Everything goes into a full timeline.
- Turns and timers: whose turn it is and how long each turn and the game take (details come from the design session).
- At the start: format, players, decks (own, borrowed or not listed), seats, who goes first.
- One tap: next turn. Confirmed when it happens: who is out, when and how (suggested at 0 life, 10 poison, 21 damage
  from one commander; can also be set by hand).
- At the end: winner or draw, how, notes; the number of turns can be corrected.

### Commander damage
Tap the swords on your own tile. Every opponent's tile then shows the damage you have taken from their commander, with −
and +, turned to face you. Life moves with it. Partners split the tile in two. **Done** returns to the table.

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
pi/           optional always-on peer: core + sync with its own store (SQLite), because Node has no IndexedDB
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

- [ ] **1. Skeleton.** The folders above; `App.svelte`, `CommanderPicker.svelte` and `PlayerCounter.svelte` split up;
  `game.ts` moved to `core`; the four tabs, with Atlas and Chronicle still empty and the life counter in Battlefield;
  Settings with credits and forty-life's licence text; our own name and icon instead of Forty Life;
  Android's back button closes panels; relative paths, so it works at any address; our own small service worker in
  `offline/` (chosen over `vite-plugin-pwa`, which adds 324 packages) with an "update available" prompt that never appears
  during a game. A test for the folder rules.
  Done: it installs on both kinds of phone and the life counter works as before.
- [ ] **2. Connection test.** A throwaway Trystero page, no app code: `connection-test/`, with its own packages. Two phones on mobile data **without** the Pi, then
  with it; installed from the Home Screen; lock a phone, then resume.
  Allow the chosen relays in `public/_headers`.
  Done: we know how often it connects and how quickly it recovers. If phones can't connect reliably without the Pi, decide
  between a relay (TURN), iroh through relays and "send changes as a file" before building on it.
- [ ] **3. Data.** Database, signed changes, import of an old Deck Atlas backup, **backup and restore**.
  Done: the import test in `docs/data-and-sync.md` passes and a backup restores on another phone.
- [ ] **4. Sharing.** Step 2's connection with step 3's data. Join by entering the group key.
  Done: edits made offline on two phones end up the same on both, with and without the Pi.
- [ ] **5. Battlefield.** Game timeline with full undo that survives a reload, the new commander damage, next turn,
  knock-outs, end form, entering a game by hand, game list. Live table for 2 to 6 players and Two-Headed Giant; larger or
  unusual formats are entered by hand.
  Done: a whole game night is recorded without Lifetap.
- [ ] **6. Atlas.** Deck grid, deck page, paste import through Scryfall, triangle map.
- [ ] **7. Chronicle.** Standings and player pages.
- [ ] **8. Groups.** Members, admin rights, the key as a QR code with a scanner (allow the camera in `public/_headers`), the
  "unofficial fan content" notice. Removing a member means a new group key. Then publish, move the group over and make the old page read-only.

## Later

Life charts (the data is recorded from step 5), trends, a packaged Pi program, Emperor, Star and Archenemy on
the live table, following a running game on another phone.

## Not doing

Accounts, a hosted server, tournaments, card collections, energy and experience counters, who caused ordinary life loss.
