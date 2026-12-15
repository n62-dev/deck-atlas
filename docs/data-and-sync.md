# Data, sharing and import

Decisions to follow in steps 2, 3, 4 and 8 of [the plan](../PLAN.md). They are hard to change once phones hold data.

## One database

IndexedDB (through Dexie), because it is the database built into every phone's browser and works offline. One database
with the tables `players`, `decks`, `games` and `changes`; not one per topic, since games refer to decks and players.

## Changes

Everything is stored as a list of changes; the current records are worked out from it. A change is never edited.

`{ id, device, seq, counter, record, field, value, schema, signature }`

- `device`: the public key of this installation (ECDSA P-256 through Web Crypto; it has wider support than Ed25519).
  `seq` counts that device's changes: 1, 2, 3 …
- `counter`: orders changes across phones. On receiving one, own counter = max(own, received) + 1. For each field the
  highest `(counter, device)` wins.
- This gives every phone the same result, **not** real time order: an edit made later on a phone that was offline for long
  can lose. The older value stays in the history.
- Changes are signed from the first version. Acting on signatures (admin) comes later.
- The change and the updated record are saved in one database transaction.
- Deleting sets a marker, so an offline phone can't bring a record back.
- Changes from a newer app version are kept and passed on, even if this version can't use them.
- No clean-up of old changes in version 1.

**Values that change as one unit**, because merging their parts would give nonsense:
- game result: `format`, `seats`, `winners`, `draw`, `firstSeat` (winners are seat numbers)
- archetype `mix`; deck `stats`
- a finished game's timeline: written once, never edited

**Restoring a backup** on another installation creates a new device key. Two phones must never continue the same `seq`.

## Games

A game stores its result, number of turns, start and end. The timeline is optional, since imported and hand-entered games
have none. Life, knock-out turns and charts come from the timeline when there is one. Timeline entries name the commander,
not only the opponent: 21 damage counts per commander. The running game stays on the phone at the table and is shared once finished.

## Sharing

- Trystero's `makeAction` carries the messages. Its shared state isn't used: at most 64 KiB, last writer wins.
- On connecting, each side sends the highest `seq` it has **without gaps** for every device; the other returns the rest.
  That also covers weeks offline. Check signatures on receipt.
- Before storing anything received: check the signature, the shape, a size limit, and that `counter` isn't absurdly far
  ahead of the own one. Otherwise one faulty phone could win every field for good.
- Reconnect whenever the app becomes visible again. If that fails, reload the page: leaving and joining again on an open
  page failed every second time with Trystero 0.27.0 (2026-12-15, `connection-test/`), a fresh page 10 times out of 10.
- Public relays limit how much one address may send (two of six did during the test), so use several.
- Without an always-on peer, two phones share only while both have the app open. Say so in Settings.
- Fixed relay list through `relayConfig.urls`, also allowed in the security policy. The README must say that public relays
  and STUN servers help phones find each other; group data doesn't pass through them unencrypted.
- Second way to share: export changes to a file and import it, in the same format.

Why not a library: Yjs solves catching up, but signatures and a readable history per field would have to be built around
it; Automerge and Evolu are much larger than this needs.

Why not [iroh](https://github.com/n0-computer/iroh) (checked 2026-12-15): it is strong for native apps, but in a browser
[all its traffic goes through a relay server](https://docs.iroh.computer/deployment/wasm-browser-support), there is no official
browser package, and using it means writing a Rust/WebAssembly wrapper. Its free public relays aren't meant for production.
Look again if the connection test fails or the app ever becomes a native one; `sync` is separate so it can be swapped.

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

- Records made in the app get random ids.
- Imported records get fixed ids, `old/{kind}/{area}/{id}`, and imported values get counter 0. Importing twice, or on two
  phones, changes nothing, and an import never beats a real edit. Between two different backups the newer `exported` wins.
- Players have `mergedInto`: for two phones that both created the same person, and for the old "This is me" claims.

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

Check that a real backup has no `incomplete` field. Uploaded pictures are in it only as ids: use Scryfall art, or copy them
separately. Real backups hold the group's names, so they never go into this repo; only the made-up one does.

## Checked, and not checked

Checked on 2026-12-15: Trystero 0.27 limits, relay settings and Node support (its docs); Scryfall's `/cards/collection`
accepts browser requests and returns types, mana values and colours; Moxfield blocks automated access (developer reports);
Archidekt's API answers only its own site. Trystero's docs put connections that need a TURN relay at about 10–15%.

Not checked: real connections between phones, `werift` on the Pi, how iPhones treat connections in the background,
Scryfall's documented request limits (its page refused automated access).
