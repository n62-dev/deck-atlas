# Members: fix round 3 (2026-12-21)

From the Opus re-review (`opus-re-review.md`, findings N1 to N11), Norman's decision on N1 ("Refuse, unless chosen"), the CI test races and the round 2 emulator tester's findings
(`members-r2.md`). Branch `fix-r3`, made from `members` at 82d57ed. `docs/members-design.md` is still the design; where this note changes a rule it says so, and the design
doc should be brought up to date after the move.

## What changed, per item

### N1: a recovery from a device that missed a removal no longer puts the removed phone back (Norman: "Refuse, unless chosen")
- `acceptList` (`src/crypto/list-accept.ts`): at a higher term, a list that **lists a phone the held list has in `removed`** is refused, unless it names that phone in the new list field
  `restored: [id]`. The F2 cutoff exemption stays; so does the rest of the higher-term freedom (it may still leave a removed entry out).
- `ListBody.restored?` (`src/crypto/list.ts`): optional, sorted ids, only a recovery sets it, and `nextList` does not carry it to the next version. A list without it is the same
  bytes and hash as before.
- `RemovedPhone.player?`: a removal now also keeps the removed device's player (devices only), so that a recovery can list the device again. A device removed by an older list has no
  player and cannot be brought back from this screen.
- `recoverAdmin(..., drop, bring)` (`src/members-handover.ts`): `bring` is the ids to bring back; nothing is brought back by itself. `removedDevices(db)` lists what the screen offers
  (removed devices known to this device, with a player).
- Recovery screen (`RecoverAdmin.svelte`): after the new code is shown, a choice for each removed device, **off by default**. Tests: `src/db/recovery-restore.test.ts`
  (stale recovery refused, with `restored` taken, `restored` not carried on, `recoverAdmin` with and without `bring`).
- A restored device is listed again with `added` = the time of the recovery, and the new admin's gift (`settleAdmin`) is made for it too. It must still scan in with the admin if
  it lacks the secret.

### N2: forged lists no longer make a phone "out of step"
- `noteRefused` (`src/db/members-sync.ts`) counts a refusal only if the list is validly signed by a former authority of this phone: an admin phone's key (with the passkey, if that
  list had one) from the held list or the chain, or a recovery key from the chain that is not the held list's own. Lists signed with a member's own key never count.
- Never on the device that is the held list's admin (`groupStore` passes the phone's id).
- `members-race.test.ts`: the F6 test now asserts that a member's forged lists never count. New `src/db/refusals.test.ts`: member forgery, admin device, former recovery key.

### N3: "Remove the old device" can only remove the picked player's device
- `add` (`src/members-admin.ts`) refuses remove-ids whose player (after merges) is not the picked one, before anything is added.
- `AddDevice.svelte`: `pick` drops a late `devicesOf` answer for a player that is no longer picked.
- The chip names the player.

