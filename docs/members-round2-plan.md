# Members round 2: keys per phone and group, the door on the Pi and admin only, joining hardening

Plan by an Opus planning agent (2026-12-21 evening), saved by the coordinator. It is based on `members` at de461fa and starts once round 1
(workers A and B) has merged into `members`. Sonnet workers re-read any file round 1 touched before they edit it: `members-admin.ts`,
`members-handover.ts`, `members-passkeys.ts`, `db/edit.ts`, `members-store.ts`, the panel. Norman's answers to section 5 are written below it.

## 0. Facts checked first

- **No migration is needed.** `main` has no `src/crypto/keys.ts`, so no live phone has `deck-atlas-keys`; `members` has never been deployed.
  Only test origins (the emulator, the trial page) hold old keys. Old test groups there become "no keys": leave them or clear the site data.
- **A new device shows its code before it knows the group.** `JoinGroup.svelte` calls `newCode()` on mount; the code already holds the hash
  of its keys (`crypto/joining.ts` `newPairCode`); the group id first arrives in `intro` (`sync/joining-room.ts`). So a device joining from
  "+" makes **new keys in memory for each joining**, stored for the group only after the welcome is opened.
- **"+ Join a group" can no longer catch up a device that is already listed** (today it works because the phone uses the same keys
  everywhere). Catching up needs an entry point from that group's page (D1).
- **Places that use the one phone key today:** `db/database.ts` (`ownPhone`, `db`, `Database.phone`, `thisPhone`, `getOwn`); `db/groups.ts`
  (`readGroups` and `removeEmpty` build `new Database(name, open.phone)`, wrong once keys are per group); `db/start-group.ts`,
  `db/edit.ts:38,82`, `db/admin-panel.ts:25`, `db/people.ts:36`; `members-app.ts` (start, `newCode`, `joinGroup`, `addDevice`,
  `renewKeys`, files); `members-panel.ts`, `members-passkeys.ts`, `nearby.svelte.ts`; `db/own-phone.ts` (`loadOwnPhone`, `renewOwnPhone`)
  and `db/test-phones.ts`. Passkeys are not tied to the phone id.
- **Trystero:** the identity is set per room (`room.mjs`, `resolveUserIdentity`). A page with a group's room open while it joins another
  group uses two identities at once. Untested; see section 4.

## 1. Data formats that change

| What | Now | After |
|---|---|---|
| Key database | `deck-atlas-keys` v1, store `keys`, key = suite | v2: `onupgradeneeded` deletes and re-creates store `keys`; key = `[group, suite]` (group first, so one group's keys are one key range) |
| Phone id, Trystero user id | one per phone | one per (phone, group), from that group's keys (`phoneId`, `trysteroUserId` unchanged) |
| Joining room | hello{keys} → intro{keys, group, groupName, adminName} → go{rank} → welcome | hello{keys, commit, text} → intro{keys, nonce, text} → reveal{nonce} → names{group, groupName, adminName} → go{rank} → welcome. `refused{keys}`, `stopped{}`, `welcome` unchanged |
| Check code | `hashData('check', together(a, b))` | `hashData('check', { codes: together(a, b), admin: nonceA, device: nonceN })`, 80 bits as now |

Unchanged: lists, edits, files, the group database, gifts.

## 2. Work packages

Two packages in separate worktrees. **Merge order: WP-A first.** WP-B does steps 1–4 alongside WP-A, then rebases onto `members` after
WP-A has merged and only then does step 5 (the new device's glue and screen, the e2e tests). This keeps the shared files (`members-app.ts`,
`JoinGroup.svelte`, `e2e/admin.spec.ts`) in strict order.

### WP-A: keys per (phone, group), with F12

**Owns:** `src/crypto/keys.ts` (+ test); `src/db/own-phone.ts`, `database.ts`, `groups.ts` (+ test), `start-group.ts` (+ test),
`members-database.ts` (only `groupOfDatabase`), `edit.ts`, `admin-panel.ts`, `people.ts`, `test-phones.ts`; `src/members-app.ts`,
`members-panel.ts`, `members-passkeys.ts`, `nearby.svelte.ts`; `src/features/settings/JoinGroup.svelte`, `RemovedDevice.svelte`,
`Group.svelte`, `Settings.svelte`; `e2e/admin.spec.ts` (only the test "refused … new keys") and `e2e/several-groups.spec.ts`;
`docs/members-design.md` section 1 bullet 1, section 3 "Phone key", section 9 items 9 and 12.

**Tests first:**
1. `crypto/keys.test.ts`: keys saved for groups G and H load separately; `addGroupKeys` twice for the same group at the same time (F12):
   exactly one returns true, and loading returns the winner's keys; `deleteGroupKeys(G)` removes every suite of G and nothing of H; loading a
   group with no keys returns `undefined` and makes nothing; opening a v1 database leaves an empty v2 store.
2. `db/groups.test.ts`: `listGroups` names "you" in each group with that group's own phone (two groups, two keys); `leaveOpenGroup` deletes
   the group's keys.
3. A new `src/members-app-keys.test.ts` (helpers injected if needed): a join with new keys stores them under the welcome's group, only after
   the list is taken; a phone joining a second group gets a different phone id and Trystero user id in each; "+ Join" whose `names` name a
   group already on this phone stops before go; "Scan in" from G's page whose admin names group H stops (G's keys must never join H).

