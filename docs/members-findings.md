# Members: what M0 found

The answers to section 9 of [members-design.md](members-design.md), with trials, written on 2026-12-20. Made-up names and data only. The
trials are in `spikes/members/` (its README says how to run them). Every claim is marked: **[measured]** in a trial here, **[source]** read in
code or docs (where is said), **[assumed]** not checked.

## Conclusions

1. **Sign each edit, keep every signed edit, and work out what counts by replaying them in time order.** Not per field (92 MiB more with
   quantum-safe signatures), not per record (a merged version has no signer). Judging an edit once, when it arrives, as section 3 says, gives
   different results on different phones: 231 of 300 random histories ended differently [measured]. Replaying all kept edits with the newest
   list gave the same result in 2000 of 2000 histories, 40,000 orders [measured].
2. **The replay closes the owner gap** (stories 1, 2 and 3 of [owner-gap.md](owner-gap.md)), because the list says from when a player uses
   the app [measured, `stories.test.ts`]. `byOwner`, `since` and `phones` are no longer needed.
3. **The plan loses data when a phone is removed:** "only who is on the list counts" also throws away everything the removed phone ever
   signed, years of games included. A removal has to keep what the admin had at that moment (a "kept" set). It is the same step as Fresh
   start, and nothing else is needed.
4. **The hybrid code 1 doesn't fit into a QR code** (4386 characters; a code holds at most about 2950 bytes) [measured]. Both codes should
   hold only a hash of the keys and a one-time room name, 96 characters, the same for every suite. The keys and the sealed secret then go
   through that one-time room.
5. **Trystero 0.27.0 takes our own key** [measured]. A phone that isn't on the list should be connected and ignored, not refused: refusing
   in the handshake made it retry about 20 times a second [measured]. Two rooms at once work [measured].
6. **Keys and the passkey work in Chromium**: the private key can't be exported, it survives a reload, and the passkey's signature is
   checked with no server [measured]. iPhone, Firefox and Brave have to be tried on real phones (steps below).
7. **Something small can go live on main first:** Trystero's own receive limit (`maxReceiveBytes`). Docs say Trystero holds a message of any
   size before the app sees it. In fact it has a limit of 256 MiB and a gate that can refuse a message by size and sender before it arrives
   [source: `action-wire.mjs`]. Refusing future dates (A4) can wait for M3; it costs little either way.
8. **None of the decided points fails.** Two need care: the passkey alone can never be quantum-safe (ES256 only), and Trystero needs a
   P-256 key for the connection even in a later suite.

## 1. What is signed

**Measured** with `sizes.test.ts`, on 10 years of `madeUpGroup`: 1570 records, 10.4 MiB of data, a file of 1.8 MiB. Edits after creation
are a generous guess: each deck changed 5 times a year, each player once, a third of the games' winning moves: 5170 edits in all.

| Way | Signatures | Stored, 64 B | Stored, 3309 B | File, 3309 B |
|---|---|---|---|---|
| per field | 21,590 | +3.7 MiB | +92.7 MiB | +91.3 MiB |
| per edit, every edit kept | 5,170 | +0.9 MiB | +22.2 MiB | +21.9 MiB |
| per edit, only edits that still decide a field | 2,320 | +0.4 MiB | +10.0 MiB | +9.8 MiB |
| per record | 1,570 | +0.3 MiB | +6.7 MiB | +6.6 MiB |
| after a Fresh start (hashes, no signatures) | 0 | +0.1 MiB | +0.1 MiB | |

- **Per field** survives merging, but games have 14 fields, so 14 signatures each. Too large once signatures are 3309 bytes.
- **Per record** doesn't survive merging: two phones' versions merged give a version nobody signed, and a phone may not sign others' edits
  (A2). It would have to keep every signed version whole, with its timeline. Out.
- **Per edit** fits: an edit signs its suite, the group, the record, the signer, the time and the fields it sets. A record passed on by a
  third phone carries its edits with their signatures, so nobody has to be trusted to pass it on. A game's timeline is signed once, in the
  edit that saves the game; long timelines cost one hash, not one signature per entry.
