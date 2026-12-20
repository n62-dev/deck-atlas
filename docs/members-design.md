# Members instead of a shared key

The plan for the security update, decided with Norman on 2026-12-20. Built on the branch `members`; `main` stays live until it is done.
**Status:** nothing is built. "To find out" marks what nobody has checked yet; don't build on it before it is answered here.

**In short:** today whoever knows the group key is in the group, for good, and may claim to be anyone. From this version on, each phone has
a secret of its own that never leaves it, the admin signs the list of phones that belong to the group, and every edit is signed by the phone
that made it. A key that gets out is then not enough to get in.

## 1. Decided

- **A key pair per phone**, not one key per group. A person may have several phones.
- **One admin** (Norman: two would be too much for game data). What a second one would have given, a way out when the admin's phone is
  gone, comes from the **recovery code** instead.
- **Joining takes two scans**, one in each direction. Nothing on either screen is of use to anyone else.
- **Ready for other cryptography:** a later change to a quantum-safe method must not need another redesign (section 6).
- **Still settled:** no server that holds or passes on group data, the Pi is a member and no relay, one database per group, sharing by
  Wi-Fi and by file. Simple where it costs no safety.
- **Changed by this:** "Admin rights" under "Not doing" in PLAN.md, "whoever has the group key is trusted" in data-and-sync.md, and the
  backlog's "A new group key", which this replaces.

## 2. What it has to stop

| # | Attack | Today | Afterwards |
|---|---|---|---|
| A1 | The group key gets out (photo of the QR code, messenger, chat) | full member for good, unseen | there is no such key; a group secret alone gets nobody in |
| A2 | An edit that claims to be the owner's (`byOwner`) | believed | who signed it decides, not what it says |
| A3 | A forged change of owner (`since`) or "delete for good" (`goneAt`) | wins over everything | only with the owner's signature |
| A4 | An edit dated far in the future | wins for good | refused |
| A5 | A phone is lost or stolen | nothing can be done | the admin removes it |
| A6 | Someone leaves, or turns against the group | nothing can be done | removed; their later edits don't count |
| A7 | Bad data is already on every phone | stays | Fresh start from a snapshot (section 5) |
| A8 | A forged "the group has moved" notice | - | only the admin's signature counts |
| A9 | An old signed edit, list or file is sent again, or one from another group | - | no effect: signatures name the group, lists only go up |

**What it can't stop:** a member keeps what they have already seen. A removed phone can sign edits with an earlier date; Fresh start cuts
these off. Whoever has full control over a phone's storage may copy its key, and whoever can run code in the app can use it. **Code served by
atlas.n62.dev is above all of this:** the GitHub account, the domain and the npm packages have to be protected separately.

## 3. The parts

**Phone key.** Made on the phone, `extractable: false`, kept in IndexedDB. One pair for signing, one for receiving sealed secrets. Suite 1:
ECDSA and ECDH on P-256, since Ed25519 needs Chrome 137 and the app supports Chrome 111 and Safari 16.4. Trystero 0.27.0 takes an identity of
our own (`UserIdentity` with `sign`), so the same key can prove who is on the line.

**Member list.** Signed by the admin as a whole, with a version that only goes up. For each phone: its id (a hash of its public keys), the
public keys, the player it belongs to, a name for the phone, when it was added. Also the admin's and the recovery key. A phone takes a list only if its
signature is right and its version is higher. **Only who is on the list counts; there is no list of bad keys.** It takes over from a player's
`phones`: who uses the app is then read from the list.

**Group id.** Random at the start and kept for the life of the group. No longer worked out from a key, so the database keeps its name when
secrets change.

**Group secret.** 256 random bits, encrypts files and messages and gives the room's name and password. Numbered. Never shown. The admin's phone
makes a new one whenever a phone is removed and seals it for each remaining phone. Old ones are kept on the phones, to open old files.

**Signed edit.** A phone signs: the suite, the group id, the record's id, the fields and values, the time. Who the owner is follows from the list
and the record; `byOwner` goes. An edit whose signer isn't on the list, or who may not make it, is left out like an unreadable record, and
never passed on. All phones must come to the same result whatever arrives first.

**Admin key.** A passkey, so each admin action asks for the phone's lock. Used for: adding a phone, removing one, Fresh start, handing the role on.
Everyday use never asks.

**Recovery code.** 128 random bits or more, shown once at the start, kept offline by the admin. It opens a sealed recovery key that travels with
the list. It opens backups and makes a new admin, and ranks above the admin key. It is the one secret that can still get out, so the app never asks
for it in everyday use.

## 4. Flows

**Joining, side by side**
1. The new phone makes its keys and shows them as a QR code, all of it public.
2. The admin's phone scans it, the admin picks the player and confirms with the phone's lock. The list gets a new version.
3. The admin's phone shows a QR code with the group id, the admin's public key and the group secret **sealed for this one phone**.
4. The new phone scans it, opens it, meets the others and gets the data. Everyone sees "Ben's phone was added".

Both codes also work as text, for the Pi, which has no camera, and for a video call. What has to be right there is the person, since nothing in the codes is secret.

**A second phone, or a new one.** The same two scans. If the old phone is gone, the admin removes it in the same step. The data comes back
from any member; what was only on the old phone (preferences, a running game) doesn't.

**Removing a phone.** A new list without it, and a new group secret sealed for the others. A phone that is away gets both when it next meets a
member. To find out: how it meets them once the room has changed, and for how long the others look into the old one.

