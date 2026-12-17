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

- Decide what the app does: a hint in Settings ("close the browser completely and open the app again"), and/or the camera step
  before searching (the QR scanner needs the camera anyway, step 8). Don't add a server. Test it with the real app, not only the test page.
- Test the Jelly Star (Firefox) as the provider.
- Test an iPhone as the provider and as the guest.
- Test whether two **guests** of a hotspot can connect. Then the person with the hotspot could still use a file.
- Camera on the guest only versus the provider only, each on a new origin (the camera helped in the failing state with one page only).
- Does it fail more often with the app installed on the home screen and open all evening? Repeat the failing state once more with
  an installed app, and with the browser restarted by Android instead of by us.
- Other Chromium browsers (Chrome) as the provider: is it Brave's setting or Chromium?

## Explaining the number in Chronicle

Norman, 2026-12-16: the "?" beside "Win rate at a table of 4" needs a better page. The first try is `explain` in `mockups/chronicle.js`
(see [docs/chronicle-design.md](docs/chronicle-design.md)): a few paragraphs, a table of the same strength at other table sizes, and your own games
as the worked example. Ask Norman what is missing before changing it. Step 7 can build the ranking without it and add the "?" once it is decided.

## Turn order balance, changed by the players

Norman, 2026-12-16: later the group may edit the turn order balance table themselves. The table built with fb-2 (`balance` of a mode in
`src/core/game-types.ts`: per player count, one cell per seat) is made so it can become the input for that. The code's table stays the default; only
the group's changes would be stored, as one shared record, and a game already keeps the row it was played with.

## Planechase deck

Norman, 2026-12-16: decided in `docs/game-modes-research.md` ("Decided with Norman", Planechase): sets as a setting (Anthology on), text
kept on the phone, pictures kept once seen plus a "Download planes" button, one communal deck, nothing recorded in Chronicle. Start when
Norman says so.

Norman, 2026-12-17: Planechase is set on the start screen and stays for the whole game. The table's Planechase orb opens a window with
the current plane (drawn at random from the deck), turning it so the other side can read it, rerolling, maybe more. Norman first checks
what it should hold; the design is ours (CLAUDE.md: no copying other apps).

## From the architecture pass

Findings of the pass of 2026-12-16 that wait for a later change. The reports lie next to the repo, in
`../deck-atlas-app-architecture-pass/reports/`, under these ids.

- **The owner's edit can lose** (Norman, 2026-12-16): a phone acting on old data, one that hasn't heard yet that the owner uses the app or one from
  before the owner took their answer back and gave it again, makes an edit that takes over the owner's rank and wins; it can even give the deck away.
  Accepted until a full fix with a proper design; the case is named in "Which version wins" in [docs/data-and-sync.md](docs/data-and-sync.md). The design to decide from, with three ways
  and a recommendation: [docs/owner-gap.md](docs/owner-gap.md).
- **Merging duplicates** (Norman, 2026-12-16): the same player or deck added twice. The data can hold a merge (`mergedInto`), but nothing in the app
  offers one yet. Notes for that change: a player who uses the app merged into one who doesn't must not unlock their decks (`data-6`); the page of a
  merged deck must change the kept deck, not the merged-away one (`screens-2`); two merged players seated in the same game count once (`stats-10`).
- `data-5`: an edit on top of the largest allowed time makes a record every other phone refuses.
- `build-4`: "Update" in one window leaves another window of the app on old code with the new worker.
- `build-5`: the worker's behaviour is tested as text, and the e2e "new version" keeps the same version.
- `build-7`: storage protection is asked for once, its answer is thrown away, and it is never asked again.
- `build-8`: nothing checks that the cached start page belongs to the cached files.
- `build-10`: two retries in CI let a test that fails now and then pass without a trace.
- `build-12`: `npm audit` stops every deploy at any advisory, and runs only when someone pushes.
- `tests-9`: the iPhone half of CI runs no multi-touch, service-worker or Wi-Fi test.
- `tests-14`: the phone's real receive path (key check, "outdated" flag) has no test; the test phones go round it.
- `tests-15`: "600 games are 1.5 MB compressed" has no test or script behind it.
- `screens-7`: art is dropped when Scryfall answers with its own spelling of a typed name (to verify).
- `screens-9`: art lookups are neither shared nor held back: every change of a list starts a new one, also after a 429.
- `stats-11`: preferences: a second window overwrites the first one's, and a failed save is ignored.
- From fb-4: a new, empty phone freezes 0.8 s (1000 games) to 1.7 s (2000) while data arrives, because home reads all games again after each message.
- From a-4: the measuring scripts `tools/measure-burn-in.mjs` and `tools/measure-sharing/run.mjs` aren't type-checked; they would need types
  for what they run inside the page (`build-17`).
