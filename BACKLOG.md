# Backlog

Tasks for a later session. Start one only when Norman says so. When it is done, move its result into the docs it names and
delete it here.

## Open questions

Everything that still needs Norman's answer. Remove a line once its answer is in the docs.

| Question | Needed before | Recommended |
|---|---|---|
| What "how games are won" shows | step 7 | decide once there are live games to look at |
| What the mana button does | nothing yet, the button is for later | |
| Is monarch recorded after all? So far it is only an aid during the game | nothing, it can be added to the timeline later | no |

## Sharing while one phone provides the hotspot

Cause found on 2026-12-16, details and numbers in [docs/data-and-sync.md](docs/data-and-sync.md) ("Hotspot test"): it fails (0 of 10, twice)
when Brave on the phone that provides the hotspot was already open before the hotspot started. After closing Brave completely, or
after allowing the camera for the page, it connected. Reloading the page doesn't help. Part of step 4; nothing else waits for it,
because files work everywhere.

- Test the Jelly Star (Firefox) as the provider.
- Test an iPhone as the provider and as the guest.
- Test whether two **guests** of a hotspot can connect. Then the person with the hotspot could still use a file.
- Camera on the guest only versus the provider only, each on a new origin (the camera helped in the failing state with one page only).
- Does it fail more often with the app installed on the home screen and open all evening? Repeat the failing state once more with
  an installed app, and with the browser restarted by Android instead of by us.
- Other Chromium browsers (Chrome) as the provider: is it Brave's setting or Chromium?
- Seen at the trial (2026-12-18): hotspot switched off and on while the apps were open, then phones found each other but never connected,
  also after reloads. The help under "Wi-Fi" (then "Local network") now says: camera on the hotspot phone, else force quit (live 2026-12-19).
- Does an allowed camera alone help, or must it have run in that session? Test on the hotspot phone.
- Not wanted (Norman, 2026-12-19): a relay (TURN) server, also not on the Pi.

## A new group key (Norman, 2026-12-20)

Replaced the same day by a secret per phone and a signed list of members: [docs/members-design.md](docs/members-design.md), on the branch `members`.

## Guiding a new admin (Norman, 2026-12-21)

When a group sets up the app someone is made the admin, and the app doesn't guide them. A fuller guide: what the admin does, when, how to deal with a lost
phone, removals, Fresh start and the recovery code, shown at the right moments. The window that says once "You are the admin" and where the shield is
(`AdminWelcome.svelte`, 2026-12-21) is the first step.

## The server package (Norman, 2026-12-20)

After M7 (step M8 in [docs/members-design.md](docs/members-design.md)): so that others can replicate the Pi, put into the repo
`tools/server/` with the setup script, the boot unit (systemd) and a README, plus the Pi's own scripts and its updates. The server is a device of kind `server`
in the member list (a label is required) and never a relay.

## Home's turning rings and the battery (from the Pi, 2026-12-20)

Without a GPU, home's endless rings and orbits kept a full core of the Pi busy. On a phone the GPU turns them, and a hidden page draws
nothing, but an app left open on home all evening (the phone at the table) may still cost battery. Measure first (an evening on home,
with and without Reduce motion); only then think of pausing them after a while untouched. Not before Norman says so.

## Sending the file from an iPhone

Signal on iOS pastes a shared `.txt` into the chat as text (its share extension loads `public.plain-text` as a string; over 64 KiB it
attaches it). `.json` would go as a file there, but Chrome on Android refuses `.json` and `.zip` in the share menu, and Norman wants one
ending for everyone (2026-12-19): `.txt` stays. On an iPhone: Share → Save to Files, then attach it. Open: what WhatsApp on iOS does.

## Turn order balance, changed by the players

Norman, 2026-12-16: later the group may edit the turn order balance table themselves. The table built with fb-2 (`balance` of a mode in
`src/core/game-types.ts`: per player count, one cell per seat) is made so it can become the input for that. The code's table stays the default; only
the group's changes would be stored, as one shared record, and a game already keeps the row it was played with.

