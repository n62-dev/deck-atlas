# Round 2, work package B (steps 1 to 4): the door on the Pi and admin only, commit-then-reveal check code, names after "Matches"

Branch `r2-b` (from f3b9ae0). For the coordinator. Step 5 (the new device's glue and screen, F9 as a link, the remaining e2e) waits for WP-A to merge into `members`.

## What changed

- **Step 1, the door.** `keepsDoor(list, ownId)` in `db/members-doors.ts`: the list's admin phone, or a listed phone of kind `server`. `doorIsOpen` = `keepsDoor` and the old time rule (still listed, someone unseen, under 30 days). The record is still kept on every phone. `awayDevices` uses only the time rule (`inTime`, private), so the admin panel's "Away since" does not depend on who holds the door. `sync/door.ts`: comment only. `members-link.ts` unchanged (it calls `doorIsOpen`).
- **Step 2, `crypto/joining.ts`.** `newJoinNonce()` (32 random bytes, base64url), `commitTo(suite, nonce)` (`hashData(suite, 'joining-commit', nonce)`, first 32 bytes, base64url), `readNonce`/`readCommit` (exactly 43 base64url characters that decode to 32 bytes, else null), `checkCode(a, b, { admin, device })` = `hashData('check', { codes, admin, device })`, the old two-argument form is gone. `suiteOfPair` is now exported as `pairSuite`.
- **Step 3, `sync/joining-room.ts`.** New device: `hello{keys, commit, text}`; on a valid `intro{keys, nonce, text}` it sends `reveal{nonce}` and resolves `check` and `compare` (own `byText` or the admin's `text`); a valid `names` from that sender resolves `intro`. Admin: on `hello` (commit required, `text` optional) sends `intro{keys, nonce, text}` or `refused{keys}`; on `reveal` checks `commitTo(nonce)` against the commit (wrong or malformed: the sender is blocked, `stopped` resolves, no candidate); otherwise the candidate resolves with `check` and `compare`. `AdminSide.introduce()` sends `names{group, groupName, adminName}` once; the admin takes `go` only after `names`, the new device takes `welcome` and `go` only after `names`. **When nothing is to be compared (both scanned) the admin side sends the names by itself** as soon as the candidate is known (in `joinAsAdmin`, not in `addDevice` as the plan said; lower down is safer and the raw tests need no extra call). A refused device still gets a candidate at once (check `''`, compare false) and `refused`; no nonce is exchanged for it. `JoinOptions` has `byText?` and `nonce?` (a test can fix the nonce). The new device's commitment is made before the room is joined: a peer that is in the room already is announced at once, and an `await` between joining and registering `onPeerJoin` lost the hello.
- **Step 4, screens.** `members-admin.ts` `startAdminJoining` passes `introduce` through (the `candidate` carries `check` and `compare`). `members-join.ts` `startJoining` exposes `check: Promise<string>` and `compare: Promise<boolean>`. `AddDevice.svelte`: `CheckCode` shows when `byText || compare`, until "Matches" (which calls `adding.matched()`, i.e. `introduce`); a removed device shows its alert first; the stopped text is shorter. `CheckCode.svelte` shows "Waiting for the other device…" until the code is known (buttons only then).
- **Tests.** `db/members-doors.test.ts`, `members-door.test.ts` (Cleo is the Pi; `aWorld(listed, servers)` in `members-test-world.ts` can make Cleo, Dan or Xena servers), `crypto/joining.test.ts`, `members-joining.test.ts` (reveal that does not match, names withheld in text mode, `go` before names ignored, hello without commit, a device ignoring an intro without nonce, the man in the middle).
- **Docs.** `members-design.md`: section 1 door bullet, section 4 joining (side by side and by text), section 9 item 8 (a pointer line). `members-phone-checks.md` check 9: the admin or the Pi must be online.

## Touched outside the plan (kept minimal, for the rebase onto WP-A)

- `members-app.ts`: `Joining.check` is now `Promise<string>`, new `Joining.compare`; `joinGroup(own, adminText, viaText = false)`; `Adding` gets `check`, `compare` (promises), `matched()`; `addDevice(..., viaText = false)`; `checkOf` removed (unused); `checkCode` import dropped. This is step 5's signature work, done now because the build needs it.
- `JoinGroup.svelte`: `connect` passes `viaText`; new `check`/`compare` state; the `CheckCode` branch is `joining && (byText || compare) && !matched && !refused` (the refused screen must win: the refusal now comes before any check code); `start()` resets them. The refused-screen text and buttons are untouched (WP-A's).
- e2e: `e2e/phones.ts` `joinGroup` waits for the check code (regex) before reading it; `admin.spec.ts` removed-device test no longer presses "Matches" (the refusal comes first), the members-6/7 test waits for the code before "Does not match"; `join-screens.spec.ts` "check codes that differ" now runs over the fake relay (the code needs both devices in the room) and the new device is told "The admin stopped." instead of pressing "Does not match" itself.

## Screen texts

- Check code screen (both devices, whenever either side got the other's code as text; unchanged except the first state): heading "Check code"; until the code is known: "Waiting for the other device…"; then "Read it out to the other side", the code, "Do this over a video call. Go on only if both codes are the same. Anyone who swapped a code on the way shows a different one.", buttons "Matches" and "Does not match".
- Admin, new device stopped (also after a reveal that does not match its commitment): "**The new device stopped.** Nothing was added and nothing was shared." (before: "... Its check code differs. ...").
- New device, after "Matches" until the admin's: "Waiting for the admin’s device…" (existing text).

## Open points

- The check code appears only after both devices are in the room; the Pi joins by text, so Norman sees "Waiting for the other device…" until both codes are pasted. Rehearse it.
- A refused device is told before any comparison (F18, accepted): a man in the middle learns only that these keys were removed.
- MITM test: the man in the middle runs one room with each side; each pair agrees, the two codes differ because the codes (key hashes, rooms) differ; it also reuses one nonce on both of its sides. It cannot show "unless M guessed nonceN" directly (that needs a collision); the commit-then-reveal order is covered by the bad-reveal and `go`-before-names tests.
- Until step 5: a link (`#pair=`) still counts as scanned on the new device (`connect(linked, false)`); step 5 passes `true`.
- e2e flake: `admin.spec.ts` "a removed device that left the group is refused..." timed out once (30 s waiting for the check code) in a run of eight specs under load, and passed alone three times and in the final four-spec run. Not reproduced; watch it.

## Results

`npm test` 127 files, 1302 tests passed; `npm run check` and `npm run build` exit 0; Playwright (mobile-chromium) members, admin, join-screens, scan-in: 21 passed; also run once: admin-passkeys, connection-log, games, passkey, wifi (all passed).
