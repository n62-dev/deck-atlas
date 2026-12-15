# Data, sharing and import

Decisions to follow in steps 3, 4 and 8 of [the plan](../PLAN.md). They are hard to change once phones hold data.

## One database

IndexedDB (through Dexie), because it is the database built into every phone's browser and works offline. One database
with the tables `players`, `decks`, `games` and `changes`; not one per topic, since games refer to decks and players.
A fifth small table, `own`, holds what belongs to this installation alone: its key, and the data format its records were
worked out with. It is never shared or backed up.

## Changes

Everything is stored as a list of changes; the current records are worked out from it. A change is never edited.

`{ id, device, seq, time, imported, record, field, value, replaces, schema, signature }`

| Field | Meaning |
|---|---|
| `id` | random; `replaces` refers to it, and a change with a known `id` is skipped |
| `device` | the public key of this installation (ECDSA P-256 through Web Crypto; it has wider support than Ed25519) |
| `seq` | counts that device's changes: 1, 2, 3 … |
| `time` | when the edit was made, in milliseconds; see "Which value wins" |
| `imported` | true for values from an old Deck Atlas backup |
| `record`, `field`, `value` | what was changed; a new record is one change per field |
| `replaces` | the ids of all changes to this field that were open on this phone and that it could show (see "Conflicts"); empty for the first. An imported value names only imported ones |
| `schema` | version of the data format that wrote it |
| `signature` | over all other fields and the group's id, so a change can't be moved to another group |

- Changes are signed from the first version. Acting on signatures (admin) comes later.
- The change and the updated record are saved in one database transaction.
- Deleting sets `deletedAt`, so an offline phone can't bring a record back.
- Changes from a newer app version are kept and passed on, even if this version can't use them.
- No clean-up of old changes in version 1.

**Values that change as one unit**, because merging their parts would give nonsense:
- game result: format, seats, teams, winners or draw, first seat, direction, final places (they refer to seat numbers)
- archetype `mix`; deck `stats`
- a finished game's timeline: written once, never edited

**Restoring a backup** on another installation creates a new device key. Two phones must never continue the same `seq`.

## Conflict rules

First version, 2026-12-15. Norman asked for the most logical rules now, to be looked at again once real conflicts turn up.
That stays possible: every change and its time are kept, so other rules can be applied to the same data later, as long as all
phones have the same app version.

**Which value wins:** the newest edit, so the highest `(time, device)`. Edits always beat imported values; among imported
values the newer backup wins.
- `time` is the phone's clock, but at least 1 more than the highest `time` this phone knows. So an edit always beats
  everything its author could see, even when their clock is slow.
- A received change dated more than a day ahead of the own clock isn't stored, and the import says so. Nothing is lost: it is
  still on the other phone. Repairing the data of a phone whose clock was wrong gets built if it ever happens.

**Conflicts:** a change is *open* as long as no other change names it in `replaces`. A field is in conflict when it has several
open edits with different values: people changed it without knowing of each other. Imported values never count.
- The winner is applied at once and nobody has to do anything. An import ends with a summary such as "3 new games, 2 changed,
  1 conflict", where the other value can be picked.
- Picking one is an ordinary new change that replaces all open ones, so the conflict is gone on every phone. So does any later
  edit of that field.
- Importing an old backup is not an edit, so it never settles a conflict (decided 2026-12-15).
- Two phones that both deleted a record agree, although each stored its own time (decided 2026-12-15). Deleting it on one and
  restoring it on the other is a conflict.

**Deleted and edited:** the record stays deleted and keeps the edit. The summary mentions it, and restoring it (clearing
`deletedAt`) brings it back with the edit.

**The same thing added twice** (players, decks, games): the app suggests, a person decides. Merging sets `mergedInto` on one record.
It is then hidden and not counted.
- Players with the same name; decks with the same commander and player. Their games count for the record they were merged into.
- Games: they share a player and overlap in time, since nobody plays two at once. If one was entered by hand: same night and same
  players. Only the one that stays counts; its values aren't mixed with the other's. Until someone decides, both count and are marked.
- `mergedInto` is followed to its end. If two phones merged in opposite directions, it forms a circle: the smallest id in it stays.

**Admin:** an admin's change has no priority, the newest still wins. Otherwise an admin's correction could never be corrected.
What only an admin may do is listed in the plan.

**Broken input**
- A file that can't be decrypted or is incomplete changes nothing. It carries the group's id unencrypted, so the app can say
  "from another group" instead of "damaged".
- Single changes with a wrong signature or shape are left out and counted in the summary; the rest is imported.
- Changes with a newer `schema` are kept and passed on, not shown. The app then says that it needs an update. If someone edits
  the same field meanwhile, their edit wins, and after updating it is a conflict (decided 2026-12-15).