## Planechase: four cards left out

Norman, 2026-12-17 (et-29): the four cards that look into the planar deck or put two planes up at once are left out of the table's deck
for now: Interplanar Tunnel, Spatial Merging, Pools of Becoming and Stairs to Infinity (`LEFT_OUT` in `src/core/planes.ts`; the Anthology
has 82 cards without them). Taking them in needs the Planechase window to show several cards to choose from, or two planes at once.
Start when Norman says so.

## Chronicle swipe: the next view during the drag

Not wanted for now (Norman, 2026-12-18): the next view is drawn only once it slides in. Showing it during the drag is about 1 to 1½ hours.

## Chronicle: Games tab and head to head (Norman's picks, 2026-12-18)

From `mockups/games-tab.html` (29d5d4d), picked on the train test: **Games A** and **Head A**. Games A is being built tonight (fb-10); Head A waits, Norman isn't sure he wants it.
- **Games A:** an evening's head shows the day, "N games · N players" and "Wins tonight" chips ("Wren 2"); opened, each game has the
  winner's art, "Wren won / with <deck>", everyone who played as chips with their art (the winner blue with a trophy, a draw "="), Two-Headed
  Giant as "Wren Tobin vs Isolde Caspian", and a last line with players, turns and minutes.
- **Head A** replaces "Against" on a player's page: "When Wren and this player sit at the same table, who wins?"; per opponent "N games
  together", a three-colour bar and "Wren won 8 · Tobin won 3 · someone else 17". Teammates in Two-Headed Giant don't count.

## Kit guard: the leftovers

`src/kit-guard.test.ts` (2026-12-24) fails on a colour, corner or font size outside [docs/ui-kit.md](docs/ui-kit.md). Its list `KNOWN` names the one-off values from before, in 21 files:
sort them when their screen is worked on, each with Norman's OK where the look changes.

## Start screen at 200 % with 6 players (OT2-2, emulator test 2026-12-19)