**Steps:**
1. **`keys.ts`:** `loadGroupKeys(group, suite)`, `addGroupKeys(group, keys): Promise<boolean>` (`store.add`; `ConstraintError` → false),
   `deleteGroupKeys(group)`. Drop `savePhoneKeys`, `loadPhoneKeys`; fix `suite.test.ts`, `keys.test.ts`.
2. **`own-phone.ts`:** `newPhone()` (new keys in memory, suite 1); `loadGroupPhone(group): Promise<Phone | null>` (never makes keys, so
   F12's race is gone); `keepGroupPhone(group, phone): Promise<boolean>`; `forgetGroupPhone(group)`. Remove `loadOwnPhone`, `renewOwnPhone`.
3. **`database.ts`:** `Database.phone: Promise<Phone | null>`, default `loadGroupPhone(groupOfDatabase(name))` (null for `NO_GROUP`); drop
   the global `ownPhone`; `db = new Database(openGroup())`; `thisPhone()` returns `Phone | null`; `getOwn` gives `me: null` without keys (the
   page then shows `RemovedDevice` with Leave; can't happen in production). Fix the null case in `edit.ts` (throw `NotOwner`), `people.ts`,
   `admin-panel.ts`.
4. **`groups.ts`:** `readGroups` and `removeEmpty` use `new Database(name)`; `leaveOpenGroup` calls `forgetGroupPhone` after
   `open.delete()` (a crash in between orphans keys, harmless).
5. **Starting a group:** `startGroup` takes `group` as an option; `members-app.startNewGroup` makes it. Order: `newPhone()` →
   `startGroup({ group, phone })` → `keepGroupPhone` → `chooseGroup`. A crash leaves at worst a database with no list, which `removeEmpty`
   deletes.
6. **Codes:** `newAdminCode()` uses the open group's phone. `newJoinCode(group?: string)`: with a group ("Scan in with the admin") that
   group's stored phone, without one `newPhone()`. `Code` gets `phone` and `group: string | null`. `joinGroup` passes `own.phone` to
   `startJoining` and exposes `problem: Promise<'already-here' | 'other-group' | null>` from the intro (fresh mode and a database with a list
   for `intro.group` exists → `already-here`; group mode and `intro.group !== own.group` → `other-group`); on a problem the screen calls
   `stop()`. `confirm`, in fresh mode, after `done`: `keepGroupPhone(joined.group, own.phone)`; false → the join fails.
7. **Panel, passkeys, nearby:** use `await openPhone()` (throws when the open group has no keys) instead of `ownPhone`.
8. **Screens:** `JoinGroup.svelte` gets `group?: string` and one line each for `already-here` ("<name> is already on this device. Open it
   there.") and `other-group`. On the refused screen (group mode only), "Join again with new keys" = Leave (`leaveOpenGroup`, same
   running-game guard as Group's Leave) then `startAnew({ page: 'join' })`. **The "others > 0" restriction goes**, here and in
   `RemovedDevice.svelte`, whose "Join again" does the same, with the confirm line "This device leaves the group and gets new keys. Then scan
   in with the admin." `renewKeys` is removed. `Group.svelte`: a quiet button "Scan in with the admin" opens Settings page `'scan-in'` =
   `<JoinGroup group={open group id}/>` (D1).
9. **e2e:** rewrite the refused test in `admin.spec.ts` (Tobin removed; with only Wren left the door closes at once, so he isn't told; he taps
   "Scan in with the admin", is refused, taps "Join again with new keys", lands on the join page, is added back with new keys).
   `several-groups.spec.ts`: join a second group by the two codes while the first is open (two identities in one page).

**Done when:** `npm test`, `npm run check`, `npm run build` and the Chromium e2e pass; no `loadOwnPhone`, `renewOwnPhone` or `ownPhone`
left (grep); one phone in two groups shows a different id in each.

### WP-B: the door on the Pi and admin only, joining hardening (F8, F18, F9)

**Owns:** `src/crypto/joining.ts` (+ test); `src/sync/joining-room.ts`; `src/members-join.ts`, `src/members-admin.ts` (only
`startAdminJoining`); `src/db/members-doors.ts` (+ test), `src/sync/door.ts` (comment only); `src/members-door.test.ts`,
`src/members-joining.test.ts`, `src/members-test-world.ts` (a server phone); `src/features/settings/AddDevice.svelte`, `CheckCode.svelte`.
Step 5 only, after rebasing onto WP-A: `members-app.ts` (`joinGroup`, `addDevice`), `JoinGroup.svelte`, `e2e/phones.ts`,
`scan-in.spec.ts`, `join-screens.spec.ts`, the members-6/7 test in `admin.spec.ts`. Docs: `docs/members-design.md` section 1 (the door
bullet), section 4 (joining), section 9 item 8; `docs/members-phone-checks.md` line 29 (the door now needs the admin or the Pi online).

**Tests first:**
1. `members-doors.test.ts`: `doorIsOpen` is never true for a member device; true for the admin and a `server` (same 30-day and all-seen rules).
2. `members-door.test.ts`: "the admin and the server hold one, Ben doesn't"; the away device gets the gift from the admin's or the Pi's door
   with Ben online and the admin offline; the removed device learns its removal from the Pi's door; other stories stay, Xena as `server`.
3. `crypto/joining.test.ts`: the check code changes when either nonce changes; `readNonce`/`readCommit` refuse anything but 32 bytes of
   base64url; `commitTo` is bound to its suite and tag.
4. `members-joining.test.ts`: a `reveal` that doesn't match the commit gives no candidate and blocks the sender; the admin's
   `candidate.check` equals the new device's `check`; in text mode `names` isn't sent before `introduce()` (intro carries only keys, nonce,
   text); a device sends exactly hello{commit, keys, text}, reveal{nonce}, go{rank}; `go` before `names` is ignored; **MITM story** (fake
   world): M scanned both codes, runs one room with each side, replays the nonces it can; both sides finish their checks and the two codes
   differ unless M guessed `nonceN`; the `text` flag in hello makes the admin side report `compare: true`.

**Steps:**
1. **`members-doors.ts`:** `keepsDoor(list, ownId)` = `ownId === list.admin.phone || entry.kind === 'server'`, used in `doorIsOpen`. The
   record is still kept on every phone (cheap), so `awayDevices` works after a handover. `members-link.ts` unchanged. Reverses M6c's "every
   device"; 30-day and all-seen closing stay. F16 shrinks: a removed device sees only the Pi's IP (Norman's home) and the admin's.
2. **`joining.ts`:** `newJoinNonce()` (32 random bytes), `commitTo(suite, nonce)` (`hashData('joining-commit', nonce)`), `readNonce`,
   `readCommit`, `checkCode(a, b, { admin, device })`. Remove the old two-argument `checkCode`.
3. **`joining-room.ts`:** `NAMES` gets `reveal` (1 KiB) and `names` (16 KiB); `JoinOptions` gets `byText?: boolean`. **New device:**
   hello{keys, commit, text}; on a valid intro{keys, nonce, text} set `who`, send reveal{nonce}, resolve `check` and `compare` (own `byText`
   or `intro.text`); a valid `names` resolves `intro` (type and promise name stay). **Admin:** on hello check keys, user id, commit (`text`
   optional); send intro{keys, nonce, text} or `refused`; on reveal, if `commitTo(nonce)` differs, block the user id and resolve `stopped`,
   else resolve the candidate {…, check, compare}. `AdminSide.introduce()` sends `names` once; `go` is taken only after `names`.
4. **`members-admin.ts`, `members-join.ts`:** `startAdminJoining` passes `introduce` and `compare` through; `startJoining` exposes
   `check: Promise<string>`, `compare: Promise<boolean>`. `AddDevice.svelte`: shows `CheckCode` once known when `byText || compare`; "Matches"
   calls `matched()`, which sends `names`; with nothing to compare, `addDevice` calls `introduce()` as soon as the candidate arrives; "The new
   device stopped." without "Its check code differs" (a bad reveal ends there too). `CheckCode.svelte` shows "Waiting for the other device…"
   until the code is known.
5. **After rebasing onto WP-A:** `members-app.joinGroup(own, text, viaText)` and `addDevice(own, text, viaText, …)` return `check`,
   `compare` and (admin) `matched()`. `JoinGroup.svelte`: **F9** `connect(linked, true)`, so a `#pair=` link counts as text and the admin's
   screen shows the check code too; show `CheckCode` when `compare`; after "Matches" wait for the names, then "Join X". e2e: the `joinGroup`
   helper waits for the check code (`toHaveText(/^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/, { timeout: 30_000 })`), admin presses "Matches" first;
   `scan-in.spec` link test: both sides show the same code, both press "Matches", then "Join Friday table"; the plain two-scan test stays
   without a check code; update the mismatch tests in `join-screens.spec` and `admin.spec` (members-6/7) for the timing.

**F18:** `names` go only after the admin's "Matches" when either side came by text. `refused` still goes before the comparison; it tells a
MITM only that these keys were removed. Accepted; say so in section 4 of the design.

**Done when:** all checks green (e2e in Chromium); the MITM test passes; only the admin's and the server's devices join the old room;
`tests/folders.test.ts` unchanged and green.

## 3. Order and timing

21 Dec evening, round 1 merges → WP-A and WP-B steps 1–4 in parallel → merge WP-A → WP-B rebases and does step 5 → merge WP-B → a full
run, with CI's WebKit tests on the 22 Dec push. Then phone checks A–D and the rehearsal on this build.

## 4. Risks for 23 December

1. **Time.** Round 2 has to be green before the 22 Dec phone checks and rehearsal, so they test what goes live (D3).
2. **Check code timing.** It now appears only once both devices are in the room. The Pi joins by text: Norman sees "Waiting…" until both
   codes are pasted. Rehearse it.
3. **Camera-app scans.** A QR scanned with the phone's own camera opens a link, which now counts as text (F9): both screens show a check code
   to compare. Tell everyone to use the app's "Scan the admin's code". Not harmful, only slower.
4. **Leave on the night.** Leave then scan in again comes back as a second device entry (the keys go with the group). Tell people not to
   Leave (D2).
5. **Two identities in one page:** only when a phone joins a second group while another is open; nobody does that on the 23rd. WP-A's e2e
   covers it.
6. **The door:** a removed device is told only by the admin's phone or the Pi (always on). A removal on the night is unlikely.
7. **Test devices:** the key database v2 drops old keys on test origins; leave or clear rehearsal groups there. The live origin has nothing.

## 5. Decisions for Norman

- **D1.** Catching up needs a button on the group page: "+ Join a group" always makes new keys, so a listed device that was away (past the
  door) scans in from its group's page. *Recommended:* a quiet "Scan in with the admin" on the group page, below Share; a refused device
  there gets "Join again with new keys".
- **D2.** Leave, then join again, leaves the old entry listed as a second device of that player until the admin removes it. *Recommended:*
  accept for now; later "Add a device" could offer "Remove the old device" in the same step.
- **D3.** A cut-off: if round 2 is not green by the evening of 22 Dec, move with round 1 only; keys per group follow later with a small
  migration (the phone's one key becomes its one group's key). Round 1 holds the high findings. *Recommended:* this cut-off rather than
  moving the date.

### Norman's answers (2026-12-21 evening)

- **D1:** yes, a quiet "Scan in with the admin" on the group page.
- **D2: build the remove-old step now.** When the admin adds a device for a player who already has one, "Add a device" offers "Remove the
  old device" in the same step (it then runs the normal removal: Fresh start of today without it, new secret). A small **WP-C**, after WP-B's
  step 5 has merged (it touches `AddDevice.svelte` and the add flow in `members-admin.ts`); tests first, e2e: Leave, scan in again, remove the
  old entry in the same step, one device left.
- **D3: no cut-off.** Round 2 gets finished; the hard limit is 23 Dec noon.
- **F9:** yes, a link shows the check code on both sides.