- **Keep every edit** (until a Fresh start) rather than only the winners. Measured cost is small, and the replay needs it: an edit that loses
  today can count tomorrow (a merge, a removed phone, a Fresh start), so dropping losers breaks agreement. It also makes weekly snapshots cheap:
  a snapshot is just the hashes of the edits that counted, about 74 KiB for 10 years [measured: 2320 hashes], so 26 weekly snapshots are about
  2 MiB.
- **A Fresh start drops the old signatures:** the admin signs the hashes of what counts, and from then on those edits need no signature. That
  keeps files small with quantum-safe signatures, and it is how a group moves to a new suite.

**Time** [measured, this computer]: P-256 signing 0.12 ms, verifying 0.08 ms in Chromium 160, all 5170 edits verified in 0.4 s. ML-DSA-65 in
JavaScript (`@noble/post-quantum` 0.8.0, in Node): signing 2.2 ms, verifying 0.47 ms, so 2.4 s for 5170 edits. A slow phone is perhaps 5
times slower [assumed], and only a new phone, or a phone after a Fresh start, checks everything at once. Chrome's CPU slowdown can't measure
this, because WebCrypto runs off the page's thread [source: how Chromium runs WebCrypto; assumed, not checked]. The phone page measures it.

**Recommended:** one signature per edit; every edit kept until the next Fresh start; what counts is replayed (section 2).

## 2. The same result on every phone

### The rule tried (`replay` in `spikes/members/model.ts`)
- An edit **is kept** if the list's kept set has it, or its signer is on the list and it isn't in the list's dropped set. Others are left
  out. A phone with an older list gets them again at the next connect, as lists go first.
- **What counts:** all kept edits of players, decks and the group, sorted by time (then by id), each checked against what came before it:
  - Making a record: only by its maker, so a record's id names its maker. In the app, the id is a hash of the signer and a random number.
  - A player or a deck: by its owner (after merges). Anyone else only if, **at the edit's time**, no listed phone of the owner had been
    added yet. So a guest's decks are everyone's until the guest's phone is added, and nobody else's after.
  - "Delete for good": only the owner. Once a deck is deleted for good, nothing after it counts.
  - Games: only the winning move, its type and the description after saving.
  - The kept set needs no check: the admin vouched for it.
- **The list** carries for each phone its player and when it was added, plus `kept` and `dropped` from the last removal or Fresh start.

### The trial
- `model.test.ts`: 2000 random histories of 80 steps. They include edits, a deck changing owner (4688 times), "delete for good" (1140), guests
  merged (3053), a guest or a second phone being added (9219), removals (2449), Fresh starts from an older snapshot (4736), and a cheating
  phone signing what it shouldn't, 1526 times with an earlier date. Each history is delivered to a new phone in 20 random orders, with
  everything delivered again afterwards, as the next connects do. **Replay: the same result every time** [measured]. The phones of each
  history, once they had met each other, also agreed [measured].
- **Judged on arrival** (the plan as written: checked once with the list and the record as they are then, owner first, then the newest):
  231 of 300 histories ended differently depending on the order [measured]. Two plain counterexamples from `stories.test.ts`:
  - *A guest becomes a member.* Isolde's phone is added at 20; Ben, who hasn't heard, edits her deck at 30. A phone that has the new list
    first refuses Ben's edit and keeps it refused; a phone that got the edit first keeps it as the winner. They never agree.
  - *A merge.* Cleo's phone merges the guest Ben into Ada. Ada's phone had made Ben's record, so once the merge is in, Ada's edit of Ben
    "is the owner's" and beats the merge: a phone that gets Ada's edit again undoes the merge, one that doesn't keeps it.

### The owner gap
| Story | Judged on arrival | Replay |
|---|---|---|
| 1: deck given away by a phone that hadn't heard | differs: Isolde's or Caspian's | Isolde's, everywhere |
| 2: deleted for good by such a phone | not deleted | not deleted |
| 3: answer taken back and given again | the new phone's | the new phone's |
| guest becomes a member, edit by a phone that hadn't heard | differs | Isolde's |
| a stolen phone, removed, then a backdated edit | differs | the thief's edit doesn't count |
| Fresh start undoes an edit by a phone that stays | not possible | undone |

