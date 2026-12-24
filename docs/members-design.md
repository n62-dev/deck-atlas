# Members instead of a shared key

The plan for the security update, decided with Norman on 2026-12-20, corrected the same day with what M0 found ([members-findings.md](members-findings.md)).
Built on the branch `members`; `main` stays live until it is done.

## Progress

- M0 done (41ba19a): the findings are in [members-findings.md](members-findings.md).
- The moving script, reading half, done (d1a76f2): it makes a plain file from the old backup, made-up data only.
- This plan corrected with the findings and Norman's decisions (this commit).
- M1 done (this commit): `src/crypto/`, no screens and no data; keys that survive a restart still need the check in Chromium (e2e), see M1 below.
- M2 done: `src/core/replay.ts` (the replay), `src/core/record-ids.ts`, `src/crypto/edit.ts` (sign and open an edit); not wired into the app yet.
- M3 done: `src/crypto/list.ts`, `list-accept.ts` (the signed member list: both signatures, ranking, `kept`/`dropped`, removal, recovery term); not wired into the app yet.
- M4 done (this commit): `src/db/members-database.ts`, `members-store.ts`, `fresh-start.ts`, `snapshots.ts`, `starting-edits.ts` (new database `deck-atlas-members-<group id>`), `src/core/starting-file.ts`; not wired into the app yet. The replay knows the admin (`admin` in `ReplayList`).
- M5 done (this commit): connecting. `src/crypto/` (connection key, `identity.ts`, `secret.ts`, `gift.ts`, `joining.ts`, device kind and label in the list), `src/sync/` (the group's room, gate and limits, the one-time joining room, the file), `src/members-*.ts` (the glue), the chain of handover lists and the secrets in the members database. No screens.
- M6a done: the app runs on the members database and sync, plain screens; notes in section 9, item 7.
- M6c done (this commit): the door to the old room (`sync/door.ts`, `db/members-doors.ts`, `members-link.ts`); notes in section 9, item 8. Next: M6b, the screens (section 8).
- M6b done (this commit): the screens, in two parts merged on `members`: part A (joining by two scans or text, adding a device or a server, the group page with its people and the "Removed" fold, the removed device's screen) and part B (starting a group, the admin panel, recovery and handover, games rights); notes in section 9, item 9.
- Waiting edits made real (40809fd), then dropped again by the review (F1, 2026-12-21): a removed device's edits never count; section 9, item 10.
- Round 2 (2026-12-21 evening): keys per phone and group, the door only on the admin and the Pi, a commit-then-reveal check code, the names after "Matches", "Remove the old device" in Add a device; notes in `members-r2-a.md` and `members-r2-b.md`.
- The removed device is told through the door (this commit): section 9, item 11.
- Pending: the trial page on real phones, an Android (fp6) and an iPhone (section 9). It doesn't hold up M1.

**Status:** M0 to M6c are built (the app runs on members, with the screens of the mockup; the door to the old room); M7 and M8 are not. The recovery and handover screens had no mockup and are for Norman to look at on a phone. "To find out" marks what nobody has checked yet; don't build on it before it is answered here.

**In short:** today whoever knows the group key is in the group, for good, and may claim to be anyone. From this version on, each phone has
a secret of its own that never leaves it, the admin signs the list of phones that belong to the group, and every edit is signed by the phone
that made it. A key that gets out is then not enough to get in.

## 1. Decided

- **A key pair per phone and group** (round 2, 2026-12-21), not one key per group or one for the whole phone. A person may have several phones, and a phone in two groups has two sets of keys, so two groups can't tell it is the same phone. The keys are made when the phone joins or starts a group, kept under that group's id, and go when the phone leaves it. A removed phone joins again by leaving the group and scanning in anew, which makes new keys.
- **Admin passkeys (Norman, 2026-12-20, corrected 2026-12-21).** The admin uses either the device's own passkey (password manager, fingerprint or PIN; the default) or security keys (for example two YubiKeys, one as a spare), not both: the device's passkey lives on the same phone as the admin key, so with it listed a security key adds no security. Starting a group offers, top to bottom, the main button "Set up a passkey on this device"; "Use security keys instead" (add one or more, two advised; then no device passkey is listed); and the small grey "Start without a passkey". The admin panel switches later: add the other kind, then remove the first (removing needs one listed passkey). The list rule is unchanged: any passkey on the list signs, together with the admin device's key. M6a builds the device passkey and the start without; "Use security keys instead" and the switch are M6b.
- **Passkeys have names (Norman, 2026-12-20).** Each admin passkey in the signed list is `{ key, name }`: the admin types a name when adding a security key ("YubiKey A"); the device's own passkey is named by the app, "Passkey on this device". Unique in the list, compared trimmed and without regard to case (`readList` refuses a list with two equal names; the add screen keeps Add off with "A key with this name is already listed."). Plain text, at most 24 characters (20 for a device label; a little more so that the device's name fits), inside the signed body, so `readList` checks it like `label`. Removing a passkey shows the names, so the right one goes when one is lost. After "Drop them" only the one-time box shows; the red "Admin actions: no passkey" line shows only in the admin panel.
- **Admin passkeys are optional (Norman, 2026-12-20).** If the list a phone holds names none, an admin action needs only the admin phone's signature; with one or two, an assertion from one of them is needed for every admin action, also to remove the last one, and adding the first needs only the phone's signature. Always the passkeys of the list the phone holds count, never the new list's, so no list can downgrade itself. What is lost without one: whoever holds the admin's unlocked phone, or runs code on it, can add or remove phones; the recovery code undoes that with a Fresh start. **Skipping (Norman, 2026-12-20):** below "Set up a passkey" a small grey link "Start without a passkey" opens the kit's confirmation: title "Start without a passkey"; line "Anyone who has this device unlocked, or harmful software on it, can add or remove devices. Your recovery code can undo that. You can add a passkey later in the admin panel."; buttons "Set up a passkey" (main, focused) and "Start without one" (red). Not a tick box, and not a typed "I accept": it can be undone any time. The admin panel then shows a red line "Admin actions: no passkey" with a blue "Add a passkey". The rule is built (M5, `crypto/list-accept.ts`); the screens are M6b.
- **One admin** (Norman: two would be too much for game data). What a second one would have given, a way out when the admin's phone is
  gone, comes from the **recovery code** instead. **Only the admin changes the recovery code** (a new list, signed as any admin action).
- **Joining takes two scans**, one in each direction. Nothing on either screen is of use to anyone else.
- **Joining by text** (for a phone without a camera) is allowed only with a spoken check: both sides read out a check code over a video
  call. The check code is 16 characters in four groups (80 bits), like `K7QM-2XRP-9DFA-WT4C`. The Pi joins by text through the SSH tunnel,
  and Norman compares the code on both of his own screens. The app is for playing in person, so scanning side by side is the normal way. The
  Pi is not a phone that needs testing.
- **A record whose owner has no phone on the newest list** (a removed friend's decks) **may be deleted for good by the admin phone only** (Norman, 2026-12-20). Any member can still hide it (`deletedAt`); a member's own deck is deleted for good only by its owner.
- **Admin powers, no more (Norman, 2026-12-20):** the group's name (the group record) changes only from the admin's device, once the group is made. The admin's device puts a **game** in the bin (`deletedAt`), brings it back (`deletedAt` null) and deletes it for good (`goneAt`; nothing counts on it after); nobody else sets these on a game, the others keep the note and winning-move fields. It also puts a finished game's decks right (Norman, 2026-12-24), and nothing else of the result. No renaming players who have a device, no changing or deleting their decks. Only its screens add a game by hand (`src/db/add-game.ts`).
- **Rights in full (Norman, 2026-12-20).** The admin gets no extra power over players who have a device. Owners delete their deck to the bin, then from the bin for good; **for good needs the deck's name typed 1:1** (like deleting a group, ignoring only spaces at the ends), also when the admin deletes a removed friend's deck for good. A removed player's decks: members may bin them, the admin deletes them for good. The group's name and the group record (also its making): the admin's device only. Games: the admin's device may bin a game, restore it and delete it for good; nobody else. **For the handover:** after a handover the old admin's group edits no longer count, so the new admin's device writes the group record again.
- **Device kinds and labels (Norman, 2026-12-20).** Each entry in the signed list has a kind, `device` or `server`, and a short label. A server shows as a small icon with a green dot beside "People" on the group page (Norman, 2026-12-24, `mockups/server-status.html`, A), never as a person; a tap says what it is; its label is required; "Add a server" works like joining by text. A label is only for a player with two or more devices, typed by the admin; when a second device is added, both get labelled. Members see people online by name, once per person; the admin panel lists every device. No "X's phone" naming.
- **Adding a device (Norman, 2026-12-20):** the admin picks the player on the admin's device; the new device types nothing. The join confirmation on the new device stays.
- **No "Something's wrong" screen and no detection logic (Norman, 2026-12-20).** Admin actions live in an admin panel, mentioned once when the admin starts the group. Members tell the admin.
- **The admin's guide (Norman, 2026-12-25, pick A of `mockups/admin-guide.html`):** "Guide" is the first row of the admin panel: a page for each case (lost phone, someone leaves, the admin's own phone lost or new, recovery code lost, something broken) with short steps and buttons to the panel's pages, from where Back comes back to it. The recovery page on a member's device shows the steps for the admin's lost phone. The texts are in `src/features/settings/admin-guide.ts`.
- **A removed device (Norman, 2026-12-20):** its data is hidden; it offers "Join again" and "Leave the group"; nothing is deleted by itself. "Tobin was added" shows as a short toast; removed devices are in a "Removed" fold only the admin sees, at the end of the admin panel's Devices (2026-12-24; on the group's page before).
- **A door in the old room (Norman, 2026-12-20, reversed 2026-12-21, narrowed 2026-12-21 evening):** after a removal, the admin's device and a server (the Pi), and no other device, also quietly join the room of the previous secret. There they hand the admin's sealed gift to listed devices that show up: only the gift, only to devices on the new list; the removed device gets only the signed lists, which tell it that it was removed (section 9, item 11). A member's device moves to the new room and leaves the old one (less load, and a removed device sees only the Pi's address, Norman's home, and the admin's, review F16); it still keeps the door's record, so that "Away since" works after a handover. Each door stays open for 30 days after the removal, also when every listed device has been seen in the new room (Norman, 2026-12-24; before, it closed then, and in a group of two it never opened): the removed device may come back on any of those days. The cost is one more room connection for that time on the admin's device and the server, and a removed device that comes back can see their network address. A removal needs the admin's phone or the Pi online for an away device to be caught up or a removed one to be told; otherwise it takes the two scans or a file. Nothing is shown to anyone. Only a device still away after the door closed shows in the admin panel as "Away since <date>" and needs a file or the two scans (catching up needs no passkey). The same door also sends the removed device the signed lists, so that it takes the newest and shows its removed screen (section 9, item 11). Built in M6c (section 9, item 8); M5 and M6a left the old room at once. `src/core/replay.ts` (`mayMake`), `goneAt` added to the game's fields; the old-format table in data-and-sync.md ("Who may change what") is not changed here, it describes main.
- **Keeping every signed edit until a Fresh start is fine.** It is hidden and only there for the sync (section 3); it is not a history feature.
- **Fresh start never unless forced:** removing a phone, changing suite, or after an attack. Nobody does one for tidiness.
- **Ready for other cryptography:** a later change to a quantum-safe method must not need another redesign (section 6).
- **Still settled:** no server that holds or passes on group data, the Pi is a member and no relay, one database per group, sharing by
  Wi-Fi and by file. Simple where it costs no safety.