### N4: `MAX_AHEAD_CREATE = MAX_AHEAD` (one hour)
- `src/core/replay.ts`. A phone more than an hour ahead of the others creates after it, like edits. One existing test used a clock exactly one hour behind the admin's and was moved to 30 minutes
  (an edit made on a phone one hour or more behind the admin's clock is dated an hour ahead and is left out: known, N10).

### N5: a swapped code can no longer make "Join again" appear before the check code
- `src/sync/joining-room.ts`: a refused (removed) device goes through the same `intro` / `reveal` as every device, with a check code, and the admin sends `refused` after the `reveal`.
  The new device takes `refused` only from the admin it exchanged nonces with.
- `JoinGroup.svelte`: when the codes are compared (text mode, link), the refusal is shown only after "Matches". `AddDevice.svelte`: the admin sees the check code before the "taken off
  the list" card, so both people can compare it.

### N6: crash windows of the per-group keys
- Leave (`leaveOpenGroup`): the keys are forgotten **before** the database is deleted.
- Join (`joinGroup.confirm`): new keys are kept for the group the intro names right before `go`, and forgotten again if the joining fails (not if another window already holds keys there).
- A device with no keys for its group now has its own card (see texts).

### N11: a cancelled second passkey in "Add and remove the old device"
- `add` remembers that the device is in. If the removal fails (a cancelled sheet counts), it throws `REMOVAL_LEFT`; the screen shows the message and the next "Add" only does the removal.
  Test: `members-joining.test.ts`.

### CI test races
- `e2e/helpers.ts`: `savedGamesAfterDone(page, least = 1)` waits (`expect.poll`) for the saved games; used after "Done" in `other-games`, `turn-order-balance`, `two-headed-giant` and `end-game`.
- `e2e/group-page.spec.ts`: waits for the heading "Add a device" and no longer for the "Your code" field (WebKit shows the QR screen first).

### Round 2 emulator tester
- r2-3: the recovery code screen says "It needs your passkey." only when the list has a passkey; Hand over names the security keys and the device's own passkey only where there is one.
- r2-4: `.adm-row` (Devices, Hand over, Fresh start lists) is 56 px high with 4 px padding, so a 48 px button no longer touches the dividers.
- r2-7: the label "Who are you in the file?" is now "Who you are in the file". The admin's "Waiting for the new device's person to confirm…" says after 60 s that the new device may have stopped.
- r2-1 (warning only): the Fresh start screen counts the devices on the list that would have no player in the chosen snapshot.

## Every new or changed screen text

New or changed (in the order of the screens):
- Add a device, player chips: `Remove <name>’s old device` (was `Remove the old device`); with two or more devices: `Remove <name>’s <label>` (was `Remove <label>`, or `Remove a device`
  without a label, now `Remove <name>’s device`).
- Add a device, after 60 s of waiting: `The new device may have stopped. Go back and start again.` (under `Waiting for the new device’s person to confirm…`, which is unchanged).
- Add a device, when the add went through and the removal did not (shown as the red line under the form): `The new device is in the group, but the old one is still on the list. Tap Add again to remove it.`
- Add a device, a removed device with a check code: the admin now sees the check code first (`CheckCode` as for any device), then `This device was taken off the list. It has to join again with new keys.` (unchanged text).
- Join a group, a refused device: the check code comes first when it is compared; then `The admin removed this device.` (unchanged).
- Recovery (take over), after the new code: `Removed devices stay removed. Bring back one only if it was taken off by mistake.`, then for each removed device its name with two chips `Stay removed` (default) and `Bring back`.
- Group page card for a device with no keys for the group: title `This device lost its keys`, text `The group’s data is hidden. Nothing was deleted. Join again with new keys.` (the card for a removed device is unchanged).
- Recovery code (admin panel): `A new code takes the old one’s place, and the old one stops working.` plus ` It needs your passkey.` only if the group has a passkey.
- Hand over, confirmation: `<name> becomes the admin and you a member.` plus ` The security keys go on with them; this device’s own passkey does not.` (both kinds), ` The security keys go on with them.` (security keys only), ` This device’s own passkey does not go on with them.` (device passkey only), nothing more (no passkey).
- Fresh start, under the preview, only when a snapshot leaves devices without a player: `<n device(s)> on the list has/have no player in that snapshot. It would / They would have to be added again.`
- Start from a file, second step, label: `Who you are in the file` (was `Who are you in the file?`).

## Open for Norman
- N1: the "Bring back" list shows only devices whose removal recorded their player (removals made from now on). A device removed with the older format cannot be brought back from the screen. After
  a bring-back the device lists as a member again with the date of the recovery; it only has the group secret if it scans in with the admin (the new admin's gift is made for it).
- N2: I read "a recovery key that appears in this phone's own chain or held list" as "a recovery key that is not the one the held list has now" (the held list's own current recovery key
  never counts, so a stale recovery that other phones refuse for N1 does not make them "out of step"). Say if the held list's own keys should count too.
- N5: a removed device now gets a check code like every device, so on the admin's screen "taken off the list" shows after "Matches" in text mode.
- N11: the chosen text asks to "Tap Add again"; the removal runs again with the same passkey ask.
- r2-7: 60 seconds is a guess; the admin's wait has no other end (the new device closing the app is not told to the admin; the Back button leaves).

## Left for after the move (not done here)
- N7 (edits stored up to 7 days ahead), N8 (guests are everyone's until a friend has scanned in: scan everyone in before anyone edits), N9 (QR screenshot scanned in the app: say it on the scan
  screen), N10 (clocks: phones on automatic time, a Pi clock), N12 (`sign()` stores before the dry replay).
- r2-1, the rest: a Fresh start from a snapshot older than a member still leaves that member's device without a player. This round only warns; the fix is to keep the players of listed devices
  in a Fresh start (design decision for `kept`).
- r2-2 (phone check of the file chooser), r2-5 and r2-6 (old members-10 and -11: display-size reload, result boxes staying on the group page).
- The design doc (`members-design.md`) still has to take in `restored`, `RemovedPhone.player`, the one-hour create limit and the refusal counting.