**Closed** for stories 1 to 3, because "uses the app from when" now comes from the list the admin signs, not from what each phone has heard.
**What is left:** a member who is still on the list can sign an edit with an earlier date, for example a deck move just before they gave the
deck away. It is signed, so it is clear who did it, and Fresh start undoes it. Stopping it would need a numbered chain of edits per phone;
not proposed. A phone whose clock is days behind can still edit a deck before its owner was added; that is very rare.

## 3. Trystero 0.27.0

[measured with `trystero.mjs`, three browser contexts, the repo's fake relay, made-up room]
- **Our own identity works:** `identity: { userId, signPubJwk, sign }` with a key that can't be exported. Trystero checks `sign()` once at
  the start, normalises the signature and hands the sender's `userId` to every message (`MessageContext.userId`) [source: `identity.mjs`,
  `types.d.mts`]. Trystero's `userId` is base62 of SHA-256 of `trystero:uid:v1:<x>.<y>`, 22 characters [source: `identity.mjs`]; the list can
  hold it or work it out.
- **Turning away an unlisted phone:**
  - *Refuse:* `sign()` refuses to sign a handshake that names an unlisted `userId`. Xena (removed, but with the old password) never joined,
    but she and the others tried again about 20 times a second: 2333 connections in 60 s on her side, 1171 on Ada's [measured]. Too costly.
  - *Ignore:* connect, check the `userId` against the list, send nothing, and refuse its messages before they arrive (`action.onReceive`
    sees `userId` and `byteLength` first [source: `action-wire.mjs`]). Calm: 2 connections in 60 s [measured]. Recommended.
- **What an unlisted phone with the room's password learns:** the others' IP addresses (in the connection offer), their Trystero user ids
  (public keys), and who is online. No data [measured: Xena received nothing]. Without the password it learns nothing from the relays. So a
  removed phone sees the group only as long as somebody is in the room of the old secret.
- **Two rooms at once** connect fine (the second after about 250 ms with the fake relay) [measured]. Each room is a separate connection
  per phone, and the room key costs 600,000 PBKDF2 rounds at joining [source: `crypto.mjs`].
- **Domain separation:** Trystero's payloads for `sign()` always start with `trystero:` and the transcript is fixed [source:
  `handshake.mjs`]. Our own signed data must start with our own tag, so a signature from one can never be used as the other.
- **A later suite:** Trystero's identity must be P-256 (64-byte signatures) [source: `identity.mjs`]. So each phone needs a P-256 key for the
  connection even when it signs edits with ML-DSA. The list entry should have a field for that key from the start (in suite 1 it is the same
  key).
- `maxReceiveBytes` (default 256 MiB) and `onReceive` exist in 0.27.0 [source: `action-wire.mjs`]. The sentence "Trystero has the whole
  message in memory before the app sees it" in data-and-sync.md is wrong.

## 4. Keys in the browser

[measured with `browser.mjs`, Chromium 160 headless, virtual authenticator]
- An ECDSA and an ECDH P-256 key pair with `extractable: false`, stored in IndexedDB: export refused, signing, sealing and opening work, same
  keys after a reload.
- **Passkey as the admin's signer, no server:** made with ES256, `residentKey: 'required'`, `userVerification: 'required'`;
  `getPublicKey()` gave the 91-byte key. A list was signed by `navigator.credentials.get` with SHA-256 of the list as challenge; every phone
  can check it from the key, the challenge, the origin, the hash of the host name, the flags (user present, verified by the lock) and the
  signature (converted from DER). The list carries 37 + 134 + 71 = 242 bytes for it.
- Chromium 160 also has Ed25519, X25519 and ML-DSA-65 in WebCrypto, not ML-KEM-768 [measured]. Phones don't have to have them.
- Firefox could not be tried: Playwright's Firefox isn't installed here, and the older one doesn't work with this Playwright [measured].
  WebKit doesn't start here [source: CLAUDE.md].

**For Norman to try on phones** with the page in `spikes/members/phone/`. It needs HTTPS, as passkeys do. Build it with
`npx vite build spikes/members/phone --outDir <folder> --base ./` and put the folder on any HTTPS address that isn't `atlas.n62.dev`, for
example a test subdomain. Made-up data only; it sends nothing anywhere.

