# Phone checks for the members update (layer 4, Norman)

Only what the emulators can't do (docs/members-testing.md section 4). On a build of the `members` branch served to the phones (the coordinator
sets it up when you're ready; never the live app, never the real group). Made-up names only. Answer each number with OK or what you saw.

**Before:** fp6 and iPhone: open the served address, add it to the home screen, and open it from there (on the iPhone the home-screen app has
storage of its own).

## A. Starting and joining
1. **fp6:** Settings › Group › "+ Group" › Start a new group. Name "Test Table", your name "Wren". "Set up a passkey on this device": your phone's
   lock comes up; the recovery code shows; paste it back whole. You see the group page with you as admin (shield icon in the top bar).
2. **iPhone:** "+ Group" › Join a group: a code and a camera. **fp6:** shield › Add a device › player "Tobin". Each phone scans the other's code
   (either order). Both show the same check code; confirm on the fp6. The iPhone shows the group, "You are Tobin".
3. Both: the group page names Wren and Tobin once each; the online dot shows for the other one.
4. **iPhone:** open a `#pair=` link (fp6: share its code as a link, send it by message, open it on the iPhone from the home-screen app).
   It joins the same way (then remove it again in 7 if it made a second device).

## B. Admin signing with YubiKeys
5. **fp6:** start a second test group with "Use security keys instead": add YubiKey A (NFC, past KeePassDX: "save another way") and
   YubiKey B, named "YubiKey A" / "YubiKey B". Then the admin panel lists both by name.
6. **fp6:** add a device to that group: it asks for a key; YubiKey A works; do it again with YubiKey B. Try a name twice: "A key with this
   name is already listed."

## C. Removing and coming back
7. **fp6:** shield › the iPhone's device › Remove. The fp6 makes a new secret. **iPhone** (online): shows "Wren removed this device",
   data hidden, "Join again with new keys" and "Leave the group". The fp6's admin panel, Devices, has it in the "Removed" fold with the date.
8. **iPhone:** Join again with new keys; scan in with the fp6 as in 2. Same data as the fp6.
9. **Away device:** with a third device (the Jelly Star, or the iPhone in airplane mode) on the list, remove another one while it is
   offline; bring it back online within a day: it moves to the new secret by itself (the door) and gets the data. Nothing is shown. Only the admin's device
   and the Pi hold the door now: one of them has to be online (a member's device doesn't help).

9a. **iPhone (a second device for Tobin):** join again as Tobin and tick "Remove Tobin's old device" before scanning. The admin key is
    asked twice (add, then remove). Afterwards Tobin is listed once, the old device under "Removed" (admin panel, Devices).
9b. **Camera app scan:** scan a join QR code with the phone's own camera app (not inside Deck Atlas). The link opens the app and
    shows the check code; it matches the other screen.

## D. The Pi
10. **Pi (over the SSH tunnel):** fp6 shield › Add a server, label "Pi". Join by text; compare the check code on both screens. The group
    page shows the Pi as a green dot, not a person. While the fp6 still waits for the Pi's text, the Pi shows "Waiting for the other
    device…" and does not hang after the fp6 has answered.

## E. The rehearsal
11. The whole move on made-up data: the moving script on a made-up old group, the starting file, Start on the fp6, both phones scan in,
    a game on the table, a sync, a file saved and opened on the other phone.
12. **fp6, "Start from a file" after the camera was allowed:** the Android file chooser still offers Files/Downloads and the starting
    file can be picked (the emulator showed no Files entry, finding r2-2).

