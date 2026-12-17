# Work packages

For a coordinator that gives one package at a time to an agent, in the order below. [PLAN.md](../PLAN.md) stays the place where a step is
ticked; a package file only holds what its agent needs to start, and is deleted when its part is ticked. Written 2026-12-16; Norman's
answers to the open questions are already in the packages.

## How to start an agent

The prompt is one line, so neither the coordinator nor the agent loads the other packages:

```text
Read work-packages/every-agent.md, then do the work package in work-packages/<file>.
```

To look for bugs on an Android emulator instead of building a package, follow [docs/emulator-test.md](../docs/emulator-test.md).

## Rules for the coordinator

- **One package at a time, in order.** Before starting one, check that what it needs is ticked in `PLAN.md`, and run `git status`: if
  another session has uncommitted changes in files the package touches, wait or ask Norman.
- **Norman is not in the agent's conversation.** An agent that meets a decision that is his stops and reports it. Ask him, write the answer
  into the package file (and the design doc), and start the agent again.
- **After each package:** read the report and `git show --stat` of its commits, check that it committed only its own files, and run
  `npm test` once more. Ask Norman before pushing. Before a push run `git fetch` and look at what else would go along; after it, check CI with
  `gh run list -R n62-dev/deck-atlas` (the iPhone tests only run there).
- **Phone checks** can't be done by agents. Collect what Norman should try from each report and give it to him as one list.

## Before the first package

- **Dependabot:** request #5 (routine npm updates) still carries its first commit: neither "@dependabot rebase" nor "recreate"
  (2026-12-16) did anything. After the milestone push look again; if it hasn't moved, suggest to Norman closing it so the weekly run
  opens a fresh one. Never merge it. #3 is vitest 5, a major version: a separate change. #1 updates the GitHub Actions.

## Order