1. On each of: iPhone Safari (a tab), iPhone with the page added to the home screen, Fairphone (Brave), Jelly Star (Firefox), an Android with
   Chrome, and the Pi's Chromium: open the page, tap **1 Keys**, **2 Speed**, **3 Make passkey**, **4 Sign with passkey**, then **Copy** and
   send the text.
2. Close the browser or app fully, open the page again, tap **1 Keys**: it should say "opened 2 times" and the same date.
3. After the next browser or system update, and after a restart of the phone: tap **1 Keys** again.
4. iPhone, page in a Safari tab, not on the home screen: leave it untouched for 8 days, then tap **1 Keys** (Safari may clear a site's data
   after 7 days without use).
5. Two phones: **5 Show big code** on one, **6 Scan code** on the other, held at a normal distance. Note how long it took. This is the
   largest code the plan has; with conclusion 4 the real codes are much smaller.
6. On the phone with the passkey: note whether "backed up" is true (the passkey is synced to the Apple or Google account).

## 5. QR codes

[measured with `qr.test.ts`, the repo's `qr` 0.7.2, read back with `qr/decode.js` from a slightly blurred picture of 640 pixels]

| Code | Characters | Version (medium) | Read when the code fills 90 / 60 / 40 % |
|---|---|---|---|
| code 1, suite 1, whole keys | 206 | 10 (57 squares) | yes / yes / yes |
| code 2, suite 1, sealed secret | 382 | 15 (77 squares) | yes / yes / yes |
| code 1, hybrid, whole keys | 4386 | doesn't fit at all | |
| code 2, hybrid, sealed secret | 1702 | 34 (153 squares) | yes / yes / no |
| either code, any suite: key hash and one-time room | 96 | 6 (41 squares) | yes / yes / yes |

**Recommended:** both codes hold the suite, a hash of the shower's keys (32 bytes) and a one-time room name (16 bytes). Both phones join the
one-time room, send their whole keys, check them against the hashes they scanned, and the admin's phone sends the list and the sealed
secret there. As text, for the Pi or a video call, it is 96 characters. The codes stay the same size in every suite, and plan rule 4 holds.

## 6. The order of work

### On main first
- **Trystero's receive limit:** `maxReceiveBytes` just above `RECORDS.packed`, and an `onReceive` gate per action by size. One option in
  `connect`, a test, and the correction in data-and-sync.md's "Size limits". Safe: nothing a phone makes comes near it.
- **Refusing dates far in the future (A4)** could go too, but gains little while anyone with the key can do anything anyway. What a phone with
  a wrong clock would suffer: with a limit of one day ahead, edits made on a phone whose clock is more than a day ahead are left out by the
  others (they show the update hint) until real time catches up; its own phone keeps showing them. Phones set their clocks themselves; the Pi
  without its clock battery starts in the past, not the future [assumed]. **Before it goes live, Norman's backup must be checked for edit
  times in the future** (the repair rule in data-and-sync.md once allowed raising times): those records would disappear on updated phones.
  Recommended: leave it for M3, where it is one line of the replay.

### A sharper cut
- **M1 `src/crypto/`**: suites, keys, signing, sealing, hashes, the recovery code. No screens, no data.
- **M2 The replay** (`src/core/`): edits, who may make them, replay to records. Pure functions; the model's tests carried over. The largest
  risk, so early.
- **M3 The list**: format, admin and passkey signature, versions, kept and dropped sets, removal.
- **M4 Storage and Fresh start**: a new database layout (every kept edit per record, and the records worked out from them), the starting
  file, Fresh start, snapshots. The new version never opens the old format (section 7).
- **M5 Connecting**: Trystero identity, ignoring unlisted phones, the new group secret after a removal, the one-time joining room.
- **M6 Screens**: the two scans, phones, admin, "Something's wrong".
- **M7 Moving**: rehearsal on made-up data on real phones, a review by someone who tries to break it, then the group.

### M1: where to start
New folder `src/crypto/`, nothing else changes yet:
- `suite.ts`: `SUITE_1` with its algorithms, `isKnownSuite`, the domain tag `deck-atlas:<purpose>:v1`.
- `bytes.ts`: canonical encoding of what is signed (sorted keys, like `canonical` in `src/core/values.ts`, as UTF-8 bytes), base64url.
- `keys.ts`: `makePhoneKeys()` (ECDSA and ECDH P-256, `extractable: false`), `loadPhoneKeys()` / `savePhoneKeys()` in a small database of
  its own (`deck-atlas-keys`), `phoneId(publicKeys)` (SHA-256 of the raw public keys), `trysteroUserId(jwk)`.
- `sign.ts`: `sign(keys, purpose, data)` and `verify(publicKey, purpose, data, signature)`; the suite and tag go first and are signed;
  high-S signatures are refused (a signature changed by a third phone must not count as another edit); `editId(payload)` = hash of the
  payload, never of the signature.
- `seal.ts`: `seal(publicKey, bytes)` / `open(keys, box)`: a fresh ECDH key, HKDF-SHA-256 with the tag, AES-GCM.
- `recovery.ts`: `newRecoveryCode()` (128 random bits, shown in groups), `sealRecoveryKey(code, key)`, `openRecoveryKey(code, box)`.
- `passkey.ts`: `verifyPasskeySignature(spki, challenge, origin, rpId, assertion)`, the checks the trial page makes.
- **Tests first:** a signature with another purpose, group or suite is refused; an unknown suite is refused; a high-S signature is refused;
  a tampered byte is refused; sealing for one phone can't be opened by another; keys survive closing and opening the database (fake-indexeddb
  keeps `CryptoKey`s only in memory, so the real check is an e2e test in Chromium); a recovery box with a wrong code fails; a passkey
  assertion recorded from the trial is checked; and a test that no file outside `src/crypto/` calls `crypto.subtle`, at first with the
  exceptions `src/sync/group-key.ts` and `src/sync/file.ts`, which go in M5.