- **Trystero's receive limit** (`maxReceiveBytes`, 17 MiB) is already on main (a3c1420), with data-and-sync.md corrected there. It is not part of this branch.
- **Who builds:** Sonnet workers. M1, the code everything else trusts, is built by Sonnet and reviewed by Norman.
- **Changed by this:** "Admin rights" under "Not doing" in PLAN.md, "whoever has the group key is trusted" in data-and-sync.md, and the
  backlog's "A new group key", which this replaces.

## 2. What it has to stop

| # | Attack | Today | Afterwards |
|---|---|---|---|
| A1 | The group key gets out (photo of the QR code, messenger, chat) | full member for good, unseen | there is no such key; a group secret alone gets nobody in |
| A2 | An edit that claims to be the owner's (`byOwner`) | believed | who signed it decides, not what it says |
| A3 | A forged change of owner (`since`) or "delete for good" (`goneAt`) | wins over everything | only with the owner's signature |
| A4 | An edit dated far in the future | wins for good | left out (more than an hour ahead; a day for making a record) |
| A5 | A phone is lost or stolen | nothing can be done | the admin removes it |
| A6 | Someone leaves, or turns against the group | nothing can be done | removed; what they made before stays, their later edits don't count |
| A7 | Bad data is already on every phone | stays | Fresh start from a snapshot (section 5) |
| A8 | A forged "the group has moved" notice | - | only the admin's signature counts |
| A9 | An old signed edit, list or file is sent again, or one from another group | - | no effect: signatures name the group, lists are ranked, edits have ids |
| A10 | Phones that aren't on the list, or one sending masses of bad signatures, keep a phone busy | - | connected and ignored; checked by size and sender before a message arrives (section 4) |
| A11 | Two lists with the same version (admin phone restored from a backup, a new admin by recovery code) | - | ranked by (admin term, version, hash), so every phone picks the same one |

**What it can't stop:** a member keeps what they have already seen. A member still on the list can sign an edit with an earlier date (a deck
move just before giving the deck away); it is signed, so it is clear who did it, and Fresh start undoes it. A phone with the room's password sees the others' IP addresses and who is online, as long as
someone is in that room; after a removal phones leave the old room (but for the door of section 1, M6c). Whoever has full control over a phone's storage may copy its key, and whoever
can run code in the app can use it. **Code served by atlas.n62.dev is above all of this:** the GitHub account, the domain and the npm packages
have to be protected separately.

## 3. The parts

**Phone key.** Made on the phone for one group (`newPhone()`, in memory until the group is started or the welcome is opened), `extractable: false`, kept in IndexedDB under `[group, suite]` (`deck-atlas-keys` v2, one entry for each group and suite; `addGroupKeys` never replaces, so two windows can't make two sets, review F12; `deleteGroupKeys` on Leave). One pair for signing, one for receiving sealed secrets. Suite 1:
ECDSA and ECDH on P-256, since Ed25519 needs Chrome 137 and the app supports Chrome 111 and Safari 16.4. Trystero 0.27.0 takes an identity of
our own (`UserIdentity` with `sign`; trial in findings section 3), so the same key can prove who is on the line. That key has to be P-256 in
every suite, so a phone also has a **connection key**: in suite 1 the signing key itself, later its own.

**Member list.** Signed by the admin as a whole. For each phone: its id (a hash of its public keys), the public keys including the connection
key, the player it belongs to, a name for the phone, **when it was added**. Also: the group id, the lowest suite (section 6), the admin's phone
and passkey, the recovery key, the **admin term**, a **version**, and two sets of edit hashes, `kept` and `dropped` (see Signed edit and
section 5). It takes over from a player's `phones`: who uses the app is then read from the list.
- **Ranking:** a phone takes a list if it ranks higher than its own: by admin term, then version, then hash. The recovery code raises the term, and a list of a higher term skips the cutoff and `removed` checks (the recovery code ranks above everything, F2); a list whose cutoff is more than an hour ahead of this phone's clock is held back and taken when it comes again. The admin's app never signs from a
  restored copy without raising the version first.
- A new phone gets the list from the admin in the joining room, not from anyone else.
- Always **new keys** when a phone joins again; the admin's app refuses an id it has removed.

**Group id.** Random at the start and kept for the life of the group. No longer worked out from a key, so the database keeps its name when
secrets change.

**Group secret.** 256 random bits, encrypts files and messages and gives the room's name and password. Numbered. Never shown. The admin's phone
makes a new one whenever a phone is removed and seals it for each remaining phone, and for the recovery key, so that the recovery code can open
backups. Old ones are kept on the phones, to open old files.

**Signed edit.** A phone signs: the suite, our own domain tag (Trystero's payloads start with `trystero:`; ours never do, so one signature can't pass as the other), the group id, the
record's id, the signer, the fields and values, the time. A game's timeline is hashed into it, not signed per entry. Signing is per edit: per field is too large with
quantum-safe signatures, per record can't survive merging (findings section 1). The **edit's id is the hash of what is signed**, never of the
signature, and a signature with a high S value is refused, so a third phone can't make the same edit look like another. A record passed on by any phone carries its edits with their
signatures.
- **Every signed edit is kept until a Fresh start**, not only the winners. What counts is **replayed** whenever something arrives. Judging an edit
  once, when it arrives, gave different results on different phones (231 of 300 random histories in the trial; the replay gave one result in
  2000 of 2000, findings section 2). Only the replay is allowed to decide.
- **Kept or not:** an edit is kept if the list's `kept` set has its hash, or its signer is on the list and it is not in `dropped`. What a removed phone signed is not believed, not stored and not passed on
  (F1, 2026-12-21: no waiting edits; the admin enters by hand what is missing). Another phone's edit that is not kept is not stored either; it comes again at the next connect, as lists go first.
- **What counts:** all kept edits of players, decks and the group, in time order (then by edit id), each checked against what came before:
  - Making a record: only by its maker. **A record's id names its maker:** a hash of the signer and a random number, so nobody can make a
    record under an id someone else made.
  - A player or a deck: by its owner (after merges). Anyone else only if the owner has **no phone on the newest list**, else only if the edit is in `kept` (F4: the time of the edit no longer
    decides, `mayChange` in `core/replay.ts`). So a guest's decks are everyone's until the guest's first phone is added, and then they are locked: adding that device puts the current winners
    of the player's records (their record, merged guests, their decks) into `kept` (`keptForNewDevice`), so what others sign about them later counts only if the admin keeps it. A non-kept edit
    dated before its own signer's `added` does not count. This is what closes [owner-gap.md](owner-gap.md); `byOwner`, `since` and `phones` are no longer needed.
  - "Delete for good": only the owner, or, if the owner has no phone on the newest list, the admin phone. After it, nothing on that record counts.
  - Games: only the winning move, its type and the description after saving.
  - An edit dated more than an hour ahead of the phone's clock (a day for making a record, F15) is left out (A4), and counts once real time has caught up. Edits more than 7 days ahead are not stored. A phone's own edit is dated never earlier than its own `added` and after what it replaces, and a phone checks that its edit counted: if not, it is taken back and the screen says so (F3).
  - Edits in `kept` need no check; the admin vouched for them.
- Records of the old format are never read; the starting file for the move (section 7) is the only way in.

**Admin key.** A passkey (optional, section 1), so each admin action asks for the phone's lock, **together with the admin phone's own key**: both sign. The passkey
may be synced to an Apple or Google account, so whoever takes over that account would otherwise be admin; and a passkey (ES256) is never
quantum-safe, while the phone key can later become a hybrid. Used for: adding a phone, removing one, Fresh start, changing the recovery code, handing the role on. The passkey is the device's own, or a security key (section 1); with none on the list the admin phone's signature alone is enough.
Everyday use never asks. Every phone checks the passkey's signature from the public key in the list, with no server (findings section 4; it adds 242
bytes to a list).

