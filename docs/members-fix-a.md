# Fix A: the Opus review's F1, F3, F4, F10, F15, F17

Branch `fix-a` (from de461fa). For the coordinator who merges; `members-design.md` is not edited here.

## What changed

- **F1, waiting edits dropped.** `editCheckOf` (`crypto/list-views.ts`) lists only the listed phones as signers: what a removed phone signs is not believed, not stored, not passed on. `prune` (`db/members-store.ts`) deletes every non-kept edit of an unlisted signer; the `superseded`/`newlyRemoved` logic and the extra replay in `takeList` are gone. Removed: `readWaiting`/`WaitingEdits` (`db/admin-panel.ts`), `adminSettleEdits` (`members-admin.ts`), `settleWaiting` (`members-panel.ts`), `AdminWaiting.svelte`, the panel row and view, the two waiting test files, the e2e waiting test, the random test's waiting branch, `PhoneStore.waiting()`. `removed` entries keep their keys (line identity for the door, never listed again). **`dropped` stays:** Fresh start from a snapshot uses it (and `members-handover.ts` copies it), so list.ts/replay's `dropped` is untouched.
- **F4, records lock when a device is added.** `core/replay.ts`: `mayChange(owner, signer)` = owner, or the owner has no phone on the newest list; the edit's time no longer matters. A non-kept edit dated before its own signer's `added` does not count. New `winnersOfPlayer(result, player)` (replay.ts) and `keptForNewDevice(db, player, now)` (`db/fresh-start.ts`): the winners of the player's records (their player record, merged guests, their decks), only for a player's first device, never for a server. `members-admin.ts` add flow passes them to `addPhone(list, phone, keep)` (new optional third argument in `crypto/list.ts`), so they go into `kept` in the same list that adds the device. `db/test-phones.ts addDevice` does the same. Moving a deck and making one for a player (replay.ts, old line 124) use the same time-free rule. Starting-file edits are kept, so move day is covered (test in `db/records-lock.test.ts`). `replay-random.test.ts` (also with RUNS=1000) still agrees across phones.
- **F3.** `timeFor` (`db/edit.ts`) uses only the record's counted edits (a replay) and is never earlier than the phone's own `added` (a phone whose clock is behind the admin's would otherwise sign its first edits "before it was added"). `sign()` checks the edit counted (`Taken.counted`); if not it deletes it again and throws (`NotOwner` for a create that was stored, else "The change was left out. Is this phone's clock right?", also when nothing was stored, e.g. before a restore's cutoff). `takeEditsChecked` refuses to store non-kept edits more than 7 days ahead (`MAX_STORED_AHEAD`).
- **F15.** `MAX_AHEAD` is 1 hour for edits of existing records, `MAX_AHEAD_CREATE` 24 hours for making a record. An edit beyond the limit is still "not yet counted" and counts once time catches up (unchanged behaviour); stored up to 7 days ahead, refused beyond.
- **F10.** `takeEditsChecked`: if nothing in a batch is new, no write, no replay (`counted` is then empty); `onChanged` fires only for fresh edits. "Count already-held edits against `Rates.edits`" already held: `gate.charge` counts every edit in a message, new or not (test added in `members-room.test.ts`).
- **F17.** New `isForgedList` (`db/members-store.ts`): well formed, same group, ranks above the stored list, signature not as the stored list asks (admin, or recovery key for a higher term). `GroupStore.forgedList` and the `lists` handler in `sync/members-connection.ts` block the sender when `takeList` refused a list and this is true. A stale, foreign or malformed list does not block.

## Touched files outside my findings (keep small when merging)

- `crypto/list-accept.ts`: `signedByAdmin` and `signedByRecovery` are now `export`ed (needed by `isForgedList`), and one comment about waiting edits was reworded. No logic changed. Worker B edits this file: expect a trivial conflict at most.
- `crypto/list.ts`: `addPhone` third parameter `keep`; the `RemovedPhone` comment.

## Design-doc lines that must change (`docs/members-design.md`)

- Section 1 "Admin powers"/"Fresh start" and section 3 "Member list": `dropped` stays (Fresh start from a snapshot); remove "waiting" from the signed-list text; "Kept or not" bullet: the third kind (waits) is gone, a removed phone's edits are not stored.
- Section 3 "What counts": the "A player or a deck: by its owner... at the edit's time, no listed phone of the owner had been added" bullet becomes: anyone else only if the owner has no phone on the newest list, else only if the edit is in `kept`; adding a player's first device puts the winners of their records into `kept`. Add: a non-kept edit dated before its signer's `added` does not count. The "more than a day ahead" bullet: an hour, a day for making a record.
- Section 3 "Admin key": drop "dropping waiting edits" from the list of admin actions.
- Section 2 "What it can't stop": "A phone with a wrong clock can edit a deck from before its owner was added" is no longer true.
- Section 4 (waiting edits paragraph, "Waiting edits, built (2026-12-21)"), the Fresh-start-and-waiting bullet (line ~181), section 8 M6b ("waiting edits with Drop them"), section 9 item 10 "Waiting edits": mark as dropped by F1. `docs/members-m6b-admin.md` mentions the same.
- Section 9 / A4 table row: "left out (more than a day ahead)" becomes an hour.

## Open points

- Edits by the admin or others about a guest made after the guest's first device is added, but not yet seen by the admin when it added the device (offline phone), are lost (not in `kept`). This is the cost of the rule Norman chose; the admin re-enters by hand.
- A second device for the same player keeps nothing more (the records are locked already).
- `e2e/admin.spec.ts` `backToGroupPage` had a race (clicked Back once too far when the page took a moment to render); fixed with a short wait. It showed up after my change made the test faster; the baseline passed by luck.
- F17 blocks only after a full parse and hash of the list (up to 16 MiB), once; not after three refused lists as the review suggested.