### What the starting file must contain (for section 7)
Fresh start signs a set of hashes, so the file only has to give each record in a form that hashes the same on every phone:
- `app`, `format`, `suite`, and no key, no signature, no group id (the app makes the group at Start).
- For each record: its **id, unchanged** (games point at players and decks by id), its kind, and **all its fields in the new format**,
  `edits`, `byOwner`, `since` and `phones` left out. Deleted and merged records stay (`deletedAt`, `goneAt`, `mergedInto`), since games point
  at them.
- **A time per record**, the newest edit time it had, **never later than the day of the move** (the replay orders by time; a later edit
  must be newer, and a future time would be refused).
- The group's name, and the players, so that Norman can pick himself.
- Values exactly as the app would check them (`readStored`), so every phone gets the same bytes and so the same hashes.
At Start, Norman's phone turns each record into one starting edit by "the start", hashes them, and signs the list with that set as `kept`.
Edits in it need no signature, and record ids from before the move don't have to name their maker.

## 7. Holes in sections 2 to 5

| # | Hole | How serious | Fix |
|---|---|---|---|
| H1 | A removed phone's earlier edits (years of games) no longer count, since only listed signers count | high: data loss at the first new phone | a removal is a Fresh start of today's data: the list's `kept` set |
| H2 | Edits judged on arrival: phones disagree for good (section 2) | high | keep every edit, replay with the newest list |
| H3 | Hybrid code 1 doesn't fit a QR code | high for rule 4 | hashes and a one-time room in the codes |
| H4 | Edits the removed phone made but the admin hadn't got (last night's game) are lost at the removal | medium | other phones show them as waiting; the admin can add them to `kept` with a new list |
| H5 | Swapped code 1 when joining by text or video: the admin adds the attacker as Ben | medium (nil side by side) | for text: compare a code of at least 80 bits by voice, or joining by text only for Norman's own devices (the Pi) |
| H6 | Swapped code 2: the new phone joins someone else's "group" | low: it gets nothing of ours | code 2 names the group and the admin; the new phone shows them before it goes on |
| H7 | Two lists with the same version (the admin's phone restored from a backup, two windows, a new admin by recovery code while the old one still signs): phones split for good | medium | lists ranked by (admin term, version, hash); the recovery code raises the term; the admin's app never signs from a restored copy without raising the version |
| H8 | A new phone handed an old list | low | it gets the list from the admin in the joining room, and code 2 names its version and hash |
| H9 | A removed phone rejoins with the same key; its old edits count again | low | always new keys when joining; the admin's app refuses an id it removed |
| H10 | Records made twice under the same id by another member (a "new" game with another result) | medium | a record's id names its maker: a hash of signer and a random number |
| H11 | ECDSA signatures can be changed by a third party without the key (high-S), and differ each time | low | an edit's id is the hash of its payload; high-S refused |
| H12 | The passkey is synced to the admin's Apple or Google account: whoever takes over the account is admin. And ES256 is never quantum-safe | medium | an admin action needs both the passkey and the admin phone's own key; in a later suite that key becomes hybrid |
| H13 | The sealed recovery key travels with every list: anyone with a list can try codes offline | low with 128 random bits | the code is never chosen by a person; nothing shorter |
| H14 | A leaked recovery code can't be taken back: it ranks above the admin | medium | changing it needs the old code; whoever is first wins. Norman decides whether the admin may change it alone |
| H15 | The recovery key must open backups, so each new group secret is sealed for it too: those files can be opened later by a quantum computer (ECDH) | low now | as section 6: sealing is the first thing to go hybrid |
| H16 | An unlisted phone with the old secret learns IPs and who is online, for as long as anyone is in the old room | low | after a removal phones don't stay in the old room; one away gets the new secret from the admin or the Pi, or from a file whose header holds the sealed secrets |
| H17 | Denial of service by many invalid signatures | low | only listed phones get past the connection (ignore + `onReceive`); one invalid signature from a listed phone stops reading from it for that connection. Checking costs 0.08 ms each here |
| H18 | Refusing unlisted phones in the handshake makes them retry about 20 times a second | medium | ignore instead (section 3) |
| H19 | A member still on the list signs with an earlier date | low | signed and visible; Fresh start; not prevented (section 2) |
| H20 | A phone's storage is cleared (Safari after 7 days unused in a tab, "clear data"): its keys are gone and it must scan in again | medium, for comfort | ask for persistent storage; the installed app; scanning in again is cheap |
| H21 | Replaying old lists, edits or files from another group (A9) | none | covered by versions and the group id in every signature |

## 8. Corrections proposed to members-design.md

1. Section 3, signed edit: "an edit whose signer isn't on the list, or who may not make it, is left out" becomes: every signed edit by a
   listed phone is kept; what counts is replayed in time order with the newest list; edits the admin vouched for (`kept`) count without a
   listed signer. A record's id names its maker.
2. Section 3, member list: each phone also has when it was added and a key for the connection (P-256, for Trystero); the list has `kept` and
   `dropped`, and is ranked by (admin term, version, hash).
3. Section 4, removing a phone: it is a Fresh start of today's data (section 5). Edits by the removed phone that come later wait for the admin.
4. Section 4, joining: both codes hold a hash of the keys and a one-time room; the keys and the sealed secret go through that room. Code 2
   names the group and the admin. Joining by text is for the admin's own devices, or with a spoken check.
5. Section 3, admin key: the passkey and the admin phone's own key together.
6. Section 5: snapshots are sets of hashes; a Fresh start drops old signatures; `dropped` lists what was undone.
7. Section 6, rule 4: met by the hash codes; add that Trystero needs a P-256 key in every suite.
8. data-and-sync.md, "Size limits", "Not covered": Trystero has `maxReceiveBytes` and `onReceive`.

## 9. What only Norman can decide

- Keeping every edit until a Fresh start: it is a kind of history (decided against on 2026-12-15 as a feature). It is never shown; it is
  needed for the replay. Fine?
- How often a Fresh start: at every removal (needed), and otherwise yearly or never.
- Whether the admin may change the recovery code alone (H14).
- Joining by text or video call: only for his own devices, or with a spoken check (H5).
- Whether Trystero's receive limit goes to main now.

## 10. Not found out

- Real phones: everything in section 4's list, the time a slow phone needs for 5000 checks, and whether a passkey works in an installed
  iPhone app, Brave and Firefox on Android.
- What iPhone and Android backups do with keys that can't be exported (probably nothing is restored, so the phone scans in again) [assumed].
- Trystero over the real relays: whether ignoring an unlisted phone stays calm there, and how long a second room takes on a phone.
- ML-DSA timings on a phone, and whether WebCrypto on phones offers ML-DSA by the time a second suite comes.
