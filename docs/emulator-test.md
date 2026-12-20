# Testing the app on an Android emulator

A prompt for a coordinator that looks for bugs, wrong numbers and edge cases the way a player would meet them: Chrome on an Android emulator,
real taps and Android's back button. It finds what the Playwright tests in `e2e/` can't: the real back key, a killed browser, airplane mode,
font size, a file picked from Downloads. Written 2026-12-17, distilled from a general app-tester prompt.

## How to start

Give the coordinator one line:

```text
Read docs/emulator-test.md and run the emulator test.
```

Before it starts, the coordinator asks Norman (AskUserQuestion, one question at a time, recommendation first):
1. **What to test:** the live app at `https://atlas.n62.dev` (recommended: it is what the phones run), or the last commit (see "Serving the
   last commit").
   Since 2026-12-20 the live app starts no new groups (paused until the members update): area 6's "making a group" needs the last commit,
   built with `VITE_NEW_GROUPS=on npm run build`.
2. **Which areas:** all seven below (recommended), or a few.
3. **Time box:** 3 hours (recommended).

## Rules for everyone (paste into every agent prompt)

1. **Report only.** Nobody edits, commits or builds in this repo. Reading the source is fine, to find screens the clicks missed and to name a
   likely cause. All output goes to the output dir: `~/Documents/source99/deck-atlas-tests/<date>/`, outside the repo.
2. **Emulators only, and only ours.** Our AVDs are `atlas-1` and `atlas-2` on ports 5580 and 5582 (serials `emulator-5580`, `emulator-5582`).
   Every adb command names its device (`adb -s <serial>`). The `apodroid-*` AVDs and any other running emulator belong to another project:
   leave them alone.
3. **Made-up data only.** Names like Wren, Tobin, Isolde, Caspian, Fenn; a group made on the emulator. Never the real group key, a real
   backup or a real name. Nothing is posted anywhere (no issues, no uploads).
4. **Expected results come from the docs or a separate count**, never from "what it showed last time": `PLAN.md`,
   `docs/battlefield-design.md`, `docs/atlas-design.md`, `docs/chronicle-design.md`, `docs/data-and-sync.md`, `docs/groups-design.md`, or
   your own tally of the games you played (for ranking and records). Android's own rule counts too: back closes the top layer first.
5. **Put every setting back** that you changed (rotation, font, locale, dark mode, airplane mode, Don't keep activities) before you hand over.
6. **One agent at a time,** on Sonnet (Norman, 2026-12-17), in short chunks: stop at about 45-60 minutes or 100-150 tool calls and
   write a hand-over note; the next chunk is a fresh agent. The coordinator checks in with Norman on usage between agents.
7. **Clean up only what you started:** our emulators, our port forwards.

## Setup (the coordinator)

1. Tools: `adb version`, `~/Android/Sdk/emulator/emulator -version`, `ls /dev/kvm`. `adb devices` shows what else is running.
2. Image with Chrome and root, downloaded once (about 1.5 GB):
   `sdkmanager "system-images;android-36;google_apis;x86_64"` (Android 16, Chrome 133). Android 34 (Chrome 113) crashed the emulator
   on a Chrome force-stop on 2026-12-17.
3. AVDs, once: `avdmanager create avd -n atlas-1 -k "system-images;android-36;google_apis;x86_64" -d pixel_7`, the same for `atlas-2`.
4. Start one headless (the second only for sharing and for the verifier):
   `~/Android/Sdk/emulator/emulator -avd atlas-1 -port 5580 -no-window -no-audio -no-boot-anim -no-snapshot-save -gpu host &`
   (`-gpu swiftshader_indirect` and `-gpu guest` segfault qemu on this machine.)
   Wait: `adb -s emulator-5580 wait-for-device; until [ "$(adb -s emulator-5580 shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 2; done`
5. Prepare it: `adb -s <serial> root`; animations off (`settings put global window_animation_scale 0`, the same for
   `transition_animation_scale` and `animator_duration_scale`); `svc power stayon true`; `wm dismiss-keyguard`.
   Skip Chrome's first-run screens: `adb -s <serial> shell 'echo "_ --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'`,
   then `am set-debug-app --persistent com.android.chrome`. If `pm list packages | grep chrome` is empty, stop and tell Norman.
6. Open the app: `adb -s <serial> shell am start -a android.intent.action.VIEW -d https://atlas.n62.dev com.android.chrome`.
7. Read the page over DevTools: `adb -s <serial> forward tcp:9222 localabstract:chrome_devtools_remote` (9224 for the second), then
   Playwright `chromium.connectOverCDP('http://127.0.0.1:9222')` gives the DOM, the console and page errors.
8. Write `setup.md` in the output dir: serials, what was tested (live or commit hash), whether DevTools works.

### Serving the last commit

Only if Norman chose it. Other sessions leave unfinished changes in the working tree, so build from the commit, not the folder:
`git archive HEAD | tar -x -C <output dir>/build`, then in that folder `npm ci && npm run build && npx vite preview --host 127.0.0.1 --port 4180 --strictPort`.
`adb -s <serial> reverse tcp:4180 tcp:4180` and open `http://localhost:4180` (localhost counts as secure, so the service worker and the camera work).

## Toolbox (paste into every agent prompt)

- **Act with adb, read with DevTools.** adb input is a real finger; a DevTools click skips the app's touch path.
- Tap: `input tap X Y` (take X, Y from the element's box over DevTools, times the device pixel ratio, or from `uiautomator dump`).
  Hold: `input swipe X Y X Y 1500`. Swipe: `input swipe X1 Y1 X2 Y2 300`. Text: `input text 'Wren'` (`%s` for a space, ASCII only).
  Back: `input keyevent 4`. Home: `3`. Recents: `187`.
- **Several fingers at once:** adb can't. Send DevTools `Input.dispatchTouchEvent` with two to four `touchPoints` (press, move, release), and
  say in the finding that it was synthesised.
- 20 fast taps: `adb -s <serial> shell 'for i in $(seq 20); do input tap X Y; done'`.
- Screenshot at the moment of failure: `adb -s <serial> exec-out screencap -p > shots/<agent>/<nnn>-<what>.png`.
- Errors: page errors and console errors over DevTools; Chrome crashes with `adb logcat -d -b crash`.
- Fresh start: `pm clear com.android.chrome` (all site data gone), then step 5's command-line file again and open the app.
- Killed in the background: `input keyevent 3`, `am kill com.android.chrome`, back through Recents. Force stop: `am force-stop com.android.chrome`.
  Don't keep activities: `settings put global always_finish_activities 1` (then 0).
- Offline: `cmd connectivity airplane-mode enable` / `disable`. Dark: `cmd uimode night yes` / `no`.
  Font: `settings put system font_scale 1.5`, `2.0`, back to `1.0`. Display size: `wm density 560`, `wm density reset`.
  Landscape: `settings put system accelerometer_rotation 0; settings put system user_rotation 1` (0 back).
  German: `cmd locale set-app-locales com.android.chrome --locales de-DE` (then `--locales ''`).
- Files: what the app saves lands in `/sdcard/Download` (`adb pull`). To open one, `adb push` it there and pick it in the app.
- Installed app: Chrome's menu, "Add to home screen" or "Install app". Without Play services it may only make a shortcut; that is not a finding.

## Areas

One tester per area, one after the other, each from a fresh start. Read the design doc for the area first.

1. **Home and moving around.** The atlas device, its portals, the way back; the tab-bar setting; Android back at every depth, twice fast,
   and "Press back again to exit"; reduce motion; landscape.
2. **Starting a game.** New game, every game type, 2 to 6 players, seats, decks, starting life, who goes first, turn order balance,
   Planechase; the defaults from Settings.
3. **Playing a game.** Life by tap and by hold, several fingers at once, the player window, commander damage, poison, tax, Out?, undo, end
   turn, AMOLED, the end screen. Chrome killed, force-stopped and reopened mid-game: is the game still there? Does the end screen's turn
   and winner match what happened?
4. **Atlas.** The deck list, search (empty, one letter, 5,000 characters, apostrophes, emoji), filters, a deck page, adding, changing and
   deleting a deck, the style holds, the triangle map, art in airplane mode.
5. **Chronicle.** Play a few short games first and tally them yourself. Ranking, player pages, the games list and a game's page must match
   your tally and the rules in `docs/chronicle-design.md`.
6. **Settings and data.** Making and joining a group with a made-up key, picking an alias and "Change", saving a file and opening it again
   (same data?), opening an empty, a cut-off and a random file, leaving the group. Sharing over the same Wi-Fi between `atlas-1` and
   `atlas-2`, both on a made-up group: both end with the same data.
7. **Look and comfort,** a pass over the main screens: font 1.5 and 2.0 (Chrome 133 ignores Android's font scale: use Chrome's own
   zoom, Settings > Accessibility, 150 % and 200 %), display size, dark mode, German, landscape, a tablet
   (`-d pixel_tablet` as a third AVD only if time is left). Clipping, overlap, tap targets under 48 dp, buttons without a spoken name.
8. **Members** (the members update, docs/members-testing.md layer 3). Only against a build of the `members` branch (see "Serving the
   last commit", from that branch), never the live app. Expected results from `docs/members-design.md` sections 1–5. `atlas-1` is the
   admin, `atlas-2` the new phone. Join by text with the check code (a wrong code must stop it); a phone that isn't on the list gets nothing
   (no names, no data); edits on both, offline on one, then back online: the same data on both; remove `atlas-2` (its games and decks
   stay, it is a guest again); add it back; Fresh start and a restore from a snapshot; a file made after a removal opened on a phone that
   was away; Android back and a killed Chrome in the middle of each of these. The QR scans and the YubiKey are left to Norman's phones.

Clear the page errors before each case and read them after. Try each problem a second time from a fresh start before writing it down.

## A finding

Each tester writes `findings/<area>.md`, one concern per finding:

```text
### <area>-<n>: <one-line title>
- Severity: S1 wrong result or lost data | S2 crash, freeze, stuck | S3 broken or misleading flow | S4 look and comfort. Or: design wish.
- Start: fresh | <how to reach the state>. Settings changed: <none | list>.
- Steps: 1. … 2. … (exact: which control, which text, which adb command)
- Expected: <what, and which doc or count says so>.
- Actual: <what happened>. Screenshot: <path>. Errors: <lines, or "clean">.
- Repeats: <k of n>. Likely cause: <file:line, optional>.
```

At the top of the file: counts by severity, the worst three, and what wasn't covered. The tester replies with the path and the counts only.

## Checking (a separate agent)

A fresh agent that didn't test gets only the findings files, the rules, the toolbox and `atlas-2`. It follows each finding's steps as
written, up to three times: **reproduced** (its screenshot), **flaky** (k of 3), **not reproduced**, or **steps unclear**. It corrects a wrong
severity and says when two findings share a cause. It writes `verified.md`, a table first. Not reproduced is dropped; steps unclear goes back
to its tester once.

## The report

The coordinator merges duplicates and drops what is already known: `BACKLOG.md`, `docs/owner-gap.md`, the hotspot section of
`docs/data-and-sync.md`, and the open lines in `work-packages/phone-checks.md` (a finding that answers one of those is still worth
reporting: say which line). Then it writes `REPORT.md` in the output dir:

- **Top 10:** label, title, severity, repeat rate.
- **Findings,** verified only, ranked by severity, then by how often a player meets it (a game every Friday beats a corner of Settings).
- **Design wishes,** one line each.
- **Not covered,** per area.
- **Questions for Norman:** "is this intended?", each with its finding.

Last: put every emulator setting back, `adb -s <serial> emu kill` for our emulators, remove our port forwards. Fixes are separate work
packages and start only when Norman says so.
