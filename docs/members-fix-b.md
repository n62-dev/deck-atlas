# Members: review fixes, worker B (F2, F5, F6, F7, F11, F13, F14)

Branch `fix-b`. For the coordinator; `members-design.md` is not edited here.

## What changed

- **F2, recovery ranks above everything.** `acceptList` (`crypto/list-accept.ts`): a list at a higher term skips the cutoff and `removed` checks (group and `lowestSuite` still hold). A list whose cutoff is more than `MAX_AHEAD` ahead of this phone's clock is held back (null now, taken when it comes again; `takeList`/`firstList` pass `now + MAX_AHEAD`). `freshStart` (`db/fresh-start.ts`): the restore cutoff is `min(clock, newest held edit + 1)`, never the bare clock. `recoverAdmin` also brings a cutoff that is ahead of its clock back to the clock. Not done: "refuse a restore when the clock is more than a day ahead of every edit": the cap above makes a wrong clock harmless, so the refusal would only add a failure case.
- **F5, one admin change at a time.** New `db/admin-lock.ts`: `underAdminLock` (`navigator.locks` named `deck-atlas-admin-<group>`, a queue of our own where there are none, i.e. tests) and `takeFrom` (throws "The list changed. Try again." if the stored list is no longer the one the action started from). Used by every list change in `members-admin.ts` (remove, passkeys, settle edits, fresh start, add device) and `members-handover.ts` (hand over, recover, change code). `recoverAdmin` builds `removed` from the chain plus the current list and drops those phones from `phones`. The recovery screen warns when the device has not met the group since its newest list (`heard` on the list row, set when a list from another phone is taken or a listed phone is online).
- **F6, away devices.** Texts on the code and handover screens; a device that holds a list naming it but refused three lists that rank above its own (`refused` on the list row, `outOfStep`) shows the removed-device card without Leave and offers "Join again with new keys" (`RemovedDevice.svelte`, `Group.svelte`; `Group.outOfStep`).
- **F7.** Recovery screen: each security key listed by name with Keep / Drop (default Keep); `recoverAdmin(..., drop)`.
- **F11.** Secrets rows carry `madeAt` (set by the admin when it makes one). `settleAdmin` on the admin device: if a device was removed after the newest secret was made (`removed.at > madeAt`), it makes the next secret (`makeNextSecret`, exported from `members-admin.ts`) and `nearby.svelte.ts` moves the connection to it. `adminRemove` itself stays list then secret, under the lock.
- **F13.** `provePossession` (`list-accept.ts`): a new passkey answers the new list's challenge, checked like any passkey assertion, before it is listed. `adminSetPasskeys(..., prove)` and `startGroup({ prove })`; the app passes `proofOf` (`members-passkeys.ts`), which asks the key by its credential id. In `startGroup` the proof comes before anything is stored.
- **F14.** `takeGift` (`members-link.ts`): a gift from the current list's admin replaces a stored secret of the same number if the stored one's gift is not from that admin (`replaceSecret`); the link then rejoins the room if the secret in use changed.
- `Attempt` / `NotSaved`: "The list changed. Try again." for that failure.

## Design-doc lines that must change (`members-design.md`)

- Section 1 "Optional passkey": "the recovery code undoes that with a Fresh start" stays true now; add that the recovery code can also drop security keys.
- Section 3 "Member list / Ranking": "A higher term is exempt from the cutoff and `removed` checks; a cutoff more than a day ahead of the phone's clock is held back."
- Section 3 "Recovery code": the code can drop the listed security keys; the recovery list's `removed` is the chain's plus the current list's.
- Section 4: every admin list change runs under `navigator.locks` and from the list it started from; a removal whose secret was never made is repaired by the admin device at start; a new passkey must sign before it is listed; a gift of the current admin replaces a same-numbered secret.
- Section 5: Fresh start's restore cutoff is the newest held edit + 1, never later than the clock.

## Open points

- F6 has no offline fix. "Out of step" is three refusals of a list that ranks higher; Norman may want another number.
- The recovery warning reads "not met the group since its newest list": a device that took a list from the admin and was never online with anyone else since is warned only until the first list or listed phone arrives. After a list the device made itself (a recovery) `heard` is gone, which is right.
- F14 compares by the stored gift's signer; two secrets of one number both from the current admin keep the first.
- e2e: `passkey.spec.ts` "cancelled passkey" test said "Couldn't save"; since members-5 a cancelled sheet is no failure, so the spec now expects no message (it was already failing before this work). `admin.spec.ts` `backToGroupPage` waits for the group page after each Back (it raced under load).

## Screen texts added (for Norman's review)

- Recovery code page (admin panel, `AdminCode`): "Devices that are away keep accepting the old code until they meet the group."
- Hand over page (`AdminHandover`): "Devices that are away keep accepting the old admin until they meet the group."
- Admin recovery (`RecoverAdmin`), first step, red box: "This device hasn’t met the group since its newest list. Open the app with the others nearby first, or this may undo what they did since."
- Admin recovery, second step, only when security keys are listed: "Security keys stay on the list. Drop a lost one." then one row per key: its name, chips "Keep" / "Drop".
- Out of step (`RemovedDevice` card with `outOfStep`): heading "This device is out of step"; text "It keeps refusing the group’s newest lists. Join again with new keys, or ask <admin name or 'the admin'>."; the existing buttons "Join again with new keys" (and, when this phone is in other groups, the existing line about leaving them first). No Leave button there.
- Failure line: "The list changed. Try again." (in place of "Couldn’t save. Try again." when the list changed under an admin action).
- Passkey that does not answer (error text, shown as "Couldn’t save. Try again." by the screen): "The passkey <name> did not answer. Try again."
