# Deck Atlas app: the plan

Proposed 2026-12-15. An installable web app (iPhone and Android) for a Commander group: the group's decks, a life
counter that records games, and the statistics that follow. Groups share data directly between their phones. There is
no central server, and nobody but the group holds its data.

Stack: TypeScript, Svelte 5, Vite, IndexedDB through Dexie, Trystero for the connection between phones.
The life counter started from [forty-life](https://github.com/slicedearth/forty-life) (MIT, keep `LICENSE`).

## Screens

Tabs at the bottom of the screen; Settings behind a gear at the top. The tab bar hides while a game is running.

| Tab | Contents |
|---|---|
| **Atlas** | deck grid with commander art, search and filters; deck page (colours, archetype mix, bracket, land count, average mana value, record, link); triangle map; import by pasting a list |
| **Battlefield** | start a game, life counter, end-of-game form; list of games with notes, editing and life charts |
| **Chronicle** | standings, player pages, trends, how games are won |
| **Settings** | group (QR code, join, members), who you are, sharing status, backup and import, game defaults, admin, credits |

## Structure

```
src/
  core/       rules, events, statistics. Plain TypeScript: no browser, no Svelte, no database
  db/         the only code that reads or writes the database; versions and upgrades
  sync/       exchanges changes with other phones; knows db, not screens
  features/   atlas/  battlefield/  chronicle/  settings/
  ui/         shared parts: tab bar, buttons, dialogs, colours
pi/           optional always-on peer, reusing core and sync
```

Rules:
1. `core` imports nothing from the other folders. Features don't import each other.
2. Screens don't calculate statistics or touch the database directly. They call `core` and `db`.
3. `sync` watches the database, so sharing can change without touching a screen.
4. Every rule and statistic has a test. Split a file before it passes about 300 lines.
5. A change to stored data comes with an upgrade step and a test that opens old data.

## Data

Records: group, player, deck, game. Needed from the first version, because they are hard to add later:
- ids that are unique across phones
- each saved change says which field, which phone and when (a counter, so wrong phone clocks don't matter)
- on a conflict the latest change to a field wins; older values stay in the history
- deleting marks a record, so a phone that was offline can't bring it back
- unknown fields are kept, so an older app version can't damage newer data

A game holds its own timeline (life, poison, commander damage and tax, next turn, knock-out, undo). The running game
stays on the phone at the table and is shared once it is finished. Life, turns and charts are worked out from the timeline.

## Group key and admin

- The key is a random secret, shown as a QR code and as text. Whoever has it can read the group's data.
- The app needs its own Scan button: scanning with an iPhone's camera opens the browser, whose storage is separate
  from the installed app.
- Every phone has its own identity and signs its changes.
- Without a server nothing can stop a key holder from sending changes. Admin therefore means that all phones ignore
  admin-only changes unless an admin's phone signed them.
- Removing someone means a new key. They keep what they already have.

## Steps

Each step ends with something to try on a phone.

1. **Skeleton.** Folders, three tabs, Settings, the life counter under Battlefield, installable. Android's back button
   closes panels.
2. **Data.** Database, change history, import of an old Deck Atlas backup. Done when the old decks and games show up.
3. **Sharing test.** Two phones and the Pi, one phone on mobile data. Done when an edit made offline on one phone
   reaches the others. If this fails, change the connection method now.
4. **Battlefield.** Timeline with full undo, commander damage on the table itself, next turn, knock-outs, end form, game list.
5. **Atlas.** Deck grid, deck page, paste import, triangle map.
6. **Chronicle.** Standings and player pages, after agreeing what the standings should show.
7. **Groups.** QR code, joining, members, admin, the Pi program. Then publish and switch over from the old page.

## Left out for now

Accounts, a hosted server, tournaments, card collections, live view of a running game on other phones, energy and
experience counters, who caused ordinary life loss.

## Open

- What the standings should rank by and show.
- The Raspberry Pi's model and memory.
- Uploaded deck pictures aren't in the old backup file: use Scryfall art, or copy them separately.