**Recovery code.** 128 random bits, shown once at the start, kept offline by the admin; never chosen by a person and never shorter, because the
sealed recovery key travels with every list and anyone could try codes offline. It opens that recovery key. It is checked by pasting or typing it whole (Norman, 2026-12-20). It opens backups and makes a new
admin (which raises the admin term), and ranks above the admin key. The recovery screen can also drop security keys that were lost (each key is listed by name, "Keep" or "Drop", F7), and the recovery list's `removed` is the chain's plus the current list's. It is the one secret that can still get out, so the app never asks for it in everyday use.
A leaked code can't be taken back by anyone but the admin, who changes it (admin only) with a new list.

## 4. Flows

**Joining, side by side**
1. Both phones show a QR code that holds only the suite, a hash of that phone's keys (32 bytes) and a **one-time room** name (16 bytes), 96 characters. The codes are the same size in every suite and
   nothing in them is of use to anyone else (the hybrid keys alone would not fit into a QR code, findings section 5).
2. Each scans the other's code and joins the one-time room. There the new phone sends its whole keys and a **commitment** to a random nonce (a hash of it), the admin's phone sends its whole keys and its own nonce, and the new phone then reveals its nonce, which the admin's phone checks against the commitment (a mismatch blocks the sender and ends the joining). Each checks the keys against the hash it scanned. Both can now work out the check code, which depends on both codes and both nonces (review F8): the new phone committed to its nonce before it saw the admin's, so nobody who holds both codes can choose one to make two different pairs agree. A new device that is cancelled and scans the same admin code again commits to the same nonce (kept with its code), and the admin's phone takes no other commitment from it once it sent its intro, so a repeat can't end in a mismatched reveal.
3. If both phones scanned, the admin's phone sends the group's name and the admin at once. If either got the other's code as text (typed, pasted, or a link, review F9), both show the check code and the two people compare it; the admin's person says "Matches" and only then does the admin's phone send the names (review F18: whoever swapped a code never learns the group's name; `refused`, sent before, tells a man in the middle only that these keys were removed, accepted). The new phone shows the group's name and the admin and asks before it goes on. The admin picks the player on the admin's device (the new device types nothing) and confirms with
   the phone's lock (and a passkey, if the list has one). The list gets a new version.
4. Through the same room the admin's phone sends the list, with the version and hash the new phone should see, and the group secret **sealed for this one phone**.
5. The new phone opens it, meets the others and gets the data. Everyone sees a short toast, "Tobin was added" (2026-12-21; it was a box until Settings was left).

**Joining by text** (the Pi has no camera; a phone whose camera doesn't work). The same 96 characters are sent as text. Because anyone could swap
that text, both phones also show a **check code** made from both key hashes, the room and both nonces (step 2 above; it appears once both are in the room: "Waiting for the other device…" until then), and two people **read it out to each other over a video call** (or Norman compares it on both of his own
screens). The admin goes on only when it matches; the names of the group go to the new phone only after it. Not for use without that check. The check code is 16 characters in four groups, 80 bits (findings H5). A QR code scanned with the phone's own camera app opens a link, which counts as text: both screens then show the check code too (a small extra step; use the app's own scan button to avoid it).

**A second phone, or a new one.** The same two scans, and the admin labels both of the player's devices (Norman, 2026-12-20). If the old phone is gone, the admin removes it in the same step. The data comes back
from any member; what was only on the old phone (preferences, a running game) doesn't.