## Findings (2026-12-21)
- **A2, first run (build 3f688c5):** the iPhone tapped "Join Test Table", the fp6 added it as Tobin, but the iPhone never got the group:
  its button stayed grey, and the fp6 listed a device that is "not online". A second try stuck as well. Causes: the admin's device left the
  room right after the send, cutting off a welcome still on its way (the admin's screen closing after Add did the same); nothing ended the
  wait on the new device; and its keys, kept before `go`, blocked every later join of that group. Fixed in 48afc8b and 40d06c7. The admin
  stays until the new device has left (at most 20 s). The new device gives up after 3 min, and Cancel ends the wait at once; either way the
  keys are forgotten. Leftover keys without a list are replaced. Joining steps are written to the connection log, which the "Join a group"
  page can now send. Retest A2 from a clean iPhone app; remove the dead Tobin device on the fp6 (it is the device removed in 7).
- **A2 retest (b55869f on the iPhone, fp6 still on the old build):** joined, "You are Tobin", online dots; "Remove Tobin's old device"
  removed the dead device (admin key asked twice: as built, two signed lists; one prompt is for after the move, Norman). The welcome got
  through with the old admin build by luck (bug hunt H7); the protocol version comes before the move (Norman: "Protocol version now").
- **Join screens:** the admin's QR code showed before the device was scanned (confusing). Now steps (2d773ea): admin camera + dashed box
  "Scan the device first" where its code appears; new device: its code + a dashed box "Scan the admin’s code" that opens the camera.
- **A4 (join by text, two phones):** pasting the admin's link before the admin had the device's code left the iPhone on "Waiting for
  the other device…" with no way back (H3, being fixed: Cancel, a time limit, "the admin’s device"). Then, codes typed by hand both
  ways: the phones never met (no hello in either log). Each phone went hidden while the other was typed on (screen lock); relays drop then,
  and Trystero re-announces only once a minute after its warm-up. Fixes: screen kept on during joining; the joining room is entered again
  when the app comes back to the front. Phone-to-phone text joining is a side road (no easy text path to the iPhone: copy via the camera
  app's link, or PairDrop's message); text mode is tested in D10 with the Pi.
- **Bug hunt (Opus, read only, `deck-atlas-reports/2026-12-21-members/bug-hunt-report.md`):** H1 a short drop made the admin leave right
  after Add; H2 a welcome that fails leaves a dead listed device and blocks every later Add; H3–H5, H8 joining annoyances. Fixing H1–H5,
  H8 now; H6, H9–H11 after the move.

## Findings (2026-12-21, evening)
- **A3 ok.** B5 and B6 ok with the YubiKeys. A phone passkey does not work on the fp6 (/e/OS, degoogled): fine, keys only (Norman).
- **Scan joins ok** on a8331cf (18:27) and 32cb705 (18:57, 19:00): the admin stays until the device has left; both phones online at once.
- **C7** (remove), **C9a** (remove the old device in the same Add), adding a device that is in already (it stops with "already on this device":
  18:21 by scan, 19:10 by code) and leaving the group: ok (Norman).
- **Code mode** is not really tested yet (the 19:10 iPhone was in the group already): D10 with the Pi.
- **Join screens:** three steps on each phone with Step labels, "+" by People; the new device's expired and other-version screens fixed (3752a12).
- **Still open:** C8, C9 (away device and the door, on the emulators), C9b, D10, E11 (rehearsal on the emulators), E12.

## Findings (2026-12-21, night)
- **Group page round** (03d4dd2): no Wi-Fi row (help behind People's "?", a line only when nobody else is online or offline), "Send or open
  a file", the log below Leave, Removed only for the admin, "was added" as a toast, the admin's first-time window; Settings runs under the way back.
- **iPhone:** the home indicator's strip was a black panel with the orb drawn over it, higher than on Android. Now the strip is a bar as
  Android's own: the orb sits on its line, a little more than half showing, and the strip takes no presses (d5e8721, `e2e/way-back-iphone.spec.ts`
  with a faked inset).
- **iPhone, two fingers** anywhere in Atlas or Chronicle: the page lifted and dropped, then the orb was clipped and dead until the area
  opened again. Pinch stopped app-wide on WebKit (see atlas-design.md, "Norman's iPhone test, 2026-12-21"). **To check on the iPhone.**
- **Map card:** a new deck without a style showed in the card under the map. Fixed.
- **Still open:** the iPhone check of the two-finger fix, D10 (the Pi by text), E11 and C9 on the emulators.

## Findings (2026-12-22, night)
- **iPhone, two fingers:** ok (Norman).
- **iPhone, black bar at the bottom too high** on every screen: the home-screen app's window was one status bar (44 px) too short, on top of the
  34 px strip. The page is now as tall as the screen there (`app.css`, iPhone home-screen app only). Ok on the iPhone (Norman).
- **E11 and C9** ok on two emulators with made-up data, also undoing the release and releasing again. **D10** left out: joining by text was tested
  several times before (Norman).
- **Trial run of the moving script** on the real backup: nothing unreadable, and the app accepts the file (Norman ran it; only counts seen).
