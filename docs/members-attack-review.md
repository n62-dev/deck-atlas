# Attack review of the members update (layer 2, 2026-12-21)

Done by the coordinator (Opus) itself, on Norman's choice, at commit 668dfd3, after M6a, M6c, M6b and the two fixes (waiting edits, the
removal notice). It read the security core: `crypto/list.ts`, `list-accept.ts`, `list-views.ts`, `passkey.ts`, `joining.ts`, `identity.ts`,
`edit.ts`, `sync/gate.ts`, `limits.ts`, `door.ts`, `db/members-store.ts` (taking edits, pruning), and the reviews of M5, M6a, M6c and the
fixes. It looked for the attacks of docs/members-testing.md section 2. Not read line by line: the screens, the replay rules (covered by
`replay-random.test.ts`, 1500 histories, now with waiting edits) and Trystero's own handshake (covered by M0/M5).

> **Corrected (2026-12-21 evening): this review's result was wrong.** The independent Opus review
> (`deck-atlas-reports/2026-12-21-members/opus-security-review.md`) found three high findings that this one missed or misjudged. F4: a member
> who backdates an edit to before the owner's phone was added can take over that player's decks and name. R3 below misreads the replay: the
> time decides *whether* an edit is allowed, not only who wins. F1: "Add them" put waiting edits into `kept`, past every rule. F2: the
> recovery code can't lower a raised cutoff, so "the recovery code can undo that" was false. Not reading the replay rules was the gap:
> `replay-random.test.ts` checks that phones agree, not that the rules hold against a signer who picks its own times. The fixes are in
> members-design.md section 8 ("The Opus review's fixes").

## What holds

- **Forging a list.** A list is judged by the list the phone already holds, never by itself; both admin signatures are needed (the phone
  key, and a passkey if the held list names one), a higher term needs the held recovery key. Rank only goes up; the group, the lowest suite
  and the cutoff can't go down; a removed device can't come back, and its keys can't be swapped (the id is the hash of the keys).
- **The passkey.** The assertion is checked for type `webauthn.get`, the challenge (the list's hash), origin, rpId hash, user present and user
  verified. Nobody can downgrade by listing no passkey: the held list's passkeys count.
- **Forging or replaying an edit.** The id is the hash of the content; the signature is checked against the signer's keys in the list (listed
  or removed); kept edits are vouched for by their hash in the signed list. Edits of a removed device only wait, count for nothing, and only
  the admin can add them.
- **Joining.** The new device takes only a list whose admin is the device whose code it scanned, that names it, and a gift for that list;
  the 80-bit check code covers both codes, so swapping a code over text is seen when the codes are compared.
- **Strangers and removed devices** are connected and ignored; the door reads only a listed device's `hello` and gives a removed device
  only the signed lists (accepted by Norman, 2026-12-21).
- **The recovery code** is 128 random bits; offline guessing on the sealed box everyone holds is not feasible.

## Findings

### R1 (low): a blocked device is let in again as soon as it reconnects
`Gate.forget` runs when a peer leaves, so a listed device that floods (or sends a forged signature) is blocked only until it reconnects
with a new peer id. A stolen or broken member phone can repeat its minute's budget (600 messages, 64 MiB, 20,000 edits to check) after
every reconnect. This was written as intended in `gate.ts` (a phone with a passing bug gets back in). **Fixed (Norman, 2026-12-21: "Block 10 min per device"):** the block now follows the device's user id for 10 minutes over reconnects (`BLOCK`, design section 9 item 12).
**Proposed fix:** keep the block per user id for 10 minutes across reconnects. Norman decides (it changes how long a buggy phone stays out).

### R2 (info): the passkey's signature counter isn't checked
A cloned security key would go unnoticed. Device passkeys synced by a password manager report 0, so a check would only help security keys.
Leave as is.

### R3 (info): an edit's time is chosen by the device that signs it
A member can date an edit back to win a conflict on what they may edit anyway. Known from M0 (the replay orders by time); the cutoff stops
it after a restore. Nothing new.

### R4 (info): waiting edits held can differ between phones
Each phone deletes what its own replay had counted and superseded, so a phone may hold a waiting edit another deleted, and pass it on again.
Records stay the same everywhere (waiting edits count for nothing); the admin may see a superseded edit in a row and add or drop it.

### R5 (info, for the quantum-safe switch): a joining code may name a lower suite
`joiningRoom` and `checkCode` use the lower suite of the two codes. Today there is one suite. When suite 2 comes, refuse a code below the
group's `lowestSuite` on the admin side, and below the device's own on the new one.

## Result

No hole that lets someone onto the list, change data they may not, or read the group without being listed. One low finding (R1) waits
for Norman; the rest are notes.