| # | File | Needs |
|---|---|---|
| 1 | a-back-button.md: done, see the plan step "Back button" | nothing open |
| 2 | 5g-1-home.md: done, see the plan step 5g, part 1 | 1 |
| 3 | 5g-2-amoled.md: done, see the plan step 5g, part 2 | 2 |
| 4 | 5g-3-art.md: done, see the plan step 5g, part 3 | 3 |
| – | Norman: the first game night, which is step 5's "done" | 4 or earlier |
| 5 | 6a-deck-list.md: done, see the plan step 6a | 2 (Atlas is reached through the device) |
| 6 | 6b-deck-page.md: done, see the plan step 6b | 5 |
| 7 | 6c-adding-a-deck.md: done, see the plan step 6c | 6, 4 |
| 8 | 6d-style.md: done, see the plan step 6d | 7 |
| 9 | 6e-triangle-map.md: done, see the plan step 6e | 8 (geometry in `core`) |
| 10 | 6f-art.md: done, see the plan step 6f | 9, 4 |
| 11 | 7a-ranking-rules.md: done, see the plan step 7a | nothing; may run beside any package |
| 11a | fb-1-table-fixes.md: done, see the plan step "Table fixes from Norman's feedback" | nothing open |
| 11b | fb-2-turn-order-balance.md: done, see the plan step "Turn order balance from one table" | 11a (both change the table) |
| 11c | fb-4-sync-delta.md: done, see the plan step "Sharing sends only what's missing" | 11b |
| 11d | a-1-data-rules.md: done, see the plan step "Data rules from the architecture pass" | 11c (both change `src/db`) |
| 11e | a-2-table-rules.md: done, see the plan step "Table rules from the architecture pass" | 11b |
| 11f | a-3-tests-and-small-fixes.md: done, see the plan step "Tests and small fixes from the architecture pass" | 11e (both change touch tests) |
| 11f2 | a-4-cleanup.md: done, see the plan step "Cleanup from the architecture pass"; afterwards push and watch CI (Norman, 2026-12-16) | 11f, 11c |
| 11g | fb-3-device-family.md: done in 446fe23, see "Built (fb-3)" in docs/battlefield-design.md | 11b (type orbs read the registry), the mockup's last commit (v7, approved) |
| 12 | 7b-ranking.md: done, see the plan step 7b | 11, 2, and 6 for the link to a deck page |
| 13 | 7c-player-page.md: done, see the plan step 7c | 12 |
| 14 | 7d-games.md: done, see the plan step 7d | 13 |
| – | Push step 7 and the feedback packages, watch CI | 14 |
| 15 | g-1-group-name.md: done, see the plan step "The group's name" | the push |
| 16 | 8a-restore-decks.md: done, see the plan step "Restoring deleted decks, deleting one for good" | 15 |
| 17 | fb-5-morning-answers.md: done, see "Built: Norman's morning answers (fb-5)" in docs/battlefield-design.md; afterwards push and watch CI (Norman, 2026-12-17) | 16 |
| 18 | s-1-split-long-files.md: done; `tests/folders.test.ts` lists files in `src/` over 300 lines (none). Afterwards push and watch CI | 17 |
| 19 | v-1-vitest-5.md: done; vitest 4.1.12 to 5.1.2 (Dependabot #3), no config or test changes needed, still 71 files and 818 tests | 18 |
| 20 | fb-6-table-look.md: done, see "Built: the table's look from Norman's phone checks (fb-6)" in docs/battlefield-design.md | way-back fix |
| 21 | s-2-split-running-game.md: done; `TableGame` (table-game.svelte.ts, 179 lines: the game on the table, what players do to it, its ending; no database) and `RunningGame extends TableGame` (running-game.svelte.ts, 137 lines: starting, keeping on this phone, saving with Done). Screens unchanged | 20 |
| 22 | s-3-one-message.md: done; `src/ui/Message.svelte` (`show(text)`, 2.6 s) for Atlas and a game's notes, `fixed` for the game's page (whole screen, above the way back). The table's hint under the big button stays its own: it looks and sits differently | 21 |
| 23 | ci-1-even-shards.md: done; each browser in three shards instead of two (`fullyParallel` was already on, so Playwright splits by test count, not time). WebKit's slow part, with table-fit.spec.ts (about a third of WebKit's test time), drops from about 8.5 to about 6.3 minutes of tests | 22 |
| 24 | et-1-menu-back.md: done; Back on "Who won?", "Start over?" and "Discard this game?" goes to the menu's list, on the list it closes the menu (`onBack` of `Overlay.svelte`), see "Middle strip and menu" in docs/battlefield-design.md | the emulator test |
| 25 | tx-1-less-text.md: done, see the plan step "Less text on every screen" | — |
| 26 | et-2-older-browsers.md: done; `src/polyfills.ts` adds `Promise.withResolvers` where missing (Chrome 113 failed on every save), imported first in `main.ts`; nothing else newer is called, see "Older browsers" under "Over the same Wi-Fi" in docs/data-and-sync.md | — |
| 27 | et-3-one-press-one-pass.md: done; all fingers on End turn are one press that passes once, then 0.6 s in which taps do nothing (`once` of `TapButton.svelte`, `WAIT` of the "Out?" question), see "Middle strip and menu" in docs/battlefield-design.md | 25 |
| 28 | et-4-room-for-the-orb.md: done; the deck form and style screen end above the way back (`border-bottom` in `deck-form.css`), the delete question and a game's move and note scroll into view (`intoView`), messages stand above it, only its disc takes taps; see "Nothing to press under the orb" in docs/battlefield-design.md | — |
| 29 | et-5-back-twice.md: done; two Backs in a row stay in the app (Chrome: one CloseWatcher in `back-button.ts`, opened again after each press), Back closes an open card first as Cancel does; see "Middle strip and menu" in docs/battlefield-design.md | 28 |
| 30 | et-6-type-orbs-fade.md: done; the type orbs fade riding along with the device (0.2 s, shrinking a little) instead of flying back into it (Norman); see "Type orbs fade riding along with the device" in docs/battlefield-design.md | — |
| 31 | et-7-landscape-home.md: done; sideways home puts title, device and last game side by side with Chronicle and Settings beside the device, and the new-game window stands right of the way back with the device left of it (type orbs 50 px or more), see "Landscape (et-7)" in docs/battlefield-design.md | 30 |
| 32 | et-8-start-over-and-discard.md: done; "Start over?" and "Discard this game?" make "Keep playing" the main, focused button, Start over / Discard plain with red text; Start over keeps who went first and the direction (`startedOver` in `src/core/running.ts`), see "Middle strip and menu" in docs/battlefield-design.md | — |
| 33 | et-9-defaults-apply.md: done; nothing to change in the code: a seated table keeps its players and life, an empty table, "Clear table" and the start screen after a game take the current Settings at once (`freshFrom(prefs)` in `Start.svelte`); two tests in `e2e/settings.spec.ts` keep it, see "When a changed default applies" in docs/battlefield-design.md | 32 |
| 34 | et-10-even-portals.md: done; standing, the portals stand evenly at 0°, 120° and 240° (`--a1`, `LOWEST`), and home's device takes its size from the room the whole group needs (`.middle` a size container, 150 to 280 px; 180 px at 360 wide), "Battlefield" grows with the core; see "Portals evenly round the device (et-10)" in docs/battlefield-design.md | 33 |
| 35 | et-11-back-to-game-keeps-text.md: done; "Back to game" keeps the typed move, its type (unless the table chose it) and the description for the next ending, Start over, Discard and a new game clear them (`typed` in `table-game.svelte.ts`, not stored, so a reload after Back to game loses it); see "Back to game" under the end screen in docs/battlefield-design.md | 34 |
| 36 | et-12-tap-targets.md: done; every tap target at least 48 px with the look unchanged: an invisible tap area (`.tap-area` in `src/app.css`), a clear border for chips that cut their text, wrapped chip rows a little further apart; three named exceptions; `e2e/tap-targets.spec.ts` walks the main screens; see "Tap areas (et-12)" in docs/battlefield-design.md | 35 |
| 37 | et-13-large-text.md: done; usable at Chrome's zoom 150 %, life totals and every button at 200 %: life at least 18 px, "starts" under the name or giving up its letters, low menus two to a row, low player windows stacked, both scrolling (buttons pan there), a duel's orbs two and two, the start screen's top buttons wrapping, the end screen's buttons side by side, the ranking's record under the percentage; `e2e/zoom.spec.ts`; left: Atlas, Settings, a player's page and the games list (look-1, 2b, 10, 28, part of 11); see "Large text: Chrome's zoom (et-13)" in docs/battlefield-design.md | 36 |
| 38 | et-14-landscape-table.md: done; the table usable sideways with the same layout: on long-side tiles the name below the orbs across the face, scry or mana under it, life below with − and + beside it, with 5 and 6 players poison under the small field and narrower places; on end tiles the name left, scry right, the field in the right half; "Out?" and gravestones stacked; the player window stacked or side by side by its shape, rows and buttons at least 48 px, scrolling; the end screen's bar at the end of the page; standing unchanged; `e2e/sideways-table.spec.ts`; left: Norman tries it on a phone; see "The table sideways (et-14)" in docs/battlefield-design.md | 37 |
| 39 | et-15-one-layer-and-menu-side.md: done; a tap beside a window closes only what is open on top of it (the newest in `close-on-back.ts`), as Back does, and Escape too (`Overlay.svelte`); the open menu keeps the side it opened with, so Undo stays in place (`TableMenu.svelte`); tests in `e2e/player-window.spec.ts` and `e2e/gameplay.spec.ts`; left: Norman tries it on a phone; see "One layer at a time; the menu keeps its side (et-15)" in docs/battlefield-design.md | 38 |
| 40 | et-16-small-fixes.md: done; Clear table only empties the seats (`cleared` in `start.ts`); Add and Save never dim for what is missing, a tap marks the field, says "Name the commander", "Pick an owner" or "Type their name" and goes there; a draw's list line names only who drew (`drew` in `nights.ts`); the map card shows a name that is the commander once; Settings says "No internet." while offline; a save `edit` refuses as not the owner's says "Only Sorrel can change this deck now." (`NotOwner`, `notSaved`); the file picker takes `.txt,text/plain`, so no camera first; see the docs' et-16 lines; left: Norman tries it on a phone | 39 |
| 41 | et-17-large-text-rest.md: done; Chrome's zoom 150 % usable and 200 % readable and reachable for what et-13 left: home shrinks as a whole where even the smallest device doesn't fit (`fitMap`), Atlas's "+ Deck", List \| Map, a deck's record and − / + go under where they don't fit beside, "Tap a dot" no longer sticks over the triangle, titles go under Back instead of breaking a word, Settings' chips under their label, the turn-order help as lines per number of players when narrow, Chronicle's switch wraps and narrow rows stack; `layoutProblems` in `e2e/fit.ts`, `e2e/zoom.spec.ts`; left: Norman tries it on a phone; see "The rest (et-17)" under "Large text: Chrome's zoom (et-13)" in docs/battlefield-design.md | 40 |
| 42 | et-18-connection-log.md: done; a connection log on each phone (`src/sync/log.ts`, localStorage, the newest 500 lines): start, online/offline, hidden/shown, relays' sockets, ICE states with candidate types, phones joining and leaving, lists and records counted, waits, errors by code; never key, room, names, records or addresses (unit test in `connection.test.ts`); Copy, Send and Clear under "Share over the same Wi-Fi" (`ConnectionLog.svelte`); `e2e/connection-log.spec.ts`; left: Norman tries it on a phone; see "Connection log (et-18)" in docs/data-and-sync.md, also how to remove it | 41 |
| 43 | et-19-settings-pages.md: done; Settings is a list of topics (Groups, Battlefield, Display, About), each its own page with "‹ Settings" or "‹ Groups" at its top; Back goes one level at a time (`settingsPage` in `App.svelte`); Groups lists the group or offers joining and starting, then opens the group's page: the name and Rename, "Alias: Wren" with Change (before: "Pick your alias", the names as chips and "+ New alias"), Invite (Show the key, the QR code), Share (Same Wi-Fi with the connection log, By file), Leave; About shows the build; "Open Settings" and a join link open Groups; a test in `e2e/back-button.spec.ts`; left: Norman tries it on a phone; see "Settings as topic pages (et-19)" in docs/groups-design.md | 42 |
| 44 | et-20-settings-details.md: done; Display: "Home navigation", "Burn-in protection" (the stored `oled`) with its "?", Commander art with its "?", greyed out and off while protection is on, with "Turn off burn-in protection to show art."; the first-start question "Protect this screen from burn-in?"; Battlefield: "Type of game: Free-for-all ›" opens a page listing every mode with its line (`GameTypes.svelte`, `about` in `MODES`); a row's "?" beside its label (`Switch.svelte`), so the switches line up; Invite: Show the key opens the QR code centred in a white card, "Scan with the other phone's camera or with this app.", the key in a monospace box with Copy (`Invite.svelte`); one look across Settings' pages (rules in `Settings.svelte`); About: credits as a list, notice, licence as a row, build at the end; left: Norman tries it on a phone; see "Details and one look (et-20)" in docs/groups-design.md | 43 |
| 45 | et-21-home-look-mockup.md: done; `mockups/home-look.html` shows the real home in frames (`home-frame.html`) with options: sockets S0-S3, background B0-B4 (moving, Reduce motion, burn-in protection), title font F0-F6 (OFL, in `mockups/fonts/` with their licences), ring detail R0-R4 with the seat lights (R1, R2 collide; R3 clear; R4 clear from a 194 px device), Two-Headed Giant's lights all blue, layout L0-L2, easing E1-E3 with replays (E3's `linear()` on the page), and pitfalls for et-22; left: Norman picks | 44 |
| 46 | et-24-ios-back-steps.md: done; outside Chrome (Safari, its home-screen app, Firefox) the history holds one entry per back step: the first for "Press back again to exit", home's, one per screen (`src/screen-levels.ts`), overlay and card (`close-on-back.ts`), added on the tap that opens it; a swipe goes one step and adds nothing; the app's own way back (Back, Cancel, Escape, home from deep inside, Discard) steps the history back with `history.go`, which is no press; after a reload the app stays above the old entries; Chrome's CloseWatcher and guard unchanged; `src/ui/back-button.test.ts`, `src/screen-levels.test.ts`, `e2e/back-steps.spec.ts` (Chromium without CloseWatcher; WebKit on CI); left: Norman tries it on the iPhone; see "Safari's swipe shows the screen below" in docs/battlefield-design.md | 43 |
| 47 | et-23-polish-audit.md: screenshots of every screen outside Settings rated finished / plain but fine / unfinished, `mockups/polish-audit.html` with proposals (P1…) for Norman to pick; no app code (Norman) | 45 |
| 48 | et-25-background-flows-mockup.md: done; section 2b of `mockups/home-look.html` shows B5a Woven (closest to Norman's picture), B5b Engineered (circular arcs as parallel rails) and B5c Minimal, as real SVG lines (`mockups/home-flows.js`): trunks with branches splitting off and rejoining, blues deep to bright, a faint halo, drifting on 20-60 s sines, 10 updates a second; each moving, with Reduce motion, burn-in protection, choosing and sideways, with S2, F4, R4 + R1, L2, E3; cost from `mockups/measure-flows.mjs` and how it goes into the app on the page; Norman's picture shown beside it but not committed; round 2 (Norman: B5b but in the background, few calm pipes feeding the sockets, cheap): section 2c, B6a curved pipes with a slow light each, B6b with flowing drops, B6c straight pipes with a band of light, B6d static, behind the device; B6a, B6c and B6d cost the main thread no more than no background (1-2 ms/s at CPU ×4, against B5's 92-139), B6b about 100 (`mockups/home-pipes.js`); left: Norman picks | 45 |
| 49 | et-22-home-look.md: done; L2 (Settings top, Chronicle left, Atlas right; the fan Chronicle, Settings, Battlefield, Atlas), S2 sockets that stay while choosing and fade where places differ (`Sockets.svelte`), the way back's socket, B3 orbits in 10/14/18 min with a vignette (`HomeOrbits.svelte`), Philosopher title (`public/fonts/`), groove at 77.5 % and 8 ticks clear of the lights (`Device.svelte`), Two-Headed Giant all blue, E3 with 2/4/6/8 % by a rule (`src/ui/settle.ts`, column D in `mockups/easing-where.html`), credits roll on ten taps (`CreditsRoll.svelte`); the small orbs' rings turn on the compositor (home 1 ms/s, was 55); see "Home's look from Norman's picks (et-22)" in docs/battlefield-design.md | 48 |
| 50 | et-26-group-page.md: done; Norman's pick T2 + G1 with changes (`mockups/group-page.html`): Settings lists the group first ("Alias: Wren", phones connected), one tap to its page, "Join or start a group" without one; the group's page one tight page of rows with icons: Rename and Change your alias as pencils, Invite · Show the key, Share: Local network with its "?" (Searching… / Connected / None found + Search again / No internet), By file (result in a box under the buttons, the file named after the group), Connection log with one Send (copies where there is no share menu; no Copy, no Clear); the key without Copy ("Copied." for 2 s); the alias as a plain list with That's me, the current one marked, "on 1 other phone" and a question for those; Leave in red asking for the group's name typed; a join link on a phone in a group says why; nothing under the way back; `e2e/group-page.spec.ts`; left: Norman tries it on a phone; see "The group first, one tight page (et-26)" in docs/groups-design.md | 46 |
| 51 | et-27-no-stray-scroll.md: done; the page itself scrolled where 100dvh is taller than the window (the Fairphone in Brave), and kept that scroll for the next screen; `main` is fixed to the window (`fixed inset-0`, App.svelte), so the page never scrolls and each screen scrolls inside itself; home's orbits and inner screens weren't the cause (home is clipped, inner pages are keyed); `e2e/no-stray-scroll.spec.ts` simulates a 100dvh 56 px taller than the window; left: Norman tries it on the Fairphone | 49 |
| 52 | et-28-several-groups.md: phase 1 done, waiting for Norman's pick (`mockups/add-group.html`: A1-A4, recommendation A4 + the Invite line); several groups on one phone, a database per group (docs/groups-design.md §3; Norman, 2026-12-17: build now); the moved group's `deck-atlas` untouched; on a branch; Norman tests on his phones with a fresh backup, then live before the trial (2026-12-18) | 50 |
| 53 | et-29-planechase.md: Planechase at the table, mockup P1-P3 first, then the app (cards from Scryfall, the window, the die, planeswalking) | 52 |
| 54 | et-30-merge-duplicates.md: done; Norman's design from `mockups/merge.html`: "Merge with another player" at the end of a player's page in Chronicle, "Merge with another deck" in "Change the deck" above Delete; pick (likely ones first, those who played together greyed), the two side by side, which one stays, the red "Merge for good"; one notice per visit in Chronicle (players with the same name) or Atlas (someone's two decks with the same commander) with Check and Close, once per pair and phone, Keep mentioning / Don't mention again, also Settings → Display "Mention possible duplicates"; "Already in the list" offers that one; data-6, screens-2, stats-10 tested; `e2e/merge.spec.ts`; left: Norman tries it on a phone; see "Merging duplicates" in docs/data-and-sync.md | 52 |
| 55 | et-31-data-safety.md: storage protection asked and kept (build-7), stats-11, data-5, build-4, build-8 | 52 |
| 56 | et-32-zoom-leftovers.md: the table and start screen at 150/200 % (A2-1 to A2-4, look-5, the player window at 200 %) | 52 |

Atlas (6) and Chronicle (7b to 7d) touch different folders, but both change `src/App.svelte` for their inner screens and the back button.
One at a time is safer.

## Not ready for an agent yet

- **7e. How games are won:** Norman decides what it shows once there are live games (BACKLOG.md). Then a package like 7d.
- **Step 8. Moving in.** The QR code is done. **Restoring deleted things** is done (package 16). **The "unofficial fan content" notice** is done (package 17). **Moving day** is
  Norman's: last backup on the old page, publish, join with the key, make the old page read-only; after it an agent deletes
  `tools/move-old-data/` and its tests.
