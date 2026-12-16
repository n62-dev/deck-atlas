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