- An old backup dated more than a day ahead is refused as a whole, since other phones wouldn't accept its changes.
- An import is one database transaction: all of it or nothing, also when the app is closed halfway.

### Examples
Those about players and decks are tests, in `src/db/examples.test.ts` and `src/db/import-old.test.ts`; 18 as far as it goes
without a file format. 10 and 14 wait for games. Times are on the same evening unless noted. After everyone has everyone's changes:

| # | Phone A | Phone B | Result on every phone |
|---|---|---|---|
| 1 | Friday: bracket 3 | Sunday, not knowing of it: bracket 4 | 4; a conflict, 3 can be picked |
| 2 | bracket 3 | imports it, then sets 4 | 4; no conflict |
| 3 | after example 1: picks 3 | | 3; the conflict is gone |
| 4 | label "Karn" | the same deck's bracket 4 | both kept; no conflict |
| 5 | bracket 4 | bracket 4 | 4; no conflict |
| 6 | 20:00, imports B's 3 from 20:10 (A's clock is slow), then sets 4 | 20:10: bracket 3 | 4, dated just after B's; no conflict |
| 7 | | clock a year ahead: bracket 5 | A leaves it out and says so; everything else is imported |
| 8 | same millisecond: bracket 3 | same millisecond: bracket 4 | the one with the higher `device`; a conflict |
| 9 | deletes the deck | edits its game plan | deleted; restoring it shows the new game plan |
| 10 | records the game from 20:00 to 21:30 | records the same game | both count and are marked; after merging, one counts |
| 11 | merges game X into Y | merges Y into X | the one with the smaller id stays |
| 12 | adds player "Cleo" | adds player "Cleo" | both stay; after merging, one player with the games of both |
| 13 | admin sets bracket 2 | afterwards, knowing it, bracket 3 | 3; no conflict |
| 14 | changes the winner | changes the first seat | one whole result wins; a conflict, because the result is one unit |
| 15 | imports the old backup | edits a deck, then imports the same backup | B's edit stays; nothing is there twice |
| 16 | imports the backup from 1 December | imports the one from 15 December | the values from 15 December |
| 17 | imports the same file twice | | the second time changes nothing |
| 18 | imports half a file, or one from another group | | nothing changes; a message says which |
| 19 | has the newer app and fills a new field | has the older app | B keeps it, passes it on and shows it after updating |

**Three phones, files in a different order.** At 20:00 A sets bracket 2 and everyone imports it. At 21:00 A sets 3. At 22:00 B,
without A's news, sets 4. C imports B's file first and then A's, B imports A's, and A imports C's, which contains B's change.
All three show 4 and one conflict, 3 or 4. The 2 is not part of it, because both edits replaced it. Then C picks 3; once A and B
have C's file, all three show 3 and no conflict.

## Games

A game stores its result, number of turns, start and end. The timeline is optional, since imported and hand-entered games
have none. Life, knock-out turns and charts come from the timeline when there is one. Timeline entries name the commander,
not only the opponent: 21 damage counts per commander. The running game stays on the phone at the table and is shared once finished.

## Sharing

Both ways carry the same changes and use the same merge code. `sync` hands over a list of changes; where it came from
doesn't matter.

**What happens on import** is the same for both. Check each change, skip those already there (same `id`), save the rest, and
work out the affected records again. Importing twice changes nothing, and the order doesn't matter. Which value wins is under
"Conflict rules".

Before storing anything received: check the signature, the shape, a size limit, and that `time` isn't more than a day ahead of
the own clock.

### By file (the main way, works everywhere)
- The file holds **every** change the phone knows, also those it got from others. So there are never gaps, nobody has to
  know what the other phone has, and one person can pass on the news of several.
- Encrypt it with the group key, because it travels through a messenger. Only members can open it.
- Export through the phone's share menu, with a plain download as the fallback. Check which file endings browsers let through
  the share menu. Import with a file picker in Settings; an installed web app on an iPhone can't be picked as the target.

### Over the same Wi-Fi
- Trystero's `makeAction` carries the messages. Its shared state isn't used: at most 64 KiB, last writer wins.
- On connecting, each side sends the highest `seq` it has **without gaps** for every device; the other returns the rest.
  That also covers weeks offline.
- Both phones must have the app open. Say so in Settings, and that it needs the same Wi-Fi.
- Reconnect whenever the app becomes visible again. If that fails, reload the page: leaving and joining again on an open
  page failed every second time with Trystero 0.27.0 (2026-12-15, `connection-test/`), a fresh page 10 times out of 10.
