# M6b, part B: the admin's screens (notes)

Built on the branch `m6b-admin` (from `members`) by a Sonnet worker, 2026-12-21. Part A (joining, the group page, the removed device's screen, deleting a deck) was built at the
same time on another branch; the coordinator merges both and `docs/members-design.md`. Everything here is for Norman to review on the phone: the recovery and handover screens
had no mockup and are plain, built from `docs/ui-kit.md`.

## What was built

- **Starting a group** (`StartGroup.svelte`, `RecoveryCode.svelte`, `members.css`): the kit's look with a bar of steps; "Set up a passkey on this device" (main), "Use security keys
  instead" (quiet), "Start without a passkey" (a small grey link, the skip flow and its wording are unchanged). Security keys: one or two, each named by the admin (24
  characters at most, a name only once, trimmed and without regard to case; "A key with this name is already listed." and Add stays off); with no key Start stays off; with one key a
  line says a lost key leaves only the recovery code. No device passkey is listed then. The recovery code is shown once and has to be **pasted or typed back whole** before Continue
  works (spaces, dashes and capitals don't count), as `members-design.md` section 3 says; it replaces the M6a tick "I wrote it down".
- **The credential id of a passkey is in the signed list** (`AdminPasskey.id`, base64url, optional, so an older list has the same bytes and hash). `askPasskey` takes all the ids
  of the list, so any listed passkey answers; `passkeyFor` (now in `src/members-passkeys.ts`) reads them from the list and no longer from `localStorage`. A list made in M6a with a
  device passkey has no id: such a group can't sign any more (no real group is on this branch).
- **Removed devices are named in the signed list** (coordinator's request): `removed` is now `{ id, name, at }[]` in ascending order of `id` (`RemovedPhone`; name = the list entry's `name` when
  removed, plain text up to 40 characters; `at` = the admin's clock). `readList` is strict about it (shape, bounds, order, no duplicates), `removePhones` fills it in, `acceptList` still needs
  every removed id to stay, the waiting-edits cards say "from <name>". Part A's "Removed" fold can list `list.removed` names and dates. `members-design.md` section 3 should say it.
- **The admin panel** (`AdminPanel.svelte` and `Admin*.svelte`, one "Admin" button in `Group.svelte`'s "You are" row (so that the page still fits at 360 x 640), page `admin` in `Settings.svelte`): add a device (the existing `AddDevice`, opened
  inside the panel), Devices, waiting edits (a row only while some exist), Passkeys, Deleted games, Fresh start, Hand over, Recovery code. Each opens in place; Back and Android's back close
  it first. What was done shows once in a box on the panel until it is left. A red line "Admin actions: no passkey" with a blue "Add a passkey" shows when the list has none.
  - **Devices:** every device; the label only for a player with two or more devices (and always for a server, which says "Server"); "Away since <date>" from `awayDevices` only for a
    device still away after the door closed; Remove asks first (the kit's question) and is `adminRemove` (a Fresh start of today's data, a new secret). The admin's own device has no Remove.
  - **Passkeys:** each by name with Remove (asks for a listed passkey, also for the last one); adding the first needs only the phone's signature; "Add a passkey on this device" shows only
    when no device passkey is listed; "Add a security key" asks for a name; two are the most. Switching kinds is adding the other kind, then removing the first. Signing always uses the
    passkeys of the list the phone holds (`list-accept.ts`).
  - **Waiting edits:** one card per removed device: "Add them" (into `kept`) and "Drop them" (a question first; into `dropped`); both are list changes with the passkey. After Drop only the one-time box.
  - **Fresh start:** from today's data or a weekly snapshot; counts (games, decks, players taken back) with a fold of names, then red "Fresh start" signed with the passkey. No new group secret
    (only a removal makes one, section 4; the mockup's line "Everyone gets a new group secret" was left out).
  - **Games rights:** `db/game-admin.ts` (bin, restore, delete for good; the last also sets `deletedAt`, as for decks), `edit.ts` lets only the admin's device set `deletedAt` and `goneAt` on a
    game (the replay already did). Screens: a trash icon "Delete game" at the end of the top bar of a game's page in Chronicle (an icon, so that the page's height is unchanged), on the admin's device only; "Deleted games" in the panel with Restore and "Delete for good" (a question, no typed name).
  - **Hand over** (`members-handover.ts`): another device (not a server) becomes the admin, signed with the phone and a passkey. `kept` is today's winners, so the old admin's records stay. The
    **security keys go on** with the new admin (their ids are in the list; tested in the browser with the virtual authenticator: the key moves to the new admin's device and signs there), the
    **device's own passkey does not** (it lives with the old device), so a new admin may meet the red line. The new admin's device then **settles in** (`settleAdmin`, run in `nearby.svelte.ts`
    when the list changes): it makes the gift of the newest secret again (a gift the old admin signed is refused by a phone that holds the new list) and **writes the group record again**.
  - **Recovery code** (`RecoverAdmin.svelte`): on a member's device the same row says "Admin recovery". The whole code is pasted, a new code is shown and pasted back, then the device signs a list at a
    higher term with the recovery key and is the admin (same passkey rule as the handover). The lost device is removed afterwards in Devices. The admin can also replace the code
    (Recovery code in the panel: new code, pasted back, then signed with the passkey; the gift is made again so that the new code opens backups). A code is always shown before anything is signed with it.

## Choices made as Norman would (check these)

1. The recovery code is pasted back at the start, after the group is made (M6a's order), not before the passkey step as the mockup has it.
2. A member's way to the recovery screen is the button "Admin recovery" at the end of the "You are" row on the group page (the one change there, labelled "Admin" for the admin).
3. Handover and recovery keep security keys and drop the device passkey (see above); the key's name limit is 24 (the mockup said 20).
4. The recovery code is not asked for a Fresh start: that is the admin's passkey. It is pasted whole where it is the secret that decides: recovery, and the two places a new code is shown.
5. "Delete game" has no typed name (only decks do, section 1).
6. New kinds in `docs/ui-kit.md`: the card with rows, the red line, the steps bar and the recovery code block.

## Open questions for Norman

- **Waiting edits can't arrive yet** (done after this, 2026-12-21: see members-design.md section 9, item 10; the text below is how it was found). The panel, "Add them" and "Drop them" are built and tested with edits put into the database by hand. But what a removed device made and the admin
  didn't have never reaches the admin: `checkEdit` refuses an edit of a device that is no longer on the list (the list keeps only its id, not its keys, so the signature can't be checked), and
  every new list's `prune` deletes the edits of removed devices that aren't kept (section 5 says so; also, one "Drop them" or "Add them" list then deletes the other devices' waiting edits).
  To make the row real, the list or the removal has to keep the removed device's public keys and the store has to hold such edits aside, without passing them on. That changes M4 and M5
  (section 5's "is lost"); it was not done here.
- **At the merge:** part A's `AddDevice` has a `kind` prop. The panel's "Add a device" row should open `<AddDevice kind="device">` and a new "Add a server" row `<AddDevice kind="server">` (two small views in `AdminPanel.svelte`; part A's temporary rows under its "Admin" head in `Group.svelte` can go). Not done here because that prop is not on this branch.
- Should "Add a server" (joining by text with a required label) be in the panel? `AddDevice` adds only devices; a server's kind and label are shown but nothing adds one yet.
- The label of a player's second device: the mockup has the admin type labels for both devices when a second one is added. `AddDevice` (part A) doesn't ask; the panel shows labels that are in the list.

## Leftovers

- No QR codes (part A), no "Add a server", no screen to rename a device's label, no several-groups e2e test.
- e2e: `e2e/admin.spec.ts` (panel, devices, Fresh start, handover and recovery, games rights, waiting edits), `e2e/admin-passkeys.spec.ts` (add and remove by name, a new admin asks by the id),
  and security keys at the start in `e2e/passkey.spec.ts`. `e2e/phones.ts` `startGroup` types the recovery code back. Conflicts to expect with part A: `Group.svelte` (one prop `onAdmin`, one row),
  `Settings.svelte` (page `admin`), `phones.ts`, `members.spec.ts`, `passkey.spec.ts`.
- Unit tests: `src/members-admin-panel.test.ts`, `src/members-handover.test.ts`, `src/db/game-admin.test.ts`, and additions to `crypto/list.test.ts`, `db/start-group.test.ts`.