At Chrome's zoom of 200 % (about 206 x 391 css px) the type box, Planechase and "40 life" take three full-width rows, and the six seat
tiles shrink to bars of about 90 x 29 px: only the names show. Deck names, "same as last game" and the places ("1st", "2nd", "4th · scry
1") are cut off, so what "first?" drew can't be seen, and the arrow sits in the "40 life" row. Needs a layout decision from Norman.
Report: `../deck-atlas-reports/2026-12-19-turn-order-2/findings.md`.

Not covered by the emulator tests yet: a tablet; the battlefield itself at 150 % and 200 % with 6 players (picking, the arrow); sideways
(landscape) with 6 players; Chrome killed during the "first?" animation.

## From the first game night (2026-12-19)

Four Free-for-all games with 3 players, all recorded live with a timeline (step 5's "done").

- **K.O. by "you lose" on a card** (Norman wants it), step 2 of 2: every version since 2026-12-24 reads and shows the reason `card-says-lose`, but nobody can pick it yet,
  because a phone on an older version refuses the whole game. Once every phone of the group has that version: add it to `hows` in `PlayerWindow.svelte`, before
  `card-effect`. Its three gravestone lines are Norman's picks (`gravestone.ts`).
- **"What's new" in the app:** with people from outside the group (Reddit), the update says in one line what changed, or a short
  window appears once after an update marked important; the text comes from `CHANGELOG.md`. A new kit piece: rules in
  `docs/ui-kit.md` and Norman's OK first.
  Norman's pick, 2026-12-24: **B of `mockups/whats-new.html`**, a small window once, in the next update; again under Settings › About. Plan and texts:
  `../deck-atlas-reports/2026-12-24/whats-new.md` (it proposes a small list in the code instead of `CHANGELOG.md`).
- **Who goes first:** Simbru went first, clockwise, in all four games (1 in 216 by chance). 60 test games in Chromium (roll at Start
  and "first?", motion on) drew every seat and both directions, so nothing found; look again after the next game nights.
- **End turn forgotten** 6 times in 4 games, caught up by tapping it twice (about 0.65 s apart). Norman: only because the group isn't
  used to it yet; no change.
- **Scry is never tapped:** it goes after the first round anyway, so nobody bothers. Mana was forgotten now and then, as without the
  app. No change for now.

## Actions: drain, ping and other rare changes (Norman, 2026-12-24)

- **Damage or drain to every opponent at once, with the gain:** "Drain" as drawn in `mockups/player-actions.html` (each opponent loses N, then a tap on how much I
  gain, one Undo for all of it), and a **ping** (each opponent loses 1) without opening pages every time. Norman: useful, but maybe overengineered; how to apply it is
  open, and it should not be inside Actions. The next update at the earliest.
- **Later, for the Actions page:** set, double or halve life, and exchange life with a player. All of them can be stored as normal life changes.

## A force stop can lose the latest changes at the table (emulator test, 2026-12-24)

Android's force stop of Chrome with a game open on the screen lost the latest changes, 2 of 2 times, up to 12 s old; clearing Chrome in the background lost
nothing in 1 try. Likely the browser writes `localStorage` to the disk late (`src/db/running-game.ts`). Norman: later.
Right after Done it can also bring the finished game back to the table; since 2026-12-24 such a game isn't saved a second time (`saveGame`).

## Atlas: owners that can be chosen but not saved (2026-12-24)

In "+ Deck" the owner list (the admin's, and everyone else's) also offers people who use the app, though saving for them is refused. Norman, 2026-12-24: leave it.

## Looks for later

- **The QR scanner's viewfinder** (P15 of the polish audit, et-23, "later"): four soft-blue corner marks over the camera picture so it reads as a viewfinder, and Close as a quiet text button; today it is a grey box with an outlined Close.

## From the architecture pass

Findings of the pass of 2026-12-16 that wait for a later change. The reports lie next to the repo, in
`../deck-atlas-reports/architecture-pass/reports/`, under these ids.

- **The owner's edit can lose** (Norman, 2026-12-16): a phone acting on old data, one that hasn't heard yet that the owner uses the app or one from
  before the owner took their answer back and gave it again, makes an edit that takes over the owner's rank and wins; it can even give the deck away.
  Accepted until a full fix with a proper design; the case is named in "Which version wins" in [docs/data-and-sync.md](docs/data-and-sync.md). The design to decide from, with three ways
  and a recommendation: [docs/owner-gap.md](docs/owner-gap.md). Story 2 is closed (et-49, 2026-12-18): "Delete for good" only on your own decks;
  stories 1 and 3 stay.
- `build-5`: the worker's behaviour is tested as text, and the e2e "new version" keeps the same version.
- `build-10`: two retries in CI let a test that fails now and then pass without a trace.
- `build-12`: `npm audit` stops every deploy at any advisory, and runs only when someone pushes.
- `tests-9`: the iPhone half of CI runs no multi-touch, service-worker or Wi-Fi test.
- `tests-15`: "600 games are 1.5 MB compressed" has no test or script behind it.
- From fb-4: a new, empty phone freezes 0.8 s (1000 games) to 1.7 s (2000) while data arrives, because home reads all games again after each message. Left alone on purpose (2026-12-24): the group is far from 1000 games.
- From a-4: the measuring scripts `tools/measure-burn-in.mjs` and `tools/measure-sharing/run.mjs` aren't type-checked; they would need types
  for what they run inside the page (`build-17`).

## The table: small things from the emulator test of 2026-12-24

- **A gravestone below 0** (Norman, 2026-12-24: yes, later): someone who went out at −4 after "Can't lose" or "Still in" has "−4 life" on the stone and in the
  menu's list, not "0 life"; a normal death keeps "0 life". By the rules life goes below 0 (107.1b, 704.5a "0 or less life"; the ruling on Phyrexian Unlife).
- Not decided yet: the turn direction arrow of turn 1 stays lit in AMOLED mode while the controls sleep; Back on the K.O. page and on "I win" closes the
  whole window instead of going back to Actions.
