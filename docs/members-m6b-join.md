# M6b part A: joining, the group page, the removed device

Built in the worktree `deck-atlas-m6b-join` (branch `m6b-join`, from `members`). Part B (the admin panel, `StartGroup`) is built beside it; this file is what part A did and decided. Where the mockup and `members-design.md` differ, the design doc won.

## What was built

- **Two scans.** `Pairing.svelte` is one side of them: this device's code as a QR (`QrCode.svelte`, `qr-code.ts`), a dashed box (`ScanPlaceholder.svelte`) that turns into the camera to scan the other's (on the admin's device the camera is open at once and the dashed box says "Scan the device first" where its own code will be; `Scanner.svelte` and `read-code.ts`, the old scanner from `2480aa9^` with the decoder `qr/decode.js` loaded on use), and "Join by text". A phone without a camera, and a server, go straight to text. Both scans can happen in either order: each screen shows its own code the whole time until the other side has answered. Side by side no check code is shown; by text the check code follows (`CheckCode.svelte`, Matches / Does not match). `JoinGroup.svelte` and `AddDevice.svelte` are built from these.
- **`#pair=` links** (`pair-link.ts`): read once at the start, taken out of the address, and the app opens joining with that code as the admin's. On an iPhone's browser (not the home-screen app) it says "Add the app to the Home Screen first, and scan from there." and joins nothing.
- **Adding a device / a server** (`AddDevice.svelte`, a page of its own): the admin picks the player by chips or "+ New player" (the new device types nothing). The list's `name` is now the player's name (the "device `name`" question of section 9, item 6: yes, it stays, and holds the player's name); `label` is asked only where the player ends up with two or more devices, for both (`members-admin.ts` `Pick.relabel` changes the earlier device's label in the same signed list). A server: "Add a server", text only with the check code, label required, no player. "Add with the lock" when the list has a passkey.
- **Group page** (`Group.svelte`, `People.svelte`, `db/people.ts`): the box for "Tobin was added" (from the list: `nearby.added`, kept until Settings is left; the new device shows "<name> was added" once, from `next-start.ts` `joined`), who is the admin, people by name once each with online / not online and the tags admin / you, a server as a green dot, the "Removed" fold. The "You are" row is gone (the "you" tag replaces it; Settings' first page still says it).
- **Removed device** (`RemovedDevice.svelte`, `NoGroup.svelte`): its group page shows only that, with "Join again with new keys" (kit question, then new phone keys, `own-phone.ts` `renewOwnPhone`, then joining) and "Leave the group". Atlas, Battlefield and Chronicle show a card "This device was removed" in place of the data. Nothing is deleted by itself.
- **Deleting for good** asks for the deck's name typed 1:1 (`DeletedDeckActions` with `ConfirmDialog`). The admin's device may also do it for a deck whose owner has no device (`core/permission.ts` `mayDeleteForGood`; the replay already counted it).
- **`AddGroup`**: the "Join a group" item has a scan icon. `ShareFile` and "Your group has moved" were already on the kit; only text and the removed card changed.
- **e2e**: `scan-in.spec.ts` (two scans with a made-up camera showing the other phone's QR, a link, an iPhone's browser), `join-screens.spec.ts` (second device with labels, a server, differing check codes), `several-groups.spec.ts` (back), `deleted-decks`/`confirm` adapted. `e2e/phones.ts` `joinGroup` and `expectMe` follow the new screens.

## Choices

- Group page length: with the people on it the page no longer fits at 360 x 640 (and scrolls inside itself above 640); `group-page.spec.ts` and `scroll-leftovers.spec.ts` now say that (it keeps its top and ends above the way back).
- The admin's rows "Add a device" and "Add a server" sit under an "Admin" head on the group page for now; part B replaces them with its one "Admin" row (the admin panel's "Add a device" / "Add a server" rows open `AddDevice` with `kind`).
- Removing and re-adding keys: "Join again" replaces the phone's keys, which are the phone's for every group on it. A phone in two groups loses its place in the other one (it has to scan in again). The question says so.

## Open questions for Norman

1. **Removed devices have no name or date in the list**, only ids (`removed`). The "Removed" fold can therefore only say "N devices were removed", not "Fenn, removed Sun 13 Dec" as the mockup shows, and the admin panel's waiting-edits rows will have the same problem. Should the signed list carry `{ id, name, at }` for removed devices? It is a format change in `crypto/list.ts` (and a test), small, but it is in the signed body.
2. **Join again with new keys on a phone in several groups** (above): accept, or offer it only on a phone with one group?
3. The mockup shows the scan screens in a fixed order (the new device shows, the admin scans; then back). Built as one screen per side that shows its code and scans, in either order. OK?

## Leftovers

- No e2e for the removed device's screen: removing a device from the screen is part B's admin panel. Test it there (admin removes, the removed phone shows the card and "Join again with new keys").
- No e2e for denied camera permission (the text message is in `Scanner.svelte`).
- `nearby.added` is also set by the admin's own add and when a phone that was away catches up several additions at once (one box per device).
