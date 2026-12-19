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
  also after reloads. The help under "Local network" now says: camera on the hotspot phone, else force quit (live 2026-12-19).
- **"Found a phone, but couldn't connect"** in the Local network row instead of "None found", when a phone was found and
  `peer-connect-failed` followed, with the two steps of the help beside it (Norman to decide after the game night of 2026-12-19).
- Does an allowed camera alone help, or must it have run in that session? Test on the hotspot phone.
- Not wanted (Norman, 2026-12-19): a relay (TURN) server, also not on the Pi.

## Sending the file from an iPhone

Signal on iOS pastes a shared `.txt` into the chat as text (its share extension loads `public.plain-text` as a string; over 64 KiB it
attaches it). `.json` would go as a file there, but Chrome on Android refuses `.json` and `.zip` in the share menu, and Norman wants one
ending for everyone (2026-12-19): `.txt` stays. On an iPhone: Share → Save to Files, then attach it. Open: what WhatsApp on iOS does.

## Who goes first and which way, picked on the battlefield (Norman, 2026-12-19)

Now: without "first?" on the start screen the middle orb asks who starts, the game shows "End turn" at once, and ending the first
turn always goes clockwise; the small "second?" beside the names is easy to miss.

- Settings › Battlefield: **Roll turn order** and **Roll turn direction**, both on by default.
- Both on: "first?" on the start screen rolls with the light; without it, both are rolled at Start, no animation.
- Picking by hand happens on the battlefield, not with small labels: the middle orb says **Pick first player**; every name is drawn
  big and blue in its tile, the life and its − / + faded out or hidden; a tap on a name makes them first.
- Then, if the direction isn't rolled, the orb says **Pick second player** and only the two neighbours of the first are offered, the
  same way. Only after that does the orb become "End turn".
- The four cases: order on + direction on: both rolled. Order on + direction off: first rolled, pick second. Order off + direction
  on: pick first, direction rolled. Both off: pick first, then second.
- The blue arrow (on the border between first and second, as on the start screen) shows the direction until the first player ends
  their turn.
- The start screen keeps only "first?" (when Roll turn order is on); its "second?" labels go.
- Texts follow docs/ui-kit.md "Texts": no "?" except "first?".

## Turn order balance, changed by the players

Norman, 2026-12-16: later the group may edit the turn order balance table themselves. The table built with fb-2 (`balance` of a mode in
`src/core/game-types.ts`: per player count, one cell per seat) is made so it can become the input for that. The code's table stays the default; only
the group's changes would be stored, as one shared record, and a game already keeps the row it was played with.

## Planechase: four cards left out

Norman, 2026-12-17 (et-29): the four cards that look into the planar deck or put two planes up at once are left out of the table's deck
for now: Interplanar Tunnel, Spatial Merging, Pools of Becoming and Stairs to Infinity (`LEFT_OUT` in `src/core/planes.ts`; the Anthology
has 82 cards without them). Taking them in needs the Planechase window to show several cards to choose from, or two planes at once.
Start when Norman says so.

## Gravestones: how the life ran out (Norman, 2026-12-18, after the trial)

When a player goes out by life, look back over that turn's life changes (`timeline.ts`: seat, delta, time) and pick a matching set of
lines: **trampled** (one big hit, about 10 or more within a few seconds; quick taps and a held press count as one hit), **burned** (three
or more small hits of 1 to 3), **drained** (another player gained about as much at the same moment), otherwise the plain life lines.
One small pure function with unit tests in core; the lines are drafted in `mockups/gravestone-texts.md`. Only as exact as people enter
damage, which is fine for flavour.

## Chronicle swipe: the next view during the drag

Not wanted for now (Norman, 2026-12-18): the next view is drawn only once it slides in. Showing it during the drag is about 1 to 1½ hours.

## Favourite decks (Norman, 2026-12-18)

Mark decks as favourites, so they are easy to find in Atlas. Norman's wish from the train test; how it looks and where it is kept is to
be decided.

## Chronicle: Games tab and head to head (Norman's picks, 2026-12-18)

From `mockups/games-tab.html` (29d5d4d), picked on the train test: **Games A** and **Head A**. Games A is being built tonight (fb-10); Head A waits, Norman isn't sure he wants it.
- **Games A:** an evening's head shows the day, "N games · N players" and "Wins tonight" chips ("Wren 2"); opened, each game has the
  winner's art, "Wren won / with <deck>", everyone who played as chips with their art (the winner blue with a trophy, a draw "="), Two-Headed
  Giant as "Wren Tobin vs Isolde Caspian", and a last line with players, turns and minutes.
- **Head A** replaces "Against" on a player's page: "When Wren and this player sit at the same table, who wins?"; per opponent "N games
  together", a three-colour bar and "Wren won 8 · Tobin won 3 · someone else 17". Teammates in Two-Headed Giant don't count.

## Kit guard (Norman, 2026-12-18)

A unit test in `npm test` that reads every `.svelte` and `.css` under `src/` and fails on a colour, corner or font size outside
`docs/ui-kit.md`; the table and home's device are listed exceptions. Reuse a kit piece first; only if nothing really fits, a new piece
may be proposed with its rules, and is built after Norman's approval (also in `work-packages/every-agent.md`). Its first run will flag older one-off values to sort.

## Looks for later

- **The QR scanner's viewfinder** (P15 of the polish audit, et-23, "later"): four soft-blue corner marks over the camera picture so it reads as a viewfinder, and Close as a quiet text button; today it is a grey box with an outlined Close.

## From the architecture pass

Findings of the pass of 2026-12-16 that wait for a later change. The reports lie next to the repo, in
`../deck-atlas-app-architecture-pass/reports/`, under these ids.

- **The owner's edit can lose** (Norman, 2026-12-16): a phone acting on old data, one that hasn't heard yet that the owner uses the app or one from
  before the owner took their answer back and gave it again, makes an edit that takes over the owner's rank and wins; it can even give the deck away.
  Accepted until a full fix with a proper design; the case is named in "Which version wins" in [docs/data-and-sync.md](docs/data-and-sync.md). The design to decide from, with three ways
  and a recommendation: [docs/owner-gap.md](docs/owner-gap.md). Story 2 is closed (et-49, 2026-12-18): "Delete for good" only on your own decks;
  stories 1 and 3 stay.
- `build-5`: the worker's behaviour is tested as text, and the e2e "new version" keeps the same version.
- `build-10`: two retries in CI let a test that fails now and then pass without a trace.
- `build-12`: `npm audit` stops every deploy at any advisory, and runs only when someone pushes.
- `tests-9`: the iPhone half of CI runs no multi-touch, service-worker or Wi-Fi test.
- `tests-14`: the phone's real receive path (key check, "outdated" flag) has no test; the test phones go round it.
- `tests-15`: "600 games are 1.5 MB compressed" has no test or script behind it.
- `screens-7`: art is dropped when Scryfall answers with its own spelling of a typed name (to verify).
- `screens-9`: art lookups are neither shared nor held back: every change of a list starts a new one, also after a 429.
- From fb-4: a new, empty phone freezes 0.8 s (1000 games) to 1.7 s (2000) while data arrives, because home reads all games again after each message.
- From a-4: the measuring scripts `tools/measure-burn-in.mjs` and `tools/measure-sharing/run.mjs` aren't type-checked; they would need types
  for what they run inside the page (`build-17`).