- The phones need internet to find each other, since a web app can't search the local network. This goes through public
  relays, which see IP addresses but no group data. Use several: they limit how much one address may send.
- Fixed relay list through `relayConfig.urls`, also allowed in the security policy. The README must mention the relays.
- Try it without STUN servers. They only help across networks, and without them fewer strangers see an IP address.

### Connection test, 2026-12-15
Fairphone 6 (Brave, Android 16) and Jelly Star (Firefox, Android 13), Trystero 0.27.0, no VPN.

| Connection | Result |
|---|---|
| Both on the same home Wi-Fi | connected in 1.5 s (one try) |
| Fairphone on mobile data, Jelly Star on home Wi-Fi | 0 of 10 |
| Fairphone on mobile data, `pi.mjs` on a computer at home | failed (one try) |
| Fairphone provides the hotspot, Jelly Star is its guest | 0 of 10 |

In every failure the phones found each other through the relays, and then the direct connection failed. On mobile data the
Fairphone got a different outside port for each STUN server, in both Brave and Firefox, so others can't predict where to
reach it. Only a relay gets around that, and Norman doesn't want one. For the hotspot see the task in
[BACKLOG.md](../BACKLOG.md).

Why not a library: Yjs solves catching up, but signatures and a readable history per field would have to be built around
it; Automerge and Evolu are much larger than this needs.

Why not [iroh](https://github.com/n0-computer/iroh) (checked 2026-12-15): it is strong for native apps, but in a browser
[all its traffic goes through a relay server](https://docs.iroh.computer/deployment/wasm-browser-support), there is no official
browser package, and using it means writing a Rust/WebAssembly wrapper. Its free public relays aren't meant for production.
The connection test failed on mobile data, but iroh would also need a relay there. Look again if the app ever becomes a
native one; `sync` is separate so it can be swapped.

## Group key and admin

- The key is a random secret. Entering it as text is the basic way to join; the QR code is only a faster way to enter the
  same key. In a link it goes after `#`, so it isn't sent to the host.
- iPhones keep an installed app's storage separate from Safari's, so joining happens inside the app. Bundle a QR decoder,
  since Safari has none, and always offer "paste the key".
- The group id contains the creator's public key, so every phone can tell who the first admin is.
- Nothing can stop a key holder from sending changes. Admin means that phones ignore admin-only changes an admin didn't sign.
- Who may do what is listed in the plan. Games stay editable by the whole table, as in the old Deck Atlas.
- An admin can make a second person admin, which is also the way back if the first admin's phone is lost.
- Removing someone means a new key that everyone else has to enter. They keep what they already have.

## Duplicates

- Records made in the app get random ids that start with their kind, `decks/…`, since a change only names its record.
- Imported records get fixed ids, `old/{kind}/{area}/{id}`. Their changes are marked `imported`, with the backup's `exported` as
  `time`. An import only adds a change where no imported value from the same or a newer backup is there yet. So importing twice, or
  on two phones, changes nothing that anyone sees, and an import never beats a real edit.
- Players, decks and games have `mergedInto`, see "Conflict rules". The old "This is me" claims are imported as that, too.

## Importing the old Deck Atlas

Format: `playgroup/SCHEMA.md` in the old repo (version 4 backups). **Acceptance test for step 3:** run a real backup and a
made-up one through both the old page's `standings()` and the new `core`. Games, wins, par and +/− must match to 1e-9 for
players, decks and owner-only decks, also per night, pod size and format. This checks the import, whatever the new
standings will show. Import twice and on two devices: same result.

The made-up backup must contain:
- the same id in two areas; a valid and a contested "This is me" claim
- borrowed decks, listed and not listed (`ownerPlayer`), and `labelWas`
- a moved deck; a deleted player, deck and game
- a `tempo` mix, `verifiedAt`, an unknown field
- Two-Headed Giant, Archenemy, a draw, no winner, a shared win, 7 or 8 seats

Check that a real backup has no `incomplete` field. Uploaded pictures are in it only as ids and don't come over (decided 2026-12-15):
the app takes each deck's art from Scryfall automatically. The old page stays online as the record of the uploaded ones. Real backups hold the group's names, so they never go into this repo; only the made-up one does.

## Checked, and not checked

Checked on 2026-12-15: Trystero 0.27 limits, relay settings and Node support (its docs); Scryfall's `/cards/collection`
accepts browser requests and returns types, mana values and colours; Moxfield blocks automated access (developer reports);
Archidekt's API answers only its own site. Trystero's docs put connections that need a TURN relay at about 10–15%.

Not checked: connections with an iPhone, recovery after a phone was locked, two guests of one hotspot, two different Wi-Fi
networks, Scryfall's documented request limits (its page refused automated access).