**"Something's wrong".** One button in Settings, three answers: a phone is lost, someone leaves, the data looks wrong. Each leads to the flow
above or to Fresh start, and tells anyone but the admin whom to ask.

## 5. Snapshots and Fresh start

- Each phone keeps a snapshot of the group every week, for some months, by itself. To find out: the space this takes on an iPhone.
- **Fresh start:** the admin picks today's data or a snapshot, sees what would change, removes phones if need be and signs the whole as the new
  starting point. From then on an edit counts only if it is in it, or is signed after it by a phone on the list.
- Edits that a remaining phone made and hadn't shared yet must survive. What was signed by a removed phone and isn't in the starting point is lost.
- The same step starts the group in this version (section 7) and can later move it to another suite: old signatures then no longer matter.

## 6. Ready for quantum-safe cryptography

Where a quantum computer would matter: **not** in the encryption of files and messages (AES-GCM; NIST sees no need to replace even 128 bits,
and the new secrets have 256). It would in **sealing** (ECDH: recorded today, opened later) and in **signatures** (ECDSA: only once
such a computer exists, and only for new forgeries). So sealing would change first.

Rules, from the first line of code:
1. Everything signed or sealed starts with its **suite** number, and the signature covers it. Unknown suite: refused, "update the app".
2. The list names the **lowest suite** the group accepts. Only the admin raises it and it never goes down, so nobody can talk a phone back into an old one.
3. All cryptography is in one folder, `src/crypto/`. Nothing outside it names an algorithm or calls `crypto.subtle`.
4. **No fixed sizes.** An ML-DSA-65 signature has 3309 bytes instead of 64, an ML-KEM-768 key 1184 instead of 65. Phones are named by a hash of their
   keys, never by the keys. QR codes, size limits and the number of signatures per record are checked against these sizes now.
5. A phone can have **keys of two suites** at once, so phones can change over one by one.
6. The next suite is meant to be a hybrid: both methods have to be broken. Nothing made by ourselves, only standard methods.
7. A test brings a made-up suite 2 along and moves a group to it.

## 7. Moving the group

Decided with Norman on 2026-12-20: as simple as possible, **no code in the app that only serves the move**.

- **A script turns the old backup file into a starting file** (`tools/move-to-members/`). It reads the old file with the old key, checks
  every record as the app does (`readStored`), drops what the new version no longer has (`byOwner`, `phones`, `own`) and writes a plain
  starting file in the new format. Norman runs it on his laptop and types the old key himself; no agent sees the key or the group's data.
  The script is tested on made-up data only.
- **The app starts a group from that file with the same function as Fresh start** (section 5), which it needs anyway. So the new version never
  reads the old format and has no old key in it.
- **A phone that hasn't moved:** the new version leaves its old database alone and only says "Your group has moved. Scan in with Norman."
  Until then it shows no data. The old databases are deleted in a later version.

**The day,** the afternoon of a game night (all phones and the Pi already have everything through the Pi):
1. A file from the old app on Norman's phone; the script makes the starting file from it.
2. Push the new version.
3. Norman: "Start a group" from the file, so he is the admin with all the data. Then the Pi scans in through the SSH tunnel, as text.
4. At the table everyone scans in. Who isn't there scans in the next time they meet Norman; nothing has to be moved for them.

**If it goes wrong:** undo the push; the old version is back within minutes, with the old data untouched, and the night goes on with it.
Before the day, the whole move is rehearsed on made-up data on real phones.

## 8. Steps

Each with its attacks from section 2 written as failing tests first.

- [ ] **M0. Find out** (no app code): the questions in section 9, with trials. Then this plan is corrected and discussed with Norman.
- [ ] **M1. `src/crypto/`:** suites, keys, signing, sealing, the recovery code. No screens.
- [ ] **M2. The member list:** its format, checks and versions (A8, A9).
- [ ] **M3. Signed edits:** storing, merging, passing on (A2, A3, A4, A6). The largest part.
- [ ] **M4. Connecting:** only listed phones get data; the group secret and its change (A1, A5).
- [ ] **M5. Screens:** the two scans, the list of phones, admin, "Something's wrong".
- [ ] **M6. Snapshots and Fresh start** (A7).
- [ ] **M7. Moving:** the script (section 7, can start before M1 with the reading half), a review by someone who tries to break it, a rehearsal, then the group.

## 9. To find out in M0

1. **What is signed:** a field, an edit of several fields, or a record? It has to fit merging field by field, records passed on by others, and games with long
   timelines. Size and time for 10 years of games, on a slow phone, with suite 1 and with ML-DSA sizes.
2. **The same result on every phone** when edits, a list and a Fresh start arrive in any order. How an edit by someone who was allowed at the time is judged
   later (a guest who becomes a member, a deck that changes owner, a removed phone). Does the gap in [owner-gap.md](owner-gap.md) close?
3. **Trystero 0.27.0:** our own identity in practice; what a phone that isn't on the list learns before it is turned away (IP addresses); two rooms at once.
4. **Keys in the browser:** keys that can't be exported in IndexedDB, in all supported browsers and after an update; the passkey as signer without a
   server, in an installed iPhone app, in Brave and Firefox on Android.
5. **QR codes:** the size of both codes with suite 1 and with a hybrid, and whether the scanner still reads them.
6. **Order:** is there a smaller first version that can go live on its own, such as refusing dates in the future (A4)?
