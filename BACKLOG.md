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

On 2026-12-15 this failed 10 out of 10 times, while the same two phones connected over home Wi-Fi. Part of step 4; nothing
else waits for it, because files work everywhere.

- Likely but not proven: the browser on the phone that provides the hotspot offers only its mobile data address, so its
  guest can't reach it.
- Test whether two **guests** of a hotspot can connect. Then the person with the hotspot could still use a file.
- Test an iPhone as the provider.
- Chromium may offer all its addresses once a page has camera permission, which the QR scanner needs anyway. Test before
  relying on it.

## Explaining the number in Chronicle

Norman, 2026-12-16: the "?" beside "Win rate at a table of 4" needs a better page. The first try is `explain` in `mockups/chronicle.js`
(see [docs/chronicle-design.md](docs/chronicle-design.md)): a few paragraphs, a table of the same strength at other table sizes, and your own games
as the worked example. Ask Norman what is missing before changing it. Step 7 can build the ranking without it and add the "?" once it is decided.