**Removing a phone.** It is a **Fresh start of today's data** (section 5): a new list without the phone, `kept` holding what counts today, so the removed phone's
games and decks stay, and a new group secret sealed for the others (and the recovery key). Phones don't stay in the old room for the data, only for the door (section 1, M6c). A phone that is away gets the new
secret in the old room's door, from the admin or the Pi when it next meets them, or from a file: a file made after a removal carries the new secret sealed for each remaining phone. Edits
the removed phone made that the admin hadn't got (last night's game) are lost: they are not stored and never counted (F1; the admin enters by hand what is missing). The list's `removed` entries still carry the device's public keys (`{ id, name, at, keys }`, the id has to be their hash, at most `MAX_REMOVED` = 1000; a later list may not change them): they are the line identity the door uses to tell a removed device, and a removed id is never listed again. A removed phone is hidden from the data, offers "Join again" (which leaves the group and gets new keys) and "Leave the group", and is listed in the "Removed" fold on the group page for everyone. A phone that was away needs no passkey to catch up: the same two scans, or a file made after the removal; the door of section 1 (M6c) hands it the new secret while it is open, 30 days after the removal; the removed phone is told there in the same time.
**Several changes at once (F5).** Every list change by the admin runs alone under `navigator.locks` (`deck-atlas-admin-<group>`; a queue of our own where there are none, as in tests) and from the list it started from (`takeFrom`: "The list changed. Try again." if the stored list is no longer that one). A removal whose new secret was never made (the app stopped in between) is repaired by the admin device when it starts (F11). A new passkey must sign the new list's challenge before it is listed (F13). A gift from the current admin replaces a stored secret of the same number if that one's gift is not the admin's (F14). A list that is well formed, of this group and ranks above the stored one, but is not signed as the stored list asks, blocks the sender (F17).
**A removed device away from the admin in a handover or recovery (F6).** A device that holds a list naming it but refused three lists that rank above its own is "out of step": it shows the removed-device card without Leave and offers "Join again with new keys".
**Remove the old device in the same step (Norman, 2026-12-21).** When the admin adds a device for a player who already has one, "Add a device" offers "Remove the old device" (one chip for each other device of that player, never this phone). The new device is added first (one list), then the normal removal runs (a Fresh start of today's data without the old one, a new secret sealed for the new device too), so the player is never without a device if it fails. This is the way back for a player who pressed Leave and scans in again: the old entry would otherwise stay listed as a second device.
**Connecting.** Trystero with our own identity. A phone whose user id isn't on the list is **connected and ignored**: nothing is sent to it, and its
messages are refused before they arrive (`onReceive` sees the sender and the size first). Refusing it in the handshake made it retry about 20
times a second. The same gate stops a flood: one invalid signature from a listed phone, or a flood, stops reading from that phone for 10 minutes, also if it connects again (`BLOCK`; Norman, 2026-12-21). Checking costs 0.08 ms.
Two rooms at once (the group's and a one-time one) work.

**A device that never got the group (2026-12-24).** If a joining breaks off after the admin's Add, the device is on the list without the group. The admin's phone that added it remembers this (`db/without-group.ts`, `localStorage`, for each group; not shared, so a new admin doesn't know it) until the device says it got the group, is seen online, or is off the list. Admin > Devices then says "Didn’t get the group", and "Add a device" names the player's old devices by label, else by that, else by the day they were added. Nothing is removed by itself.

**No "Something's wrong" screen (Norman, 2026-12-20).** No detection logic either. The admin actions (add, remove, Fresh start, passkeys) are an admin panel on the admin's device, mentioned once when the group starts. Members tell the admin.

### Protocol version (Norman, 2026-12-21)

Phones run different builds for a while after every deploy: an installed web app takes a new version only on its next full start, and a suspended or offline phone keeps the old one. So
each conversation between two devices carries a **protocol version**, as peer-to-peer apps do: the same version works together, a different one is refused clearly instead of guessed at.
- `PROTOCOL` in `src/sync/protocol.ts`, now 1. Bump it only for a change that an older build would misread (a new action, a message whose meaning changed); a field that older builds skip
  doesn't need it. A missing version on the wire counts as 1, so the phones of 23 Dec work with later builds. A version that is not a whole number from 1 on is no version: a bad message.
- Sent in `protocol`: the new device's `hello` and the admin's `intro` in the one-time room (`joining-new.ts`, `joining-room.ts`), and the `hello` of the group's room (`members-connection.ts`).
  The door (`door.ts`) sends no hello; it checks the hello of the phone that comes to it.
- Checked on every one of them, also when the same device says hello again (it dropped out and came back). On a mismatch the connection log notes `protocol mismatch <theirs> <ours>` and
  that peer is not gone on with. The joining room is checked only after the sender's keys were checked against the scanned code, so a stranger can't raise it. The admin still sends its
  `intro` to a device of another version, so that the device finds out too.
- Joining screens, both sides (`OtherVersion.svelte`, an alert with Start again or Close): "The other device runs another version. Update the app on the older one." and, where this
  device is the older one, "The other device runs another version. Update this app."
- Group room: no screen. The phone is not sent anything and not read, and not counted as online. If it is the newer one, this phone's existing line says "Another phone sent something newer.
  Update the app." (`nearby.outdated`); if it is the older one, only the log says so, and that phone says the same on its own screen. The door ignores such a hello and gives no gift.
- The app asks the service worker for a new version when it starts and whenever it comes back to the front (at most once a minute). A waiting one is taken at once (a reload), unless a
  game runs or a joining, "Add a device", starting a group or the admin panel is open (`holdUpdates`, `src/ui/hold-updates.ts`); then the "New version" bar stays, and the update is taken
  when the last of them is closed.

## 5. Snapshots and Fresh start

- Each phone keeps a snapshot of the group every week, for some months, by itself. A snapshot is a **set of hashes** of the edits that counted
  (about 74 KiB for 10 years, so 26 snapshots are about 2 MiB).
- **Fresh start:** the admin picks today's data or a snapshot, sees what would change (counts, and a fold of names, Norman, 2026-12-20; the recovery and admin-handover screens come later in their own mockup), removes phones if need be and signs the whole as the new
  starting point: the list's `kept` (the hashes of what counts) and `dropped` (what was undone). From then on an edit counts if it is in `kept`,
  or is signed by a phone on the list and is not in `dropped`.
- A removal is a Fresh start of today's data, so the removed phone's games, decks and players stay. Only a Fresh start from a snapshot, or a
  `dropped` edit, takes something back.
- Edits that a remaining phone made and hadn't shared yet must survive. What was signed by a removed phone and isn't in `kept` is not believed and not stored (F1); what the admin had counted and superseded when it removed the phone goes.
- **The restore cutoff (F2):** the cutoff of a Fresh start from a snapshot is the smaller of the clock and the newest held edit + 1, never the bare clock; `recoverAdmin` brings a cutoff that is ahead of its clock back to the clock.
- **A Fresh start drops the old signatures:** the edits in `kept` need none, which keeps files small with quantum-safe signatures and is how a
  group moves to a new suite.
- The same step starts the group in this version (section 7) and can later move it to another suite: old signatures then no longer matter.
- Never unless forced (section 1).

## 6. Ready for quantum-safe cryptography

Where a quantum computer would matter: **not** in the encryption of files and messages (AES-GCM; NIST sees no need to replace even 128 bits,
and the new secrets have 256). It would in **sealing** (ECDH: recorded today, opened later) and in **signatures** (ECDSA: only once
such a computer exists, and only for new forgeries). So sealing would change first. This includes the secrets sealed for the recovery key.

Rules, from the first line of code:
1. Everything signed or sealed starts with its **suite** number, and the signature covers it. Unknown suite: refused, "update the app".
2. The list names the **lowest suite** the group accepts. Only the admin raises it and it never goes down, so nobody can talk a phone back into an old one.
3. All cryptography is in one folder, `src/crypto/`. Nothing outside it names an algorithm or calls `crypto.subtle`.
4. **No fixed sizes.** An ML-DSA-65 signature has 3309 bytes instead of 64, an ML-KEM-768 key 1184 instead of 65. Phones are named by a hash of their
   keys, never by the keys. The joining codes hold only hashes and a room, so they stay the same size. Size limits and the number of signatures
   per record are checked against these sizes now. A hybrid in a file, 10 years of data: about 22 MiB more before a Fresh start, which drops it.
5. A phone can have **keys of two suites** at once, so phones can change over one by one. The connection key stays P-256 in every suite.
6. The next suite is meant to be a hybrid: both methods have to be broken. Nothing made by ourselves, only standard methods.
7. A test brings a made-up suite 2 along and moves a group to it.

## 7. Moving the group

Decided with Norman on 2026-12-20: as simple as possible, **no code in the app that only serves the move**.

- **A script turns the old backup file into a starting file** (`tools/move-to-members/`). It reads the old file with the old key, checks
  every record as the app does (`readStored`), drops what the new version no longer has (`byOwner`, `phones`, `own`) and writes a plain
  starting file in the new format. Norman runs it on his laptop and types the old key himself; no agent sees the key or the group's data.
  The script is tested on made-up data only. The reading half is done (d1a76f2).
- **The app starts a group from that file with the same function as Fresh start** (section 5), which it needs anyway. So the new version never
  reads the old format and has no old key in it.
- **A phone that hasn't moved:** the new version leaves its old database alone and only says "Your group has moved. Scan in with Norman."
  Until then it shows no data. The old databases are deleted in a later version.

**The starting file** has to give each record in a form that hashes the same on every phone:
- `app`, `format`, `suite`; no key, no signature, no group id (the app makes the group at Start).
- For each record: its **id, unchanged** (games point at players and decks by id), its kind, and **all its fields in the new format**; `edits`,
  `byOwner`, `since` and `phones` are left out. Deleted and merged records stay (`deletedAt`, `goneAt`, `mergedInto`), since games point at them.
- **A time per record:** the newest edit time it had, **never later than the day of the move**. The replay orders by time and refuses future times,
  and Norman's backup may hold edit times in the future (the old repair rule once allowed raising times).
- The group's name, and the players, so that Norman can pick himself.
- Values exactly as the app would check them (`readStored`), so every phone gets the same bytes and so the same hashes.

At Start, Norman's phone turns each record into one starting edit by "the start", hashes them, and signs the list with that set as `kept`.
Edits in it need no signature, and record ids from before the move don't have to name their maker.

**The day,** the afternoon of a game night (all phones and the Pi already have everything through the Pi):
1. A file from the old app on Norman's phone; the script makes the starting file from it.
2. Push the new version.
3. Norman: "Start a group" from the file, so he is the admin with all the data. He makes his passkey (or starts without one) and writes down the recovery code. Then the Pi
   scans in through the SSH tunnel, as text with the check code.
4. At the table everyone scans in. Who isn't there scans in the next time they meet Norman; nothing has to be moved for them.

**If it goes wrong:** undo the push; the old version is back within minutes, with the old data untouched, and the night goes on with it.
Before the day, the whole move is rehearsed on made-up data on real phones.

## 8. Steps

Each with its attacks from section 2 written as failing tests first. Workers are Sonnet; Norman reviews M1.

- [x] **M0. Find out** (no app code): done, see [members-findings.md](members-findings.md). Trials in `spikes/members/`.
- [x] **M1. `src/crypto/`:** suites, keys, signing, sealing, the recovery code, the passkey check. No screens, no data. Files (new folder, nothing else changes):
  - `suite.ts`: `SUITE_1` with its algorithms, `isKnownSuite`, the domain tag `deck-atlas:<purpose>:v1`.
  - `bytes.ts`: canonical encoding of what is signed (sorted keys, like `canonical` in `src/core/values.ts`, as UTF-8 bytes), base64url.
  - `keys.ts`: `makePhoneKeys()` (ECDSA and ECDH P-256, `extractable: false`), `addGroupKeys()` / `loadGroupKeys()` / `deleteGroupKeys()` in a small database of
    its own (`deck-atlas-keys`, one entry for each group and suite since round 2), `phoneId(publicKeys)` (SHA-256 of the raw public keys), `trysteroUserId(jwk)`.
  - `sign.ts`: `sign(keys, purpose, data)` and `verify(publicKey, purpose, data, signature)`; the suite and tag go first and are signed; high-S
    signatures are refused; `editId(payload)` = hash of the payload, never of the signature.
  - `seal.ts`: `seal(publicKey, bytes)` / `open(keys, box)`: a fresh ECDH key, HKDF-SHA-256 with the tag, AES-GCM.
  - `recovery.ts`: `newRecoveryCode()` (128 random bits, shown in groups), `sealRecoveryKey(code, key)`, `openRecoveryKey(code, box)`.
  - `passkey.ts`: `verifyPasskeySignature(spki, challenge, origin, rpId, assertion)`, the checks the trial page makes.
  - **Tests first:** a signature with another purpose, group or suite is refused; an unknown suite is refused; a high-S signature is refused; a
    tampered byte is refused; sealing for one phone can't be opened by another; keys survive closing and opening the database (fake-indexeddb
    keeps `CryptoKey`s only in memory, so the real check is an e2e test in Chromium); a recovery box with a wrong code fails; a passkey assertion
    recorded from the trial is checked; and a test that no file outside `src/crypto/` calls `crypto.subtle`, at first with the exceptions
    `src/sync/group-key.ts` and `src/sync/file.ts`, which go in M5.
- [x] **M2. The replay** (`src/core/`): edits, who may make them, replay to records, ids that name their maker, the future-date limit (A2, A3, A4). Pure
  functions; the trial's tests (`model.test.ts`, `stories.test.ts`) carried over. The largest risk, so early.
- [x] **M3. The member list:** format, the admin's passkey and phone-key signature, ranking, `kept` and `dropped`, removal (A8, A9, A11). `src/crypto/list.ts` (format, reading, ranking, next list, removal), `list-accept.ts` (signing, `acceptList`), the recovery key in `recovery.ts` tied to the group id.
- [x] **M4. Storage and Fresh start:** a new database layout (every kept edit per record, and the records worked out from them), the starting file
  (section 7), Fresh start, removal as a Fresh start, snapshots (A5, A6, A7). The new version never opens the old format. Database `deck-atlas-members-<group id>` with `edits` (by id; indexes `record`, `signer`, `time`), `list` (the newest list, one row), `records` (the replay's result; index `kind`) and `snapshots` (by time). `members-store.ts` takes lists and edits only through `acceptList` and `openEdit` and works the records out again; `fresh-start.ts` builds the next list's body for the admin to sign (today's data or a snapshot, with removals) and says what would change; `takeList` then drops what the list no longer needs; `snapshots.ts` takes one a week and keeps 26; `starting-edits.ts` and `src/core/starting-file.ts` start a group from the starting file (format `deck-atlas-start/1`).
- [x] **M5. Connecting:** Trystero identity, ignoring unlisted phones, the one-time joining room, the new group secret after a removal and its file form (A1, A10). What was built, and where:
  - **Our own key as Trystero's identity** (`crypto/identity.ts`): the connection key is the signing key in suite 1 and a P-256 key of its own in a suite whose signing key isn't P-256 (`PhoneKeys.connection`, `Suite.ownConnectionKey`, `hasOwnConnectionKey`). It is in the list entry's keys, in the phone id and so in the list's hash. Trystero's handshake is the only thing it signs (a payload not starting with `trystero:` is refused).
  - **The list entry** has `kind` (`device` or `server`), `label` (plain text, at most 20 characters; empty for a device, required for a server) and, for a server, the made-up player `servers/<id>`, so it owns nothing and counts as nobody's phone in the replay. A server can't be the admin. Both fields are in the signed body (Norman, 2026-12-20).
  - **Group secret and gift** (`crypto/secret.ts`, `gift.ts`): 256 bits, numbered; the room's name and password come from it and the group id. A gift is the secret sealed for named phones (and the recovery key when it is new), **signed by the admin's phone key** (not the passkey: a gift changes nothing the list says). Sealing is anonymous, so a phone checks the signature against the admin of the list it holds before it opens its box. Any phone that holds a gift may pass it on, also in a file's header.
  - **The group's room** (`sync/members-connection.ts`, `gate.ts`, `limits.ts`, `members-wire.ts`, `batch.ts`): messages are JSON text; a phone that isn't on the list is connected and ignored (nothing sent, refused before it is put together, nothing kept about it). A listed phone is blocked for the connection after one forged signature, a message over its action's limit, more than 200 edits in a message, or more than 600 messages / 64 MiB / 20,000 edits a minute. Lists go first, in order (`listsAbove`), then the gift, then `have` (edit ids) when both hold the same list, then edits in pieces of 50. Edits that arrive close together are one batch and one replay. Main's `maxReceiveBytes` (a3c1420) is not on this branch: the members code sets its own (16 MiB).
  - **The one-time joining room** (`sync/joining-room.ts`, `crypto/joining.ts`): the 96-character code, the 16-character check code, hello with whole keys checked against the scanned hash and the sender's Trystero user id, intro, `go` (with the rank of the list a listed device holds), welcome. The admin picks player, name, kind and label on the admin's device; the new device types nothing, and its messages carry only its keys and a rank.
  - **"Got it"** (2026-12-24, after a join that failed twice on the night of the move): the new device says `got` once it has taken the welcome in, and only then does the admin's device say
    it was added. A send that went through proves nothing: the connection may be dead for seconds before it notices. A device that drops out before its `got` is waited for (45 s) and sent
    the welcome again, at most 5 times; if it is seen in the group's own room it counts as added. `hello` and `intro` say whether a side knows `got` (`confirms`), so the protocol version
    stays 1 and builds of 23 Dec still join, as before. While the admin's device is missing, the new device enters the room again every 12 s, because Trystero by itself tries once and
    then only once a minute (S8+, 24 Dec: Wi-Fi off for 20 s). That alone is not enough where the browser hides the phone's address in the Wi-Fi (data-and-sync.md, mDNS): the screen then says that the connection
    dropped and offers "Allow the camera" (`LostAdmin.svelte`), which makes the browser give the real address; on the S8+ it was in 13 s later, in the same Add. The admin's own device says "was added" only from the adding screen, not when the list has the entry. Tests: `members-joining-got.test.ts`.
  - **A listed device that was away** gets the lists it lacks and the newest secret by the same two scans (`members-admin.ts` `catchUp`, `members-join.ts`), no passkey; if it stays away past the door of the old room (M6c) it needs these. A removed device is told so and has to join with new keys.
  - **After a removal** (`members-admin.ts` `adminRemove`): Fresh start of today without the phone, signed, taken, then secret number + 1 sealed for every phone left and the recovery key. The phones that are online get the lists and the gift in the old room and move to the new one by themselves (`Link.moveToNewestSecret`).
  - **The file form** (`sync/members-file.ts`, `members-file-link.ts`): plain header (group, secret number, the gift), body gzip locked with the secret: the lists a phone behind a handover needs, and every edit. A phone that was removed has no box and can't open it.
  - **The two `crypto.subtle` exceptions** (`sync/group-key.ts`, `sync/file.ts`) went with the old code in M6a: `tests/crypto-only-here.test.ts` now allows `crypto.subtle` only in `src/crypto/`.
  - **Folder rule:** `sync` may import `crypto` (types, the user ids of the list, the joining codes, the room's name) and nothing else new; it never reaches storage: the database's functions are handed to it as handlers (`GroupStore`), put together in `src/members-link.ts`. `tests/folders.test.ts`.
- [ ] **M6. Split in two (Norman, 2026-12-20).** The four test layers are in [members-testing.md](members-testing.md).
  - [x] **M6a. The switch-over:** the app onto the members database and sync; the old shared-key code removed (the two `crypto.subtle` exceptions go); "Your group has moved"; starting a group through the new flow (from the starting file too); ending the "new groups are paused" hotfix.
  - [x] **M6c. The door to the old room** (Norman, 2026-12-21), after M6a, before M6b: after a removal the admin's device and a server (not every member's device since round 2) also join the room of the previous secret and hand the sealed gift to listed devices that show up, for 30 days (section 1; until 2026-12-24 only until all of them were seen in the new room). The admin panel's "Away since <date>" for a device still away after that is M6b.
  - [x] **M6b. The screens**, built from [ui-kit.md](ui-kit.md) and `mockups/members.html`: members add the app to the home screen first and scan in from there (on an iPhone the home-screen app has storage of its own, phone test 2026-12-20); the two scans, joining by text with the check code, the group page (see below), the admin panel (devices, passkeys, waiting edits with "Drop them", Fresh start), the removed device's screen. The group page's order (2026-12-21): the name with Rename (admin) and the shield (the admin panel; for a member the way to the recovery code); after starting, "Add your decks" and "Add a device"; for a member "<name> is the admin. Tell <name> when something looks wrong."; **People** with a "?" (how sharing works) and, for the admin, a "+" at the end, then the people by name with the servers; under them one quiet line only when something is off ("No internet", or "Nobody else online" with Search again; "Another phone sent something newer. Update the app."); the admin's **Removed** fold; **Send or open a file** with its "?", Send a file and Open a file side by side, and the result box under them; for a member "Scan in with the admin"; Leave the group (or "Leave after the game."); the connection log, a little apart below it (only for debugging, it goes later). There is no Wi-Fi row and no "You are the admin" line. The first time a phone that is the group's admin opens the page, a window says once that the shield opens the admin panel (`AdminWelcome.svelte`, remembered per phone and group in `localStorage`, forgotten on leaving; the guide for a new admin is in BACKLOG.md). The recovery and admin-handover screens come later in their own mockup. Deleting a deck for good asks for the deck's name (section 1).
- **The move: 23 December 2026 (Norman, 2026-12-21).** Every player who uses the app is at the table, so it is a clean move: all scan in that night; the door is not
  needed then. Plan:
  - **21 Dec:** the independent Opus review (design and code); fix everything it finds (Norman); check that the moving script's output is the starting file the app
    reads, finish it if not, tests on made-up data.
  - [x] **The Opus review's fixes (Norman, 2026-12-21 evening):** the review is `deck-atlas-reports/2026-12-21-members/opus-security-review.md` (F1–F19). Fixed in round 1 (`members-fix-a.md`, `members-fix-b.md`) and round 2 (`members-r2-a.md`, `members-r2-b.md`). Decided:
    - [x] **Waiting edits are dropped** (F1): a removed device's edits never count; the admin re-enters by hand what is missing. No panel row, no "Add them"/"Drop them".
    - [x] **Records lock when a device is added** (F4): once a player has a device on the list, a non-owner edit of that player's records counts only if it is in `kept`, whatever its date. Adding the device puts the current winners of the player's records into `kept`. Time only orders last-writer-wins. Also: a non-kept edit dated before its signer's own `added` doesn't count.
    - [x] **The recovery code ranks above everything** (F2, F6, F7): a higher term is exempt from the monotonic checks (cutoff, removed); the recovery screen can drop the security keys.
    - [x] **The door only on the Pi and the admin's device** (reverses the M6c choice that every device keeps it).
    - [x] **Keys per phone and group, before the move**: each group gets its own key pair on a phone, made at start or join (F12).
    - [x] **Joining** (F8, F9, F18): a commit-then-reveal check code, a link counts as text, the names only after the admin's "Matches".
    - [x] **"Remove the old device"** in Add a device (D2).
  - **22 Dec:** push the `members` branch (not main) for CI, so the iPhone (WebKit) tests run (Norman's OK; first check that CI deploys only from main). Phone checks
    `docs/members-phone-checks.md` A–D on a served members build, YubiKey A and B over NFC first; the Pi joins a made-up group by text (never with its real profile).
    The rehearsal (E) on made-up data. Merge `main` into `members`; all checks green.
  - **23 Dec, about 2 hours before the night** (time for a hotfix): Norman makes the old backup file on his phone, runs the script, the members version goes to main
    (push with Norman's OK, CI, deploy, check live). Norman: "Start a group" from the file with YubiKey A and B, writes down the recovery code; the Pi joins by text
    through the SSH tunnel. **At the table:** everyone scans in. If it goes wrong: undo the push.
  - **After:** M8, members-10 (a display-size change leaves "Add a device"), the Pi's old profile, deleting the old databases in a later version.
- [ ] **M7. Moving:** the script (the reading half is done, d1a76f2), a review by someone who tries to break it, a rehearsal, then the group.
- [ ] **M8. The server package (Norman, 2026-12-20):** after M7, `tools/server/` (setup script, boot unit, README) and the Pi's scripts and updates in the repo, so others can replicate it (BACKLOG.md).

## 9. To find out

Nothing here holds up M1. The first holds up M6 and M7.

1. **Real phones** with the trial page `spikes/members/phone/` (HTTPS, an address that isn't `atlas.n62.dev`; steps in findings section 4):
   an Android (fp6) and an iPhone, each browser counted separately. Keys survive a reload, a restart, an update and (iPhone, in a tab) 8 days unused;
   the passkey works and whether it is "backed up"; how long 5000 checks take on a slow phone; whether a scanner reads the codes at a normal distance and how long it takes.
   Not tried: Firefox, and anything on the Pi.
   iPhone, iOS 18.7, 2026-12-20: keys can't be exported and survive a reload; sign 0.42 ms, verify 0.3 ms; Ed25519 and X25519 yes, ML-DSA and
   ML-KEM no; storage not persisted (Safari may clear it after 7 days unused); the home-screen app has its own storage; a passkey can't be
   made without an Apple ID (only the admin needs one).
   fp6, Brave (Chrome 159), 2026-12-20: keys can't be exported and survive a reload and reopening; verify 0.18 ms; ML-DSA-65 yes, ML-KEM-768 no;
   Brave adds only a shortcut, not an app, and the shortcut shares the browser's storage. Passkey on YubiKey over NFC with PIN ("save another way",
   past KeePassDX), made with no resident key: ES256, signs with a tap and verifies with no server, not backed up; about 251 bytes travel with the list.
2. **What a Fresh start keeps:** only the edits that count, or also those a snapshot names, so that older snapshots stay usable. **Chosen in M4, confirmed by Norman 2026-12-20:** only the edits that count (`kept` = the replay's winners, or the ids of the snapshot restored). Keeping every snapshot's ids too would add up to about 2 MiB to every list that travels. The cost: a snapshot from before a removal can restore only what the phone still holds, and the admin is told how many of its edits are missing.
3. **Backups of phones** (iPhone, Android) with keys that can't be exported: probably nothing is restored and the phone scans in again [assumed].
4. **Trystero over the real relays:** whether ignoring an unlisted phone stays calm there, and how long a second room takes on a phone.
5. **ML-DSA on phones:** timings, and whether WebCrypto on phones offers it by the time a second suite comes. Not needed before suite 2.
6. **M5 notes (2026-12-20).**
   - **Replay cost:** a full replay per batch, not incremental: an edit with an early time that arrives late changes everything after it. Batching (`sync/batch.ts`) makes ten messages of a catch-up one replay. A real phone's time for 5,000 edits is item 1.
   - **Recovery key and a suite change:** `makeRecoveryKeys(suite, code, group)` makes the keys of one suite. A Fresh start that moves the group to another suite has to make them again, which needs the recovery code typed by the admin, and a new box in the list; that is part of the suite change itself (not before suite 2 exists), not of M5.
   - **A phone behind by more than 50 handovers** (`MAX_CHAIN`) has to join again. A phone behind a handover that meets nobody who holds the chain waits until it meets one.
   - **A newly added phone's list reaches an old phone only from phones that hold it** (the admin, or any phone that took it). A phone that was away during the adding and the removal gets both by the lists in order.
   - **The cutoff uses the admin's clock** (`now` at the restore): a phone whose clock is behind loses edits made after the restore but dated before it.
   - **No compression** on the wire (plain JSON text); the file is gzip. A hybrid suite's signatures make messages larger; `SIZES` in `sync/limits.ts` have room (edits 8 MiB for 50).
   - **Group secrets are kept as plain bytes** in the members database (`secrets`): the keys that can't be exported protect who is on the line and who signs, not the data's secret, as the old group key was never protected either. Wrapping them with a key that can't be exported is possible later.
   - **A file can't start a phone that has no group:** it joins by the two scans first. A file of the old format is refused in words ("moved first").
   - **Device `name`** in the list entry now holds the player's name the admin picked; whether the list needs it next to `player`, now that it has a `label`, is for M6b to decide (it is covered by the hash either way).
   - **Pass-on of edits** goes to phones that hold the same list; a phone with an older list gets everything at its next connect, after the lists.
   - **Where to look hardest:** `crypto/gift.ts` (the signature before the box), `crypto/joining.ts` (`openWelcome`), `sync/joining-room.ts` (keys against the hash and the user id), `sync/gate.ts` and `members-connection.ts` (what a phone that isn't heard can cause), `crypto/list-accept.ts` (optional passkeys: the held list's passkeys decide), `crypto/list.ts` `readList` (kind, label, server rules).
7. **M6a notes (2026-12-21).**
   - **What changed.** `Database` (`src/db/database.ts`) is now the members database with the old read API on top (`players`, `decks`, `games`, `group` views without `kind`; a player's `phones` come from the list's device entries; `getOwn()` gives `{ me }` from this phone's list entry), so `core/` and the screens' reads are unchanged. `create`/`edit` (`src/db/edit.ts`) keep their signatures and sign an edit (`takeEditsChecked`); `db.saved` listeners share the new ids over the line. `src/db/start-group.ts` starts a group (admin keys, recovery code, v1 list with no passkeys, then v2 adding the device passkey signed by the phone alone, secret 1, starting file as edits). `src/members-app.ts` is the one place the screens call to start, join, add a device and move files (`tests/folders.test.ts` has a folder `members` for `src/members-*.ts`: it may import core, crypto, db and sync; Settings may import it). `src/nearby.svelte.ts` is `linkGroup`.
   - **Groups.** A group is the database `deck-atlas-members-<group id>`, chosen in `localStorage`; starting or joining makes a new database, chooses it and starts the app anew. Old databases (`deck-atlas`, `deck-atlas-<hex>`) are only read, never changed, by `hasOldGroup()`: the phone then says "Your group has moved".
   - **Removed:** `src/sync/{connection,list,key-link,group-key,file}.ts`, `src/db/receive.ts`, the key/alias/invite/scanner/QR screens, `StartPaused`, `VITE_NEW_GROUPS` (CI and playwright config). `group-key.ts` and `file.ts` live on as `tools/move-to-members/old-key.ts` and `old-file.ts` for the moving script, with their tests; `src/core/merge.ts` stays for the script too (M7 can fold it into the script). `MiB`, `FILE`, `FileProblem` moved to `sync/limits.ts`, `RELAYS`/`STUN` to `sync/room-port.ts`. `tools/measure-sharing/run.mjs` is gone (it measured the old connection); `made-up-group.ts` stays.
   - **Rules the replay forced on the old screens:** a player who uses the app (has a device on the list) is never merged away (`core/merging.ts`); a deck for such a player can only be made by that player; "delete for good" is the owner's alone and also sets `deletedAt` so that a restore made meanwhile on another phone loses to it. A new player is made by the admin when a device is added ("Or a new player").
   - **Passkey names** are at most 24 characters (the coordinator said 20; "Passkey on this device" is 22) and unique in a list, trimmed and without regard to case (`sameName`, `readList`).
   - **Plain screens that M6b restyles or replaces:** `StartGroup.svelte` (name, your name, "Set up a passkey on this device", the grey "Start without a passkey" with the kit `Confirm`, the recovery code with an "I wrote it down" tick; the starting-file picker is a plain link and a select), `JoinGroup.svelte` and `AddDevice.svelte` (the two codes as text fields, the check code, the player/new player/name fields), `Group.svelte` (You are, Add a device, Share, Leave), `ShareFile.svelte`, `NoGroup.svelte` and the Settings placeholder ("Your group has moved"), `AddGroup.svelte` (menu: Join a group / Start a new group). **Not built, M6b:** QR codes to show and scan (`qr-code.ts` and its test are kept, unused; the scanner and `read-key` were removed, see git history), `#pair=` links opened from the home-screen app, "Use security keys instead" and the passkey switch, the admin panel (devices, passkeys with names and the unique-name line, waiting edits and "Drop them", Fresh start, remove a device, "Away since"), the removed device's "Join again with new keys", the people list and the "Removed" fold, deleting a deck for good by typing its name, recovery and admin-handover screens.
   - **Live queries and the phone's promise.** Dexie's `liveQuery` stops following reads after an `await` of a plain promise; `Database.thisPhone()` (`Dexie.waitFor`) is what read paths must use to get this phone (`src/db/live.test.ts`). Found by e2e: the deck list did not follow a new deck.
   - **A starting file in the screen is kept with `$state.raw`:** through a Svelte proxy the starting edits hashed differently and were not taken.
   - **A second tab of a phone** has this phone's id on the line: `nearby.phones` leaves it out and counts others once, and a tab connects again when another tab took in a new list.
   - **e2e (mobile-chromium, WebKit can't run here):** groups start through the real screens, from a starting file (`startingFile`, `playersWithDecks`, `groupWith`); a player who uses the app gets a second phone that joins by the two codes over the fake relay (`groupWithApps`); `joinGroup` in `e2e/phones.ts` does the whole joining. New: `e2e/members.spec.ts`, `e2e/passkey.spec.ts` (Chromium's virtual authenticator; the page is opened as `localhost`, as a passkey needs a host name). Removed with their features: key, alias and QR code specs (`qr-code`, `database`, `groups-hardening`, `several-groups` specs and their checks of several groups on one phone, the E4 hardening cases, and `#join=` links). Several groups on one phone still work in the code (`Groups.svelte`, `switchTo`) but have no e2e test now: M6b should bring one back.
   - **Where to look hardest:** `src/db/edit.ts` (what a phone may create or change before it signs, against what the replay decides), `src/db/start-group.ts` (the first list and the passkey as the second one), `src/members-app.ts` (`passkeyFor`: a device with a list that has passkeys but no credential id of its own throws; a security key can't be used yet), `src/db/groups.ts` (`removeEmpty` deletes group databases with no list: a start or join that didn't finish), `tools/move-to-members` (imports after the move).
8. **M6c notes (2026-12-21).** *Round 2 (2026-12-21 evening, `docs/members-r2-b.md`): only the admin's device and a server keep the door (`keepsDoor`, `db/members-doors.ts`); the record is kept everywhere. Where the notes below say every device, read admin and server. Since 2026-12-24 the door stays open the full 30 days, also when all have been seen (item 11).*
   - **What it is.** `sync/door.ts` joins the room of the old secret and answers a listed phone's `hello` that names an older secret with the admin's gift of the newest one, once for each connection of that phone. Of what arrives it reads only `hello`, through the same `Gate` and its limits; every other action is refused before it is put together, nothing is stored, and a phone that isn't on the new list (the removed one, a stranger) is ignored as in the group's room. `db/members-doors.ts` keeps the record (`doors` table, one row: the old secret's number, when this phone moved on, the phone ids seen in the new room), `doorIsOpen` (still on the list, someone unseen, under `DOOR_MS` = 30 days) and `awayDevices(db, ownId, now)` for M6b: the listed phones not seen once the door has closed, each with `since` (the day the door opened) and the list entry; empty while the door is open. `members-link.ts` (`linkGroup`) opens the record when it leaves a room for a newer secret, marks phones seen from `onOnline` of the new room (only a room newer than the door's counts), and opens or closes the door's connection from the record, also at start, so it survives a restart. A phone seen after the door closed is still counted (the record stays until the next door replaces it).
   - **Hello instead of "on join".** The door waits for the away phone's `hello` and doesn't send on join: the phone sends its hello when it has the door's phone registered, so the gift can't arrive before it is ready to take it, and a phone that is up to date gets nothing. This reads one small message of a listed phone; Norman's "takes nothing" is kept in that nothing is stored or changed by it. If it must read nothing at all, send on join instead and accept that a gift may be dropped when it arrives early.
   - **One door, the room this phone left.** A phone that jumps (away across two removals) leaves the room of the secret it held, not of the one in between, which it never had. Phones of different numbers then sit in different old rooms: that device needs a file or the two scans, as decided.
   - **Thirty days run from when this phone moved**, not from the removal: a phone that took the gift late opens its door then (it also opens a door of its own, and closes it at once when all are already in the new room). The time is checked when the app starts, when a phone says hello at the door and when phones come or go in the new room; a timer would overflow (`setTimeout` can't wait 30 days).
   - **Gifts arrive several times** when several doors answer; `takeGift` takes the secret once (`putSecret`), but `onSecret` fires for each concurrent one and the moves queue behind each other (`Link.idle` now waits for a move). Harmless.
   - **Tests:** `src/members-door.test.ts` (the story in the fake world: away device back within 30 days, removed device gets nothing and its messages and a hand-made phone's `edits`, `lists`, `have`, `gift` are refused, closing when all are seen, also after a file, closing after 30 days with the clock injected, a restart keeps the door, a second removal replaces the door, `takeGift` takes only a newer number) and `src/db/members-doors.test.ts` (the records, `awayDevices`, and a migration test: a database of version 2 opens as it was with an empty `doors` table, Dexie version 3).
   - **Where to look hardest:** `Link` in `members-link.ts` (the order: the record is opened before the new room, so that phones seen there count; the queues), `sync/door.ts` (what the gate lets through).
9. **M6b notes (2026-12-21).** Built in two worktrees and merged: what each part did and decided is in [members-m6b-join.md](members-m6b-join.md) (part A) and [members-m6b-admin.md](members-m6b-admin.md) (part B). At the merge: the group page has one button in the line that names the admin, "Admin" (the panel) or "Admin recovery" (a member); the panel's "Add a device" and "Add a server" open part A's `AddDevice` with `kind`; the "Removed" fold lists `list.removed` by name and day ("Tobin, removed Sun 13 Dec"). The removed device's screen has an e2e (`e2e/admin.spec.ts`); the removed phone is given the newest list by hand there, because nothing tells it yet (see below). Open questions, in short:
   - **Waiting edits can't arrive yet** (B): done afterwards, see item 10.
   - **How a removed phone learns it was removed**: through the door, see item 11. The away-device screen ("Scan in with <admin>", told "removed") is still not built.
   - **Join again with new keys on a phone in several groups** (A): built as offered only on a phone with one group. **Replaced in round 2:** keys are per group, so "Join again with new keys" is always offered; it leaves the group (its data on this phone goes with its keys), and the app starts anew on the join page.
   - **The scan screens** (A) are one screen per side that shows its code and scans, in either order, not the mockup's fixed order. OK?
   - **Recovery and handover** (B, no mockup, built from the kit): the recovery code is pasted back at the start after the group is made (the mockup has it before the passkey step); a handover keeps security keys and drops the device passkey, so a new admin may meet the red "no passkey" line; the key name limit is 24, not 20; "Delete game" has no typed name; the recovery code is not asked for a Fresh start. All to be checked on a phone.
   - **Not done:** no e2e for a denied camera; no screen to rename a device’s label.
10. **Waiting edits (2026-12-21, Norman 2026-12-20: "last night's game"). Dropped again by the review's F1 the same evening: a removed device's edits never count, nothing waits, there is no panel row and no "Add them"/"Drop them" (`adminSettleEdits`, `readWaiting`, `AdminWaiting.svelte` are gone; `removed` keeps the keys, `dropped` stays for a Fresh start from a snapshot). What follows is the history.** What a removed device made that the admin hadn't got now reaches the admin and is shown in the panel's waiting row (before, every phone deleted such edits when it took the removing list).
   - **What changed.** `RemovedPhone` has `keys` (`WireKeys`, read as a listed phone's: the id must be their hash); `readList` checks them, `acceptList` refuses a list that changes a removed phone's keys or forgets one, `MAX_REMOVED` = 1000 (every read hashes each entry). `editCheckOf` (now in `crypto/list-views.ts`, split from `list.ts` for the 300-line rule) lists the removed keys as signers; `takeEditsChecked` stores such an edit with its signature, the per-signer cap applies, a wrong signature counts as forged. `prune` (in `takeList`) keeps edits of removed phones that aren't dropped, and for a phone removed by this very list deletes those the old replay counted and no longer needed. The replay is unchanged: it knows only listed phones, so waiting edits count for nothing and every phone reaches the same records (`replay-random.test.ts` now has waiting edits that the admin adds or drops: 146 waiting, 33 added, 50 dropped in 1500 histories).
   - **Decided as Norman would:** "Add them" and "Drop them" are the existing `adminSettleEdits` (`kept` or `dropped`, passkey as for any list). A Fresh start from today's data leaves waiting edits waiting (the row stays until one of the two); one from a snapshot deletes them through the cutoff, like any late edit. Old removed entries (a list made before this) can't be read: no real group is on this branch.
   - **Not done:** the stale row from a phone that was behind (see section 4) can't be told from a real one; the admin sees it only as edits to add or drop. The old list's `removed` could not be read by an older app version (none exists).
   - **Where to look hardest:** `readRemoved` in `crypto/list.ts`, `prune` and `takeList` in `db/members-store.ts` (which edits go on removal), `tests`: `db/members-waiting.test.ts`, `members-waiting.test.ts` (over the fake line).
11. **A removed device that was away learns it (2026-12-21).** The door (`sync/door.ts`) also sends the signed lists to a peer whose verified user id is that of a phone in the newest list's `removed` (`removedUsers`: from the keys the list keeps), once for each connection, when the peer joins the old room. It sends them in the order a phone takes them: the handover lists (`allLists`: the chain and the current one; the door can't ask which one the removed phone holds, because it reads nothing from it), so a phone that is behind a passkey change or a handover can still take the newest. Nothing else goes to it: no gift, no edits; its messages are refused at the gate as before. The removed phone takes the lists as any phone does (`takeList`) and `afterStateChange` shows its removed screen (`onRemoved`).
   - **The removed device can see the newer names this way** (the lists carry the group's device names, labels and the "Removed" names): for Norman to decide later (noted in `members-night-notes.md`).
   - **For the full 30 days after the removal (Norman, 2026-12-24).** The door used to close when every listed device had been seen in the new room; if every remaining member was online, a removed device was never told, and in a group of two no door opened at all (found on the emulators). Now `inTime` (`db/members-doors.ts`) keeps it open `DOOR_MS` as long as the list names a removed device. Only a removal makes a new secret, so nothing else opens a door; if a recovery brings the only removed device back, the door closes once all were seen, as before, and is opened again with the new list so that the device gets the gift. The cost: one more room connection on the admin's device (and the server) for 30 days. "Away since" is unchanged.
   - **Still not told:** a device that comes back after the 30 days, one that comes while neither the admin's device nor the server is online, and one removed before a second removal that has not come back by then (one door: the second removal's takes its place). Scanning in with the admin tells it.
   - **Sent when the peer joins**, so it can be lost if the removed phone has not yet registered the door's phone when it arrives (the fake relay doesn't do that); to be seen on real phones (item 4).
   - **Tests:** `members-door.test.ts` (the lists arrive once for each door and connection, nothing else, also across a passkey change, a stranger gets nothing), `members-door-removed.test.ts` (a group of two: online, away, both apps started again, after the 30 days, brought back), and the e2e in `e2e/admin.spec.ts` (a group of two).
12. **Three fixes after the first emulator test (2026-12-21).**
   - **R1, the block follows the phone (Norman: "Block 10 min per device").** `Gate` keeps its blocks and counts by the phone's user id, not the connection's peer id: a block ends 10 minutes after it was set (`BLOCK` in `sync/limits.ts`), a new connection doesn't lift it, and after it the phone is let in with a fresh count. `forget` is gone. The door, the group's room and the joining room use the same `Gate`, so all three hold it the same way.
   - **members-3, a refused join says so.** When the admin's device finds that the new device's keys belong to a removed device, it sends `refused` (with its keys, checked like `intro`) in the joining room instead of `intro`; the new device shows "The admin removed this device. It can't join with its old keys." (after the check code matched, when the codes went by text) and nothing of the group. The admin's screen says the same as before.
   - **members-4, new keys after Leave.** The way to new keys is that refusal, not the Leave: a phone that left on its own is still listed and is let back in by "Catch it up" with its old keys, so Leave must not renew them. The refused screen offers "Join again with new keys". **Round 2:** keys are per group (`members-r2-a.md`), so Leave takes the group's keys with it and a phone that scans in again from "+" always has new keys; the refused screen is reached from the group page's "Scan in with the admin", and "Join again with new keys" there (and in `RemovedDevice.svelte`) is Leave and then the join page, with no "other groups" restriction.
13. **Emulator findings fixed (2026-12-21, members-5 to -13).**
   - **members-8, the weekly snapshot.** `linkGroup` calls `takeSnapshot` when the link starts and whenever the data changes (it does nothing until the newest is a week old; one run at a time), so the first is taken at once and "Fresh start from a snapshot" has something to offer. A phone that joins takes its first before its data has arrived (small); the next comes a week later.
   - **members-6 and -7, "stopped".** A side that says the check codes differ sends `stopped` and leaves; the other shows "The new device stopped" / "The admin stopped", so neither waits for nothing. A join that fails because the admin is gone says "That didn't work. Cancel and start again" (no "Couldn't save"). Not done: an admin whose app is killed sends nothing, so the new phone still waits until the room expires after 10 minutes.
   - **members-5:** cancelling the lock's sheet (`NotAllowedError`, `AbortError`) is no failure in `Attempt`.
   - **members-9:** `count()` for plurals in the admin panel. **members-11:** the panel's result line goes when another page opens; "x was added" notices go when someone is taken off the list. **members-12:** a removed device's Atlas shows no deck count. **members-13:** the join carries the group's name from the admin's intro to the first page.
   - **members-10 not fixed:** a display-size change most likely makes Chrome restart the page (not checked), and the half-done add is in memory only; keeping it would mean saving the screen's state, for a case that is rare and harmless (nothing is added until both confirm).

