# Battlefield design

For whoever builds step 5 of [the plan](../PLAN.md). Written 2026-12-15; everything below is **Agreed** by Norman, checked on their phone. Mockups are in [`mockups/`](../mockups/); all names in them are made up.

| Screen | Mockup | State |
|---|---|---|
| Atlas as home, and the window for game mode and players | `mockups/3-atlas.html`, `atlas.js`, `choose-game.js`, `device.js` | approved 2026-12-15 |
| Start screen | `mockups/1-start.html` | approved 2026-12-15 |
| Game table, with warnings | `mockups/2-game.html` | approved 2026-12-15 |
| Player window (commander damage and counters) | `mockups/player-window.js`, opens from the game table | approved 2026-12-15 |
| Middle strip and menu | `mockups/middle-menu.js`, on the game table | approved 2026-12-15 |
| End of game | `mockups/end-game.js`, on the game table | approved 2026-12-15 |
| Turn order and its balance | `mockups/turn-order.js`, on both screens | approved 2026-12-15 |
| Gravestones | `mockups/gravestone.js`, on the game table | approved 2026-12-15 |
| The atlas device as one family: portals, way back, table orbs, choosing the battle | `mockups/device-family.html` | approved 2026-12-16, see [below](#device-family-mockup--approved-2026-12-16) |

The list of games, adding a game and the ranking are in Chronicle: [chronicle-design.md](chronicle-design.md).

## How to use the mockups

- The mockups are finished and approved. Step 5 builds the app from them; they stay as the reference for how it looks and behaves.
- On the phone, through Tailscale: `python3 -m http.server 8123 --bind <this computer's Tailscale address> --directory mockups`,
  then open `/3-atlas.html` (the whole app) or `/2-game.html`. The purple **mockup** tab shows examples and is not part of the design.
- `node mockups/check.mjs [folder for pictures]` tries all screens in Chromium; `node mockups/check-looks.mjs` checks the AMOLED mode;
  `node mockups/measure-burn-in.mjs` measures burn-in. Not tried in Safari or on a real iPhone.
- Work only from Norman's description, never from Lifetap. Made-up names only.

## Look

Agreed
- All players look the same, no player colours. The app is always dark, also when the phone is set to light; white tiles are gone (changed 2026-12-15).
- Commander art as the tile background is a setting, off by default (built in 5g, see [part 3](#built-in-step-5g-part-3)).
- No art while AMOLED mode is on, even with the art switch on: a still picture would burn in. Two partner commanders share the tile side by side,
  half each (Norman, 2026-12-16).
- Screens must not burn in. A friend's AMOLED screen was damaged by another life counter.

- Against burn-in the screen must **not** dim, because the numbers have to stay readable. Shift the picture instead, so that
  nothing keeps lighting the same pixels. How is under [AMOLED mode](#new-look-atlas-as-home-amoled-mode).
- In AMOLED mode the tiles are real black (`#000`), so those pixels are off. Otherwise they are dark grey.
- Every tap target is at least 48 by 48 px, and buttons look as they are drawn: a smaller button gets an invisible tap area round it
  (Norman, 2026-12-17; see [Tap areas](#tap-areas-et-12)).

### New look, atlas as home, AMOLED mode

Asked for by Norman on 2026-12-15, changed the same day after their first feedback. Start at `mockups/3-atlas.html`; the purple **mockup**
tab switches things. All mockups have this look now.

Agreed
- The app opens on an atlas device, inspired by the map device in Path of Exile. **Battlefield is its core;** Atlas, Chronicle and Settings are portals
  around it. A setting swaps it for the bar with 4 tabs. Inside an area the whole screen belongs to that area.
- **Back:** the device waits half visible at the bottom edge. A tap goes home; press and slide goes straight to another area. Hidden during a game.
- **Look** (changed again 2026-12-15): flat and clean, like Material: plain dark greys and one blue for whatever is active. No gradients on buttons or
  fields, no metal, no gold. The device is a few flat rings, as in the "plain" style of the first version; metal and brass ones were tried and dropped.
- **Game table:** the device isn't on the table. In the middle is one big round button, "End turn", see [Middle strip and menu](#middle-strip-and-menu).
  Its blue light falls into the corner of the tile whose turn it is; that gradient stays.
- **Moving between areas:** a quick plain fade. The portal effect is dropped. The animations of the window for a new game stay.
- **Battlefield opens a window on top of the atlas first,** for game mode and number of players, then the table.
- **AMOLED mode off:** everything stays in its place. **On:** full black, numbers wander, and zeros, plus, minus, borders, the other middle buttons
  and the names of waiting players are hidden. Life totals keep their normal digits; thin, hollow and smaller ones are dropped.
- The app asks once, at first start, whether the phone has an OLED screen, with "Yes, or not sure" as the first answer. Settings can change it.
- What burned in on the friend's phone: white tiles, with the lines between them still visible.

Agreed with the mockup
- The window shows a light on the device for every seat, where it is at the table, and has the switch for turn order balance. The first button on the
  table screen opens it again.
- **The size of "End turn"** is right (112 px, 100 px with 2 players, smaller on short screens) and it wasn't tapped by accident. The menu where reset
  used to be, with "Start over" inside, is clear.
- **Scry and mana** stand in the corner of their tile away from the big button, because the button bulges 56 px into the tile next to it. On short
  tiles the − and + step down. `mockups/check.mjs` tries every first player, both directions and 3 to 6 players.
- AMOLED mode: wandering at 1 pixel every 2 seconds, never while a finger is down; tap areas for life don't move. Hidden things come back for
  5 seconds after a touch. Three dots stand for an empty small field. Only the words are left of "End turn"; it always works on the first tap. The
  symbols beside it come back for 5 seconds after a turn ends, or after a tap where they are. Warnings light the border for 5 seconds, then the life
  total keeps the colour.

`mockups/device.js` and `device.css` draw the device, `looks.css` holds the colours and the AMOLED mode.

Measured with `node mockups/measure-burn-in.mjs`: a simulated 2-hour game with 6 players. Busy pixels are lit more than half the time;
"hardest" is the light of the most used 1% of pixels, 100 being white all along.

| Look | Busy pixels | Hardest |
|---|---|---|
| Approved, white tiles | 302,756 of 312,000 | 100 |
| Approved, black tiles, 4-pixel shift | 9,632 | 50 |
| New look, AMOLED mode off, nothing moves | 28,065 | 84 |
| AMOLED mode | 88 (none with 4 or 5 players) | 35 |
| Real app (5g part 2), AMOLED mode off, 4 players | 25,419 | 81 |
| Real app, AMOLED mode off, 6 players | 33,192 | 84 |
| Real app, AMOLED mode, 4 players | 0 | 19 |
| Real app, AMOLED mode, 6 players | 0 | 33 |

So whoever wrongly answers "No" has no protection at all. For whoever builds it: in AMOLED mode the sum of quick taps ("+1") floats beside the number and can lie over the other half, so it must not catch taps.
Trading places inside a tile after each turn was tried and made no difference. "Spotlight", a second AMOLED mode that darkens every tile but
the active one, was tried and dropped on 2026-12-16 (its mockup was removed; it is in git history, commit 1d55513).
`node mockups/check-looks.mjs` checks that nothing overlaps while it wanders. The first two rows are from before the
approved look was replaced. Tested in desktop Chromium only, not on a real phone. The last four rows are the same game in the built app,
measured on 2026-12-16 with `npm run build && node tools/measure-burn-in.mjs` (390×800, names "Player 1" and so on).

## Device family mockup — approved 2026-12-16

From Norman's feedback of 2026-12-16 on the built home screen: the atlas device is one object, the **orb** (dark disc, the device's rings
and studs, a hub in the middle), and every round control round it is a smaller orb that obeys the rules of its own screen. Built in the
night of 2026-12-16 (work package fb-3); what the build decided is under [Built](#built-fb-3) at the end of this section. `mockups/device-family.html` (with `device-family.css`, `device-family.js`, `family-table.css`, `family-table.js`)
is one page you can tap through like the app: home, the areas, the window for a new game, the start screen and the table. The purple
**mockup** tab goes to every screen and switches each option; the choice is kept on the phone. It follows the phone's Reduce motion, and has
its own switch for it. Open it as in [How to use the mockups](#how-to-use-the-mockups), at `/device-family.html`. The mockup tab shows the
page's version at the top; if a phone shows an older one, reload. The files are linked with `?v=` and the version, so a reload fetches them new.

**Approved by Norman on 2026-12-16: the options the page starts on.** That answers the six questions the mockup asked:
- **1. Portals lower.** The device stays as big as now; the portals stand 22 px clear of it on every phone, with Settings and Chronicle down at
   140° so they fit beside it. (Not taken: a smaller device; as built, 2 to 9 px between the portal orbs and the device.)
- **2. The portal flies down and becomes the way-back orb.** Tapping a portal moves that orb itself to the bottom middle, where it is the way
   back; tapping it there sends it back to its place. The portals already look like the way back (blue hub, rings), and the way back keeps the
   area's icon in its hub. (Not taken: the merger, plain blue.)
- **3. The table's four buttons as orbs "along the lines".** Menu, Planechase, dice and mana as 44 px orbs with rings, on the lines
   between the tiles: top, left, right, bottom with 4 players and Two-Headed Giant; up (two), left and right with 3; two each side along the
   middle with 2; at both ends of the slim bar with 5 and 6. They cover no name, life, − or + or small field at 360×640, 390×844 and 412×915,
   on any turn. The device's turning ring behind them is gone; they are joined to End turn, see below.
- **4. The way back on a clear screen with a soft halo.** No black bar: the list runs under the orb, and a small patch of the background round
   the orb keeps letters from crossing it. Every list keeps room at its end, so its last row scrolls 32 px above the orb. On the start screen,
   which doesn't scroll, the orb stands between "Last table" and "Start game". On the iPhone the orb sits above the home indicator, because a
   swipe up from the very bottom is the iPhone's own "go home".
- **5. A soft glow inside the Battlefield orb** while it is pressed (or a mouse is over it): light blue in the middle, grey towards the rim,
   nothing outside.
- **10. Battle types as orbs.** Tapping the Battlefield orb sends the portals into the device and the types of game come out where they were;
   the chosen one grows and turns blue, and lights on the device show the seats. Below are only the players and turn order balance. "To the
   table", or tapping the chosen orb again, sends it into the device's core, the rings spin up and the start screen opens out of the core.
   Back is the way-back orb.
- The way back's press and slide (the fan) is unchanged and not in this mockup.

Changed after the approval, from Norman's notes of the same day:
- **Every small orb's rings and three studs turn**, like the device on home: portals, type orbs, the way back and the table's four orbs. Slowly,
   one turn in 40 s, all on one clock, so an orb that travels or is drawn again doesn't jump. Neighbours turn opposite ways: going round, each
   turns the other way from the one before; with an odd number the one pair that must match stands across the widest gap (for the portals
   Atlas and Chronicle). On the table menu and mana turn one way, Planechase and dice the other, except with 3 players, where mana stands
   above menu and turns the other way from it. Nothing turns with Reduce motion.
- The game type box on the start screen no longer says "Tap to change"; it can still be tapped.
- **The way back's halo belongs to the orb at rest** (Norman: "the dark shadow stays for a moment"). It used to stand at the bottom while
   the orb was still flying in from its portal, and stayed until the orb had flown home, a dark patch over the list. Now it fades in when
   the orb has arrived and goes as soon as it leaves. The app's way back has no halo yet (it keeps the black bar), so it doesn't have this fault.
- **Two-Headed Giant: the End turn button stands upright for the active team.** The mockup kept it facing the bottom; it now turns like with
   single players, to the long side the team sits on. The app already does this (checked 2026-12-16): its `facing` comes from the seat that
   counts as active, and a team in Two-Headed Giant always sits on one long side (`teamSides` makes the left column one team and the right
   column the other), so the button faces 90° or −90° with the team. Should teammates ever sit on different sides, it would face only the
   active seat; the choice then is between that seat and the bottom (0°), which both of them can read sideways.

**More game types.** The mockup tab's "More game types" shows 3 to 7 type orbs; the four after Two-Headed Giant (Archenemy, Star, Emperor,
Planechase only) are examples marked "Example only", not plans. The placement works from the length of the type list alone:
- **Places.** With *n* orbs, they stand evenly on the arc from −a1 to +a1 through the top (a1 = 120° since et-10, before 140°, the portals'
   lowest places; clockwise from the top): place *k* (0 to *n*−1, left to right) is at −a1 + k·2a1/(n−1); with an odd *n* one stands at the
   top. The bottom 120° stays free for the window below. All stand on the portals' ring, radius = device/2 + orb/2 + 22 px, with orbs of 72 px.
- **Order.** The first type takes the place nearest the top (with an even *n* the two either side of it, right first), then right, left,
   right… going down. So the list is ordered by how often the group plays it; Free-for-all first. With 3 that gives today's places: 0°, 120°, 240°.
- **Names.** Above an orb in the upper half (|angle| < 90°), below it otherwise. The chosen one grows to 1.32 times and shows its second line.
- **Fit.** Device and orbs shrink together, as far as needed and never larger than 1: the scale is the smallest of 1, (room between the top
   of the screen and the window) / (how far the orbs and their names reach above and below the device's middle), and (half the screen width
   − 8 px) / (how far they reach to the side). Measure the names; take the chosen one at its grown size.
- **At most 6 orbs** (decided). With 7 or more types the ring shows 5 types and a sixth orb, **More** ("1 of 2"), in the last place; tapping it turns
   the device and the next 5 types come out, laid out by the same rule for their own number with More again in the last place. Turning past
   the last page comes back to the first.
- Measured with `node mockups/check-family.mjs` at 360×640, 390×844 and 412×915, every type chosen in turn: nothing touches (orbs, names,
   the seat lights, the window, the screen edge) for 3 to 7 types. Device and orbs shrink to 0.81 (3 types at 360×640; 1 on the larger
   phones), 0.91/1/1 with 4, 0.82/0.85/0.88 with 5, 0.79/0.82/0.84 with 6 and 0.78/0.82/0.84 with 7 (More); the names are then 11.8 to 13 px.
   Placed on one ring, 7 doesn't fit at 360×640 (a name lands on an orb). **Decided by Norman 2026-12-16: at most 6 round the device, then
   the More orb.**
- For the build: each type in the list needs its label, icon, numbers of players (and which one it opens with), the line under it when
   chosen, starting life, its sides or teams (which seats share a side, for the seat lights' colour and the table), whether turn order
   balance applies, and whether it can be started yet. The order of the list is the order round the device. The app's `src/core/game-types.ts`
   has label, counts and life today; the rest is code in `Start.svelte`, `table-layout.ts` (`teamSides`) and `hasBalance`. A new type's rules
   at the table are still code.

**The table: orbs joined to End turn, a grey ring, the turn arc on it** (decided by Norman 2026-12-16). Nothing is open for point 3.
- **No turning ring.** "Let's scrap the turning ring thing and just focus on the menu orbs": the device behind End turn used to turn, and its
   ring of arcs and three studs ran straight through the four orbs. At the table it is gone; the four orbs keep their own slowly turning rings.
- **Joined to End turn, grey ring** (Norman's choice). Each orb is joined to the big blue button by a short dark grey bar (6 px, #3a3e45),
   drawn from the button's middle (from its middle line for the slim bar of 5 and 6) to the orb's, so only the 3 to 8 px between them show;
   an orb further out (2 players, and mana above menu with 3) is joined through the one before it. The button has a dark grey ring of 3 px (5 px until version 7).
   Not taken: the ring with a groove, and the orbs on a still ring through their middles (its ring crossed the name below the button with 2
   and 3 players and a + with 4 and Two-Headed Giant). Both stay in the mockup tab to compare.
- **The arc for whose turn it is lies on the grey ring.** Norman: with 3 players the arc ran into the life of the player at the bottom. It
   stood at 1.05 × the button (137 px from the middle at 390×844), outside the orbs; but with 3 players the bottom tile begins right under
   the button, and its life starts only 102 to 132 px below the middle, so no radius outside the orbs (they reach to the button's half +
   52 px) can clear it, and one between the orbs and the life crosses that player's name. Now the arc lies on the grey ring, inside the
   orbs. Same span (56°), same turning to whoever's turn it is.
- **The mark is a 4 px blue line, snug against the button** (Norman, after version 6: fatter, no gap on the inside, a little past the ring
   on the outside, the same on the round button and the slim bar). It reaches from the button's edge to 4 px out, 1 px past the grey ring,
   which is 3 px for that. It can't be wider, because the names beside the slim bar begin 4.1 px from its edge and stay there (Norman). So
   it has no dot either: a dot wider than the line would reach the names. (Version 6 had a 3 px line with a 3 px dot at the round button,
   2.5 px out, and a 2 px line with a 1.5 px dot on the slim bar.)
- **The slim bar of 5 and 6 players has the mark too** (Norman, after versions 5 and 6). The grey ring follows the bar's rounded shape,
   and the mark runs half the bar's width along it each way from its place: on the bottom end for the seat at the bottom (5 players), in
   the middle of the side for a seat beside the bar, and on the bar's corner for the seats above and below it (the top two with 5, the top
   two and the bottom two with 6). It jumps to the next seat instead of turning.
- Measured with `check-family.mjs`, which now checks the arc too (against names, life, − and +, small fields and the orbs), at 360×640,
   390×844 and 412×915 on every turn: the orbs, their bars and the arc (the slim bar's mark too) cover nothing with 2 to 6 players and Two-Headed Giant. (With the
   "as built" buttons beside End turn, the arc touches them in Two-Headed Giant; that layout isn't taken.)
- **The app's arc has the same fault** (checked 2026-12-16 on the built app, `turnmark` in `Table.svelte`, `arc(91, …)` = 1.05 × the
   button): with 3 players, on the bottom player's turn, it lies 7 px into their life at all three sizes; at 360×640 also 6 px into a life
   with 2 players and 1 to 2 px with 4. Two-Headed Giant is clear (5 px from a −/+ at 360×640). A smaller radius (arc(82) to arc(86)) clears 2 and 4
   players but not 3, where the arc then crosses the name. The fix is the one above, when the table orbs are built: the arc on the ring
   right round the button. The app's menu button stands 4 px beside the button today, so the arc can only move in together with the orbs.

Tried in desktop Chromium only (`node mockups/check-family.mjs [folder for pictures]`), not in Safari or on a real phone.

### Built (fb-3)

Built as approved; one orb (`src/ui/Orb.svelte`) for the portals, the type orbs (`TypeOrbs.svelte`), the way back and the table's four. The
places come from `src/ui/orbs.ts` (types round the device, which turn which way, More) and `src/features/battlefield/table-orbs.ts` (the table). The types
come from `GAME_TYPES` in `src/core/game-types.ts`, each with its label, icon (`icon`), counts and line (`lineFor`); a new type is a new
entry there. Decided while building, all easy to change:
- **Planechase stays as set on the start screen** (corrected by Norman, 2026-12-17; it was first built as a switch at the table). If it
   is on when the game starts, it is on for the whole game; the table can't switch it. With Planechase its orb opens the Planechase
   window ("Planechase (et-29)" below); without, it is dimmed like dice and mana and says "Planechase is off". Dice and
   mana say "Dice: later" / "Mana: later"; neither does anything else yet.
- **Names beside the orbs.** On the tiles beside the round button the name moves over by as much as the orbs reach along the top edge
   (`--reach`), so it stays centred in the room left; the tiles in the middle row beside the slim bar have scry or mana a little smaller
   (38 px) beside an orb, the name moved to the other side and the life a little smaller while there is a bonus. With 5 players the bottom
   tile's name sits 9 px lower, under the orbs at the bar's end. The slim tiles' backs (the old slim device) are gone; their art lies on the
   tiles as on the other tables.
- **AMOLED**: the orbs and their bars show only while the controls are awake, like the old buttons, and with them the big button as its
   blue orb, its grey ring with the turn mark, and its light on whoever's turn it is (since fb-6, see below); asleep, only the big button's
   words are lit. What wanders keeps clear of the orbs.
- **The way back** has no icon in its hub on Battlefield (as the portal of Battlefield is the device itself), and the area's icon elsewhere.
   While the window for a new game is open it is the window's Back ("Back to the start screen" when opened from the start screen, "Back to
   the atlas" from home) and has no halo, so it doesn't darken "Enter" ("To the table" until et-44).
- **The window for a new game** has no heading, no type buttons and no Back of its own: only players, turn order balance and "Enter"
   (et-44; "To the table" before), without a box, above the way back. The type orbs come out at once and go at once (no way back in); the chosen one goes into the
   core, and the start screen opens out of the core as a growing circle (none with Reduce motion). The way back takes no press during
   that half second, on purpose (Norman, 2026-12-17: keep).
- **The start screen's type box** lost its arrow with "Tap to change"; "Start game" and "Again" stand either side of the way back.
- **Lists** keep room at their end and stop what scrolls into view (a focused field) above the orb (`--way-room` in `app.css`).
- **Nothing to press under the orb** (et-4, from the emulator test): forms (Atlas's deck form and style screen) don't run under it but end above it, as a list keeps room only at its end and a form's "Add the deck" lay half under the orb before it was scrolled; what opens at a screen's end (the delete question, a game's move and note) scrolls into view whole (`intoView` in `src/ui/focus.ts`); messages stand above it; and only its round disc takes taps, not the square corners of its rings. `--way-room` itself was right: the areas already end above the iPhone's home indicator.

Checked in Chromium (`npx playwright test --project mobile-chromium`): table fit at the five phone sizes of `e2e/fit.ts` on every turn,
now with the orbs, their bars and the mark; AMOLED, touch (the orbs with other fingers down), back button and home. Not on a real phone.

## Start screen

Agreed
- Order: type of game, number of players (2 to 6), starting life (40, editable to any number), players and decks, start.
- The type of game limits the number of players. Planechase is an addition to any type.
- The screen shows the table itself, not a list of players, so the seats match the real table before the game starts.
- Tiles face the long sides of the phone. With 3 or 5 players the odd one sits at the short end.
- A seat gets a player from the database, then a deck: their own, someone else's, or a new one. A new deck needs only its commander's
  name and is a real deck from then on, to be filled in later (changed 2026-12-15, see [atlas-design.md](atlas-design.md)). A guest is
  a player like everyone else.
- Names are turned towards their players, as in the game.

Agreed with the mockup
- Free-for-all (3 to 6), Duel (2), Two-Headed Giant (4, teams on the same long side, 60 shared life). Choosing 2 players
  switches to Duel. Star, Emperor and Archenemy are listed but can't be started, as in the plan.
- Planechase is switched on here, before the game starts, and is saved with the game. Switched on, it asks Scryfall for the plane cards if
  this phone has none or they are a week old; never as the game starts ("Planechase (et-29)").
- After a deck is chosen, everything closes. (The next seat used to open by itself; Norman found closing it disruptive.)
- Drag a tile onto another to swap seats. Choosing someone who is already seated swaps too.
- **Every seat needs a player and a deck before the game can start** (changed 2026-12-15), because a saved game is final. Someone new or a new deck is
  added right there. The mockup still allows empty seats.
- A new deck can have a second commander, since commander damage counts for each. The mockup still asks with a tick box; the app asks
  for the name, and whose deck it is unless it belongs to whoever sits there.
- A button in the middle draws who goes first; it can also be set on a seat. Seats run clockwise, which is the turn order.
- **Last table** brings back the players, seats and decks of the previous game.

Agreed later
- After a game the app returns here, because people often switch decks.
- Whoever picks the first player also decides the direction, clockwise or not, shown by an arrow to the second player.
- The phone's owner sets the type of game, then puts the phone down and the players choose their decks one by one.
- The lists for a seat (player, deck, seat) face the player who sits there. Typing a name happens upright, like the keyboard.
- After a game everyone is still seated with their deck, marked "same as last game" (since tx-1 a small clock-arrow icon with that spoken name). Only who goes first is open again.
- **Clear table** is always there and empties the seats; **Last table** then brings them back, so it doesn't ask first.
- The arrow lies between the first and second player; a tap reverses the direction. Every tile shows its place in the order.

### Built in step 5c

Decided while building the start screen, 2026-12-15. The rest of the screen is as above.
- A phone that is in no group yet doesn't show the table: "No group yet", with a button that opens Settings (Norman's answer; shortened in tx-1).
- (Until 5f only Free-for-all with 3 or 4 players could be set up; see "Built in step 5f".)
- The decks to choose from are the player's own, then "Borrow"; a deck that is already seated elsewhere is greyed out. There is no "Choose later".
- A new player must have a name that isn't in the group yet; if it is, the app says so.
- The screen opens with the table of the latest game that started, marked "same as last game" (an icon since tx-1). **Clear table** empties its seats and **Last table** brings them back. Clear table keeps the type of game, the number of players, the starting life and Planechase (et-16, Norman, 2026-12-17; before, it took Settings' table: `cleared` in `start.ts`).
- Choosing who goes first and the direction here is the same as choosing at the table: the game starts with those entries, so the table doesn't ask again. Without a choice the table asks, as before.

### Built in step 5d

Decided while building the player window, 2026-12-16. The rest is as in "Player window" above and `mockups/player-window.js`.
- The small field on a tile is the button that opens the window. Monarch, initiative, ascend and tax stand left of it, energy, experience, treasure and rad right of it (`Marks.svelte`).
- Every number follows one rule: a tap adds, holding opens the correction (once, not again and again), and in the correction a tap changes by one (tax by 2), holding
  by five. Quick taps on the same number are one change for Undo, for every number and not only life.
- "Out?" is asked inside the window too, replacing what it shows; "Still in" goes back to where it was. K.O. offers the limits that were reached, then gave up, empty library, card effect and other; every
  choice closes the window.
- Partners are named by their first name ("Thrasios"); with one commander the player's name stands there.
- Counters, markers, ascend and day or night are timeline entries, so undo and reload treat them like everything else; they are left out when the game is saved (see "Games" in [data-and-sync.md](data-and-sync.md#games)).
- **I win** came with 5e (see below). Two-Headed Giant's shared poison came with 5f.
- A finger that went down inside a window and slides off beside it no longer closes it; only a tap beside it does (`src/ui/Overlay.svelte`).
- A keyboard can add with Enter but can't hold, so it can't open the correction. Not solved.

### Built in step 5e

Decided while building the end of the game, 2026-12-16. The rest is as in "End of game" and "Gravestones" above and `mockups/end-game.js`.
- The game ends by itself after the change that leaves one player in (unless that player is being asked "Out?"), and as a draw if nobody is left. The draw is everyone who went out since the turn was last ended with the big button, because a board wipe is tapped one player at a time (`wonBy` in `src/core/ending.ts`). Rare case: if the last player answers "Out" only after the turn was ended, they alone come out as the winner; "Change result" puts it right.
- "I win" sits in the player window next to K.O., with a confirmation (with partners too: they share one Tax cell, et-36). The menu has "End game": who won, or a draw for everyone still in.
- The end screen replaces the table and is kept with the running game, so a reload on it loses nothing. "Back to game" takes the ending back, and the latest change too if the table ended the game by itself. **Done** saves the game once, however often it is tapped; if saving fails the screen says so and nothing is lost.
- The winning move's type is filled in by itself from the last knock-out (poison, commander damage, empty library, gave up); otherwise empty.
- Facts: length, turns (corrected here), longest turn (from one minute), biggest hit (from 5 life, in one change) and the commander that dealt the most damage. Only what there is to tell.
- The end screen takes no taps for its first 0.4 seconds, so the tap that ended the game can't land on it.
- Gravestones use placeholder lines in `src/features/battlefield/gravestone.ts` until the real ones (`mockups/gravestone-texts.md`) exist. The line depends on the game's start time, the seat and the turn, so it stays the same during the game.
- **Settings** (2026-12-16), kept per phone and never shared (`src/db/preferences.ts`, `localStorage`). Battlefield: starting life (default 40), number of players (3 or 4 then, 3 to 6 now), start on the last table (on),
  warning colours (on) and game timer (off). Display: reduce motion. Warning colours switch off the border and the coloured numbers together; the limits (life below 15, poison above 6,
  commander damage 12 or more) stay as they are. The life limit doesn't follow the starting life: in a 20-life game it lights up after 6 points lost, in a 40-life game after 26. Reduce motion sets `data-reduce-motion` on the page, as the phone's own setting does too; with it there is no transition or animation at all (`src/app.css`, since 2026-12-16: before, every change still ran for 0.01 ms, so AMOLED's wander could measure the old place). Game type came with 5f (below); still to come: turn order balance (5f), commander art, OLED mode and the home screen (5g).
- **When a changed default applies** (et-9, Norman, 2026-12-17): to the next new table, with no reload. A table with someone seated keeps its players and life; an empty table and the start screen after a game (an empty table when "Start on the last table" is off) take the current Settings at once. "Clear table" only empties the seats and keeps the table's type, players, life and Planechase (et-16). That was already so (`freshFrom(prefs)` in `Start.svelte` reads Settings whenever it makes a table); `e2e/settings.spec.ts` keeps it.
- The game timer shows the time since the game started as a line on the big button, once someone has been chosen to start. It runs from `startedAt`, so a reload doesn't reset it.
- Haptics are gone: the phone doesn't vibrate (Norman, 2026-12-16), and there is no setting. The screen stays on while a game runs, also without a setting.
- (Until 5f the game was saved with turn order balance off, and only 3 and 4 players could be started.)

### Built in step 5f

Decided while building 2, 5 and 6 players, Duel, turn order balance and Two-Headed Giant, 2026-12-16.
- **Type of game** is a button with a list (`Sheets.svelte`); the numbers 2 to 6 are always there. Two players are a Duel, and a Duel with more is a Free-for-all (`typeFor` in `src/core/game-types.ts`). The type is kept with "Last table".
- **Starting life** follows the type (40 for both so far) unless somebody chose their own: a life chosen by hand stays through any change of type and back, also when it is another type's usual life (a-4, 2026-12-16). Choosing the type's usual life is no own choice. Typed, it is kept whole and from 1 to 999: 0 and less become 1, nothing typed keeps the life it had. Settings keeps 40 as "the usual life of the type", so a type with another life starts with its own.
- **Duel layout:** one player at the top, turned to face down, and one at the bottom, both as wide as the table; the strip lies across the middle. Two tiles side by side were too narrow for life, name and the small field (the number disappeared on a 360 px phone). The window and the menu turn to either side (`top` in `src/features/battlefield/table-layout.ts`). There is no arrow: two players have no direction.
- **5 players:** the player at the short end gets a full row like the others (the mockup's three-quarter row cut the number off behind the small field, which is three rows deep there). With 3 the row stays shorter.
- **5 and 6 players have the slim atlas device** (`slimDevice` in `table-layout.ts`, no setting), from `mockups/slim-device.js`. The big button is an upright bar on the line
  between the left and the right tiles: the middle row plus 6 px into the rows above and below, in CSS (`slim-table.css`), since both numbers have three rows of the same height.
  The menu button stands above it. Its text faces a player on the long sides along the bar, and stands upright for the player at the short end and before anyone starts. Faint arcs
  travel round the bar (not with Reduce motion) and a bright arc slides to whoever's turn it is (`SlimDevice.svelte`, `slim-outline.ts`). All of these lines are painted behind the
  names and everything else on the tiles (Norman, 2026-12-16): they keep the mockup's size and pass under the names instead of moving in. Scry and mana take the corner away from
  the column where it only touches one end of a tile. 2, 3 and 4 players and Two-Headed Giant keep the round button.
- **Settings** has "Type of game"; "Players" shows for a Free-for-all only (3 to 6). A Duel has 2.
- **Turn order balance** (the rule is in the next section) is a setting, off at first, in Settings and at the bottom of the type list ("House rule, kept for the next games"). It is chosen when a game starts and saved with it (`turnOrderBalance`); switching it later doesn't change a game that runs. Only a Free-for-all has it (`hasBalance`). The start screen says what each seat gets in its place pill ("3rd · scry 1", "4th · 1 mana"). Changed on 2026-12-16: Norman's table, and the game keeps the rule it started with; see "Turn order balance".
- **At the table** (`bonusesLeft` in `src/core/turn-order.ts`): once somebody was chosen to go first, the 3rd player has a "Scry 1" button in a top corner of their tile, and the last player (from 4 players) a mana button. The scry is there for the first round and goes when it is tapped or when that player's first turn has ended; it lights up on their own turn. The mana stays until it is tapped. Both are entries in the timeline (`scry`, `bonus-mana`), so Undo and a reload treat them like everything else, and a finished game keeps them. Someone who is out has neither.
- The corner is the one away from the big button (`strip-left` and `strip-right` in `table.css`); on short tiles the scry loses its word and the − and + step down. On the left and right tiles of 5 and 6 players the scry is its eye only, at every size,
  since the life total grows with the tile and the word reached into it (2026-12-16; its label still says "scry 1"). `e2e/table-fit.spec.ts` tries every first player and both directions at 3 to 6 players.
- **Checked on a small phone:** `e2e/table-fit.spec.ts` goes through 2 to 6 players at 360×620, 360×640, 375×667, 390×800 and 412×915 and checks that every name, number, small field and sign is inside its tile and is covered by neither the big button nor the menu button, and that gravestones, the window and the menu stay on the screen.
- **Two-Headed Giant** (`teams` in `src/core/table.ts`): always 4 players and 60 life, so the count buttons other than 4 are greyed out; choosing it makes the table 4 seats and choosing another type brings the usual number of players back. The teams are the two columns, seats 0 and 3 on the left and 1 and 2 on the right (`teamSides` in `table-layout.ts`); they are saved as `side` (teammates have the same side) and the game's `winners` are sides. The start screen calls them "Team A" and "Team B"; the "1st" pill (before tx-1 "goes first") lights both teammates and there is no direction.
- **At the table:** teammates share life, poison (limit 15) and the question "Out?"; either can tap, and the answer is for both. Commander damage is counted per player, on the player that took it, but the life it takes is the team's; a teammate is not an opponent, so there is no commander damage from them (the window shows "same team" and the shared life). The turn is the team's: both tiles light up and "End turn" passes to the other team, counting a turn when the first team is up again. A knock-out is a team's knock-out, and the team that is out loses together. The small field shows "team" for the teammate's place.
- **End:** when one team is left, both players win; the player window has "We win" for the team, and the end screen shows places per team ("Player 1 + Player 4"), with "Change result" choosing teams. A draw is every player whose team went out since the turn was last ended. The ranking already counts two sides with a whole win for both winners.
- `e2e/two-headed-giant.spec.ts` plays it through; `table-fit.spec.ts` has the teams at the five phone sizes.

### Built in step 5g, part 1

Decided while building the atlas device as home, 2026-12-16. The rest is as in "New look, atlas as home, AMOLED mode" above and `mockups/3-atlas.html`.
- **Home** is the atlas device (`src/ui/Home.svelte`; the rings are `src/ui/Device.svelte`, also used by the way back and the table; the core is `src/ui/HomeCore.svelte`): "Deck Atlas" at the
  top, Battlefield at the core, Atlas, Settings and Chronicle as portals at 0°, 120° and 240°. The app opens at home, unless a game runs: then on its table.
- **The last game** (Norman, 2026-12-16), at the bottom as in the mockup: "Last game, Friday" small, over "Wren won with Krenko" (the deck's short
  name, else its commander); a team "Wren and Isolde won with Krenko and Edgar"; a draw "Draw between Wren and Tobin". The day is "today",
  "yesterday", the weekday within the last week, else the date ("4 November", with the year when it isn't this one), by the phone's calendar.
  A tap opens Chronicle, as in the mockup. Without a group or before the first game the line isn't there. It fades with the header while the
  window for a new game is open. The words are `lastGame` and `whenPlayed` in `src/core/last-game.ts`; `App.svelte` reads `readLastGame`
  (`src/db/last-game.ts`) and gives `Home.svelte` the line.
- **The group's name** under "Deck Atlas" is still left out: the app keeps no name for a group (only its key), so there is nothing to show.
  Giving a group a name is a change to the shared data and waits for Norman: who enters it, when, and who may change it.
- **Areas** fill the screen. Moving between them is a 0.14-second fade, none with Reduce motion and none with the tab bar (as in the mockup).
  Battlefield is only hidden while another area shows, so a half-filled start table survives a look elsewhere.
- **The way back** (`src/ui/WayBack.svelte`): 96 px, about half of it visible at the bottom edge; every area keeps 48 px free at the bottom, so it
  covers nothing. A tap goes home. Holding it for 0.26 seconds, or moving the finger 14 px up or 20 px sideways, opens the fan; only the direction
  from the device's middle counts, from 74 px away, and letting go goes straight to that area. Letting go without pointing anywhere changes nothing.
  Battlefield in the fan goes straight to the table, without the window. Only the first finger counts: other fingers on the screen, or on the device,
  change nothing. Hidden at home, while the window for a new game is open and during a game.
- **The window for a new game** (`NewGame.svelte`): the core opens it on top of the atlas. The device moves up, the portals draw back and a light shows
  each seat where it is at the table (`seatLights` in `table-layout.ts`; with Two-Headed Giant the left team was grey, all blue since et-22). It holds the type of game, the
  number of players (2 to 6, greyed out as before where the type doesn't allow them) and turn order balance, a switch that is kept for the next games
  and works only for a Free-for-all. Every choice changes the start table at once (`StartSetup` shares it between the window and the start screen).
  "Enter" (et-44; "To the table" before) goes there; "Back" goes home, or back to the table if the window was opened from there. Without a group, or before the start screen
  has loaded, the core goes straight to Battlefield.
- **The start screen** no longer has the type list and the row of numbers. Its first button shows the type and the number of players
  ("Free-for-all, 4 players") and opens the window; Planechase and the starting life stand beside it in the same row.
- **The device behind the round button** (2 to 4 players and Two-Headed Giant; 5 and 6 keep the slim one): the rings at half strength, 2.3 times
  the button, turning once in 80 seconds, and a bright arc outside them that turns the short way to the middle of the tile whose turn it is (both
  tiles of a team). Hidden while nobody has been chosen. **The big button is the device's core:** 56% of `min(60vw, 33vh, 280px)` for every number
  of players, also the duel (it was 112 px, 100 px in a duel, less on short screens), so 115 px on a 360×640 phone and 138 px on a 412×915 one;
  `e2e/table-fit.spec.ts` passes at all five sizes. AMOLED mode hides the rings and the arc (part 2).
- **Settings, Display:** "Home screen", Atlas or "Bar with 4 tabs", Atlas by default; per phone, never shared (`home` in `src/core/preferences.ts`).
  With the bar there is no home: the app opens on Battlefield as before. The window for a new game still opens over the atlas from the start
  screen's first button, without the bar, and its Back returns to the table.
- **Back:** home is the atlas device (with the bar, Battlefield), and a running game as before. From Atlas, Chronicle and Settings back goes home;
  from the start table to the window, and from the window home, or to the table if it was opened from there.
- A QR code's join link still opens Settings with the key filled in.
- Tests: `e2e/home.spec.ts` (each area by tap, press and slide, also with other fingers down, the window, no group, hidden during a game),
  `e2e/tabs.spec.ts` (the bar) and `e2e/back-button.spec.ts` (every level). The helper `openTab` in `e2e/phones.ts` goes through the device, so the
  whole suite runs with it; only `tabs.spec.ts` switches the bar on.

### Built in step 5g, part 2

Decided while building the OLED question and AMOLED mode, 2026-12-16. The rest is as in "New look, atlas as home, AMOLED mode" above and
`mockups/looks.css`, `table-looks.js`.
- **The question** (`src/features/settings/OledQuestion.svelte`): a window at first start, over whatever the app opens on, with the mockup's words;
  "Yes, or not sure" first. Closing it without an answer (beside it, Escape, back) counts as that first answer. It is never shown while a game runs (then
  it comes once the game is over) and not when a QR code's link opened the app (then at the next start). Until it is answered AMOLED mode is on.
- **Settings, Display:** "OLED screen", Yes or No, with a line that says what it does. Per phone, never shared (`oled` in `src/core/preferences.ts`:
  null until answered; `amoledMode` is on unless it is false). `App.svelte` sets `data-amoled` on the page, as it does for Reduce motion.
- **The names since et-20 (Norman, 2026-12-17):** what players see is **Burn-in protection**, a switch on Display with a "?" ("On OLED screens,
  which most newer phones have, pixels that stay lit for a long time can leave a lasting shadow: burn-in. With this on, the game table turns
  black, shows less, and its numbers move slightly."). The question at first start is "Protect this screen from burn-in?", its answers
  "Yes, or not sure" and "No" as before. While it is on, the switch "Commander art" is greyed out and off, with the line "Turn off burn-in
  protection to show art." under it. Inside the code it stays AMOLED mode and the stored `oled`; no data changed.
- **Black:** in AMOLED mode the whole app's background is `#000`, and so are the tiles, the player window, the menu and the end screen; their
  buttons are a very dark grey (`#1b1b1d`). Everything is in `src/features/battlefield/amoled.css`.
- **What is hidden** (back for 5 seconds after a touch on the tile: `Lights` in `lights.svelte.ts`): − and +, the zeros, "me" and "team" and the
  cell backgrounds of the small field (three dots when it shows nothing at all), the names of waiting players, the epitaph and "Back in" of a
  gravestone, whose stone loses its grey. Whoever's turn it is has their name in blue, since the light of the big button and the device behind it
  (rings and arc) are gone. The slim device of 5 and 6 players stays as in the mockup: its lines are faint and move, and its bright arc moves with the turn.
- **The big button** is only its blue words, which work on the first tap and bring the menu button back for 5 seconds (since fb-6 the blue orb, its ring, the mark and its light too, while the controls are awake, see below). The menu button is hidden; a tap
  where it is only brings it back, the next one opens the menu.
- **Warnings:** a change of the worst warning (its kind or how close it is) or of being out lights the border for 5 seconds; after that the life
  total keeps the warning's colour (red, green or yellow), also when the border is lit.
- **Wandering** (`src/features/battlefield/wander.ts`): every 2 seconds, as long as no finger is on the table, a clock moves on by 2 seconds and
  everything is placed for it: half a pixel a second sideways, slower up and down by the golden ratio, back and forth at a steady speed. The clock starts
  from the time of day, so each game starts somewhere else. The life total goes over its whole room, between the name and the small field, clear of
  the round button's corner (its radius and 4 px) and of scry, mana and counters beside it; the name goes along the top edge and the small field along
  the bottom edge (only 3 px either way when counters stand beside it); the gravestone 8 px and 4 px either way; the words on the big button 18 px
  either way, less where the slim bar has no room. The halves for life, the big button and the menu button never move; the small field, which is a
  button too, moves with what it shows, as in the mockup. Everything is measured first and moved afterwards (`translate`, which needs no new layout).
- **The sum of quick taps** stands beside the number, on the side with more room, and catches no taps: a tap there counts for the half under it.
- **AMOLED mode off:** nothing moves and nothing is hidden, as before.
- Tests: `e2e/amoled.spec.ts` asks the question (Yes, No, closing it, a QR link, a game that runs), switches it in Settings, and checks the table in
  AMOLED mode: nothing overlaps or lies under a button over 20 minutes of wandering, quiet and busy, at the five phone sizes of
  `table-fit.spec.ts`, for 2 to 6 players and Two-Headed Giant (the checks are shared in `e2e/fit.ts`); a step is at most a pixel or two, nothing
  moves while a finger is down and the tap areas stay; the "+1" catches no taps; several fingers at once; what is hidden comes back for 5 seconds;
  warnings; gravestones, the player window and the end screen; and AMOLED mode off. Every other e2e test answers "No" before it starts
  (`storageState` in `playwright.config.ts`; the app in a subfolder, at another address, answers it in `pwa.spec.ts`), so they see the table as before.
- **Burn-in in the real app:** `npm run build && node tools/measure-burn-in.mjs [folder for pictures]`, the mockup's simulated game, with the
  game written as the app keeps it and the page loaded at each minute's time. The numbers are in the table under "New look, atlas as home, AMOLED mode".

### Built in step 5g, part 3

Decided while building commander art on the tiles, 2026-12-16. The rest is as in "Look" above.
- **Settings, Display:** "Commander art", a switch, off by default; per phone, never shared (`commanderArt` in `src/core/preferences.ts`). The line
  beside it says that it shows nothing with an OLED screen. `showsArt` is the switch and not AMOLED mode; in AMOLED mode Scryfall isn't even asked.
- **The lookup** (`src/ui/card-art.ts`, `lookUpArt`, also for step 6f): Scryfall's `/cards/collection`, one request for all of a table's commanders
  (up to 75 names), by the deck's full commander names. A card answers to its full name and to each face's name; a card with two faces shows its front.
  What it finds (the art crop's address and the artist) is kept in this phone's `localStorage` (`deck-atlas-card-art`), so the same commanders are
  never asked for twice; nothing of it is stored with the deck or shared. A name Scryfall doesn't know is asked for again only after the app starts anew.
  Only pictures from `https://cards.scryfall.io` are taken. Offline (the phone says so) nothing is asked; a failed or slow request (8 seconds) leaves
  the tiles plain and is tried again with the next table, or as soon as the phone is back online during a game.
  For that the game now keeps the commanders' full names (`commanderNamesOf`); partners are still labelled by first name (`firstNameOf`).
- **The pictures** stay in the browser's own cache (Scryfall lets it keep them for a year). The service worker keeps only the app's own files, as
  before: no second cache to look after, and offline the tile is simply plain. A picture shows once it has loaded (a 0.4-second fade, none with
  Reduce motion); one that can't load leaves its tile plain, or, with partners, the whole tile to the other one.
- **On the tile** (`Art.svelte`): behind everything, turned to face its player like the numbers, cut to fill the tile; two partners side by side,
  half each, as the player sees them. Darkened by 60% black as in the mockup (`2-game.html`), and the tile's text has a dark shadow, so that life
  and name stay readable on any picture. The light of the big button still falls on it. With 5 and 6 players the art lies on the tile's back,
  so the slim device's lines still pass over it. **Who is out** has a plain tile under the gravestone.
- **The artist** is on the tile itself (Norman, 2026-12-16; Scryfall's guidelines want the artist on the same screen as the picture): a tiny,
  faint line, "Art by …", both artists with partners ("Art by A & B"), turned to face its player like the picture. The tile's edge itself holds
  the small field, so the line stands just above it, in the middle (inside the field's button in `Tile.svelte`, but outside its box and catching
  no taps: a tap there counts for the half of the tile under it). It is never wider than the room between − and +, and a name that doesn't fit
  ends in "…". It shows only for pictures that have loaded (`shownArt` in `Art.svelte`), so a plain tile names nobody, and with 5 and 6 players,
  whose art lies on the tile's back, it is on the tile all the same. `e2e/table-fit.spec.ts` now runs with art and checks that the line covers
  no life, name, small field, − or +, scry or mana, and lies under no button in the middle, at all its sizes for 2 to 6 players and
  Two-Headed Giant. The longer credit stays in the player's window, under its name: "Art by … from Scryfall. ™ & © Wizards
  of the Coast".
- Tests: `src/ui/card-art.test.ts` (without network) and `e2e/art.spec.ts` with Scryfall faked (`e2e/table-art.ts`, shared with
  `table-fit.spec.ts`): off by default and nothing asked, the switch, one request for the table and none after a reload, the artist in the window
  and on the tile, partners half each, out, 6 players, several fingers at once (also one on the artist's line), offline and back online, a
  picture that can't load, and AMOLED mode.

### Table fixes from Norman's feedback, 2026-12-16

Found on the phone and decided with Norman; built the same day.
- **The big button is in the middle.** With 2, 3 and 4 players it stood 23.5 px right of the middle, at every screen size, with and without a
  home indicator: the menu button was in the same row and the row was centred, while the rings behind it were centred on the strip. The menu now
  stands left of the big button outside that row (`table.css`), so the big button and its rings are in the middle across, on the line where the
  first row of tiles meets the next. With 3 players that line is lower than the middle of the screen, where the three tiles meet, as before; with
  5 and 6 the bar was already in the middle. With a home indicator (and a status bar) the table keeps clear of both, so the button is in the
  middle of the table, a few pixels from the middle of the screen. The menu now reaches about 20 px into the tile below with 2 and 3 players, so
  scry and mana there stand 18 px lower. `e2e/fit.ts` checks the place of the button and its rings for every table it measures (`table-fit.spec.ts`,
  `amoled.spec.ts`), also with a home indicator made by hand.
- **The player window is a card in the middle with room round it:** at least 20 px across the phone and 48 px along it (`player-window.css`), so
  the table shows dimmed round it. A finger that goes down and lifts in that room closes it and does nothing else: `Overlay.svelte` closes on that
  finger's lift, not on the browser's click, which went missing while another finger was down, and swallows the click that follows, so nothing
  under the window gets it. This holds for every window that uses `Overlay.svelte`. The X and the back button close it as before.
  `table-fit.spec.ts` opens it for a seat on every side, for 2 to 6 players and Two-Headed Giant at every size, with the whole window, a
  correction and the K.O. question: room all round, everything inside, no button smaller than 40 px or on another; `player-window.spec.ts` taps
  the room over a tile's − and + with one finger and while another is on the window.
- **Holding − or + counts 5 a step, slowly:** the first step after 0.5 s, then one every 0.6 s (about 8 life a second; it was 5 every 0.15 s,
  33 a second). A tap is still 1. The same for the large − and + of a correction in the player window. Both numbers are `COUNT_HOLD` in
  `src/ui/press.ts`, for Norman to judge on the phone. Opening a correction by holding a number, and the deck style's − and + in Atlas, keep
  `QUICK_HOLD` (0.45 s, then every 0.15 s). `press.test.ts` and `touch.spec.ts` check the pace, also with a finger held on one tile while
  others tap.
- **Home's line about the last game** reads its query only while home is shown (`App.svelte`), not during a game or in another area
  (`docs/scaling-review.md`, finding 1).

## Turn order balance

Agreed (the rule changed with Norman on 2026-12-16; until then the 3rd player scried 1 and the last one, from 4 players, had the mana)
- A house rule, as a setting called "Turn order balance", from Norman's table (by place in the turn order):

  | Seat (turn position) | 3 players | 4 players | 5 players | 6 players |
  |---|---|---|---|---|
  | 1st | malus* | malus* | malus* | malus* |
  | 2nd | scry 1 | – | – | – |
  | 3rd | mana | scry 2 | scry 1 | – |
  | 4th | | mana | scry 2 | scry 1 |
  | 5th | | | mana | scry 2 |
  | 6th | | | | mana |

  \* Draws 7, plays turn 1, draws the extra card after turn 1 ends. A house rule (in multiplayer Commander nobody skips the first draw).
- **mana** is the emblem: one mana of any colour, once per game, a button in a corner of the tile that a tap uses up. Not a Treasure token.
- **Scry 1 / scry 2:** on that player's first turn a button that lights up on their turn and goes when tapped or when that turn ends. It shows the number.
- **The malus** shows only in the Settings table, not at the table and not on the start screen.
- The switch is under the type of game and is kept for the next games. Only for a mode with rows in the table (Free-for-all, 3 to 6). Both can be undone.
- If nobody was chosen to go first, the table asks: "starts" on every tile, then "second" on both neighbours.
- **Settings:** beside the switch, the "?" "How turn order balance works" opens the table and the footnote, one table per mode that has balance (a fold under the switch until tx-1).

### Built: turn order balance from one table, game modes as data (2026-12-16)

Decided while building (work package fb-2, with `docs/scaling-review.md` findings 2, 3, 4, 5 and 7):
- **One list of modes**, `MODES` in `src/core/game-types.ts`: label, whether it is built (can be started, its games are read), player counts, whether another
  number of players switches mode (`countPicksMode`: 2 players are a Duel, more a Free-for-all; Two-Headed Giant greys the others out), starting life,
  teams (none, the two long sides, one against the rest) and what they share, poison limit, commander damage (per player, team total, off; the first is the
  default, more make it a setting), first-draw skip, who goes first, and the turn order balance rows per player count. Every field is required, so a mode with
  one missing doesn't build. Free-for-all, Duel and Two-Headed Giant are built; Archenemy, Emperor and Star are listed with their rules from
  `docs/game-modes-research.md` and can't be started. Nothing outside the list compares mode names; the start screen, the window for a new game, the lights
  round the device, Settings, saving and the upgrade of an old running game all ask it. The first-draw skip, who goes first and what a team shares are data only
  until a mode needs them; a mode with teams that don't share life (Archenemy, Emperor) brings its table code.
- **The table is data**: per player count, one cell per seat (a bonus or nothing), by place in the turn order. The kinds of bonus are `BONUSES` in
  `src/core/turn-order.ts` with their words ("scry 2", "1 mana"), the timeline entry that uses them up (`scry`, `bonus-mana`, none for the malus), whether
  they last only for the first turn, and a footnote. The start screen's pills, the buttons on the tiles, the menu's list of changes and the Settings table all
  read these; the same shape can take the group's own table later (BACKLOG).
- **A game keeps its rules.** When it starts, `setupFor` copies what it needs from the list into the running game's setup: the row of the table (by place in
  the turn order, since who goes first is often chosen at the table, after the start), the poison limit and how commander damage counts. `src/core/table.ts`
  reads only the setup, never the list. The finished game stores the row as `bonuses` and `commanderDamage`, besides `turnOrderBalance`. What a seat used is
  kept per seat, so at 5 and 6 players the first scry no longer hides the second.
- **Two-Headed Giant's variants are Settings:** starting life (60) and commander damage (**team total**, per player as the other choice). With the team
  total both teammates hold what each commander dealt either of them, and 21 from one commander is lethal for the team; the player window says "Commander
  damage from … to the team". A game keeps the variant it started with.
- **Settings follows the type of game:** the rows under "Type of game" (players, starting life, commander damage) are about that mode. Starting life is kept
  per mode (it was one number for all, 40 meaning each mode's own; a phone's old number stays for the modes with 40).
- The window for a new game says what the switch gives at this table ("3rd scry 2 · 4th 1 mana"; "House rule:" moved into its "?" in tx-1).
- `e2e/table-fit.spec.ts` tries every first player and both directions at 3 to 6 players with the new table (scry 2 is wider than scry 1).

### Built: table rules from the architecture pass (2026-12-16)

Norman's decisions on the findings of the architecture pass, built in work package a-2:
- **The number of turns is the turn in which the game ended.** Going out on one's own turn passes the turn on only while more than one side is left
  (`apply` in `src/core/table.ts`); before, the last player in turn order who went out on their own turn counted a turn that nobody played. A draw that the
  table found ended in the turn its first player went out (`endedIn` in `src/core/ending.ts`): a board wipe is tapped one player at a time, and if the
  player whose turn it is is tapped first, the turn passes in between. Tested with a duel, 4 players and Two-Headed Giant (`table.test.ts`, `ending.test.ts`).
- **Life gained from below 0, then commander damage corrected:** as if the damage had never been dealt. At 3 life, 5 commander damage (−2, shown 0), +1
  by hand (1, counting up from 0), the 5 corrected away gives **4**, not 6. The seat keeps what a gain forgave below 0 (`forgiven`), and a correction gives
  back that much less. The orders are tested: the correction in parts, before the gain, after a loss by hand, after more damage, after a second gain, and
  another commander's damage corrected first.
- **Out on their own turn, then a draw in the next turn:** the code stays as it was. Whoever went out on their own turn draws with those who go out in the
  turn their going out passed to, as long as nobody ended a turn with the big button in between: the table can't tell it from a board wipe tapped one player
  at a time, whose player was tapped first, and that is the commoner case. "Change result" on the end screen puts the rarer one right.
- **The app open twice on one phone** (the installed app and a browser tab share their storage): a window whose running game another window changed takes it
  over as it is there, and lets it go once it was saved or discarded there (`watchRunningGame` in `src/db/running-game.ts`, the browser's `storage` event,
  which only the other windows get). So a game is saved once, and neither window writes over the other's changes. `e2e/two-windows.spec.ts` plays with
  two pages of one browser. Browsers hold the event for a window frozen in the background until it wakes; Norman tries that on the Fairphone.
- **The screen stays on** from the start of a game to its end; the lock is no longer let go and asked for again on every change (`Battlefield.svelte`).
- "Out?" again after more commander damage, with life to spare, has its test; a second commander found only from its tax already had one
  (`game-types.test.ts`).

### Built: Norman's morning answers (fb-5, 2026-12-17)

- **Type orbs fade riding along with the device** (et-6, Norman 2026-12-17; first they flew back into the device in 0.5 s, which was too
  slow and read as "three orbs vanish and then appear again"). When the window for a new game closes and home stays (its Back, or the way
  back), the type orbs fade out and shrink a little (to 80 %) in 0.2 s, ease-out, all at once, while the device slides back down and the
  portals come out as before. They stay on the device as it moves, so they never hang in the air behind it or cross the portals. A Svelte
  out transition (`fadeAway` in `TypeOrbs.svelte`) keeps them 0.2 s; the style fades them while their group is inert, which Svelte sets
  on leaving and takes away if the window opens again before they are gone. Inert, they take no taps, so taps go to the portals at once.
  Going to the table, or closing the window opened from the table (or with the tab bar), takes them away at once, since home goes too.
  Nothing moves with Reduce motion. Tested in `e2e/home.spec.ts`, watched in the page from before the press.
- **Planechase stays as set on the start screen**, see "Built (fb-3)" above: the table's orb no longer switches it.

### Landscape (et-7)

From the emulator test (2026-12-17, home-1 and home-2; Norman: a phone on the table often lies sideways). Sideways means landscape and at most
560 px high (`SIDEWAYS` in `src/ui/fit-map.ts`; the styles of `Home.svelte` and `NewGame.svelte` repeat the query). Portrait is unchanged, and so
is the table, which already handled landscape.
- **Home** puts the title (with the group's name), the device and the last game side by side, the device in the middle. Atlas stays at the
  top; Chronicle and Settings stand beside the device (100° from the top instead of 120°), so the device can be half the height
  (`min(50dvh, 280px)`, 152 px on a page 304 px high) and "Battlefield" still fits in its core. The orbs keep their 72 px. It fits down to
  about 300 px high.
- **The window for a new game** stands right of the way back (56 px clear of the middle), in the middle of the height; the device with its
  type orbs moves left of the way back and keeps the whole height, shrinking only as far as needed (`fitMap`). The type orbs are 50 px at
  300 to 304 px high (the chosen one 66), 60 to 62 px at 390 to 412.
- Tested in `e2e/landscape.spec.ts` at 863×304, 640×300, 844×390 and 915×412 with the wide font of CI: nothing on home overlaps or is cut
  off and every portal opens its area; the type orbs are at least 48 px, clear of the window and the way back, and each can be chosen;
  back to portrait the window is below the device again.

### Portals evenly round the device (et-10)

Norman, 2026-12-17: standing, Atlas, Settings and Chronicle stand evenly round the device, at 0°, 120° and 240° (`--a1` in `Home.svelte`,
`LOWEST` in `src/ui/orbs.ts`; before 140°, which put the two lower ones closer to each other than to Atlas). 120° fits everywhere, so no other
angle was needed. Sideways keeps its 100° (et-7).
- **Fits by construction.** The device on home no longer takes `min(60vw, 33vh, 280px)` but the size the whole group leaves room for, at the
  angle: `.middle` (between the title and the last game) is a size container, and `--d` is the largest device whose ring fits it across
  (the side portals with names up to 88 px wide, 8 px from the screen's edge) and down (the orbs, a 24 px name above Atlas and below the
  others), between 150 and 280 px. The orbs keep their 72 px. At 120° the width decides on every phone: the side orbs stand 16 px from the
  edge, and the device is 180 px at 360 wide (before 211), 197 at 375, 214 at 390, 240 at 412 (before 247), 260 at 430. Below about 334 px
  wide it stays at 150 px and the names come closer to the edge.
- **"Battlefield" grows with the core** (`HomeCore.svelte`): 13% of the core, 13 to 16 px, instead of 13 px on screens up to 700 px high
  and 16 px above. With the old rule a 360 px wide phone taller than 700 px (many Androids) put 16 px into a 101 px core, which touched its
  rim. Sideways it stays 13 px up to a device of 178 px.
- **The types of game** still come out where the portals stand (3 at 0°, 120° and 240°); with more types they spread from −120° to 120°.
- **The table's End turn** keeps its size: `--d` and `--core` in `app.css` are now only the table's.
- Tested in `e2e/home.spec.ts` at the five phone sizes of `e2e/fit.ts` (360×620 to 412×915) with the wide font of CI: the portals at 0°,
  120° and 240° and 22 px clear of the device; title, group, portals, names and last game on the screen and apart, and clear of the round
  device; orbs at least 48 px; "Battlefield" inside the core's circle.

### Home's look from Norman's picks (et-22)

Norman, 2026-12-17 (evening), from the home-look mockup (et-21, et-25; removed 2026-12-18, git keeps it): S2, B3 slower with a vignette, F4, R4 + R1, Two-Headed Giant's
lights all blue, L2, and E3's shape everywhere with a settle per motion. Built as picked; the mockup's pitfalls (its section 8) followed.
- **Layout (L2).** Settings at the top, Chronicle left, Atlas right (under a right thumb), upright and sideways (`PORTALS` in `Home.svelte`).
  The way back's fan in the same order from the left: Chronicle, Settings, Battlefield, Atlas (`FANNED` in `WayBack.svelte`). The fan has
  four places and no middle, so Settings (home's top) and Battlefield (home's core) share the two middle ones; decided while building:
  Settings left of Battlefield, so the two places a thumb goes most, Battlefield and Atlas, lie side by side on the right. Easy to swap.
- **Sockets (S2)** (`Sockets.svelte`): a beam from the device's rim to the middle of each place, ending in a filled 20 px socket in the
  beam's grey (#5b6069). Under the orbs and the seat lights (markup order: orbits, sockets, device with its seat sockets and lights, core, orbs; et-50), so an orb at rest
  hides its socket and a light's dark rim cuts a beam cleanly; `pointer-events: none`. They no longer fade while choosing: the places are a
  list of angles, the portals' or, while choosing, the type orbs' (`onPlaced` of `TypeOrbs.svelte`), keyed by angle, so a place both have
  keeps its beam (standing with three types: all three) and one only one of them has fades in or out in 0.3 s, never turns (sideways the
  portals stand at ±100°, the type orbs at ±120°; with four to six types the places differ too). The way back has its own socket under it
  (`WayBack.svelte`), wherever it shows; it peeks out while the orb flies in from its portal or peeks up.
- **Background (B3, slower, with a vignette)** (`HomeOrbits.svelte`): three dashed circles round the device, 2.1, 3 and 4.1 times its
  size, turning once in 10, 14 and 18 minutes, the middle one the other way, in faint blue (14 %). They live in the device's box (behind
  it, `z-index: -1` in an isolated `.map`), so they move and shrink with it while choosing and with Chrome's zoom; fit-map.ts doesn't
  measure them. Home itself is dark grey (#121418, also `--color-bg` there, so the seat lights' rims match) with a soft dark vignette in the
  corners (a radial gradient to 35 % black), and clips what reaches past the screen (`overflow: clip`, which scrolls nothing and still lets
  the credits' window cover the whole screen). Reduce motion: they stand still where they started (dashed circles look the same at any
  angle). Burn-in protection: home black, no vignette, the circles at 8 % and paused (not removed, so nothing jumps). Home only.
- **Cost** (Chromium, CPU slowed 4 times, 412 × 915 at 2.75, main thread's time a second at rest, measured with the home-look mockup's script): nothing
  turning 0.4 ms/s; home without the orbits 1.1; home with them 1.0. The orbits are compositor-only. Measuring this found that the small
  orbs' rings (`Orb.svelte`), turned by the `rotate` property, were redrawn on the main thread every frame (55 ms/s at rest, 85 with the
  orbits, 60 style passes a second); they now turn a box round the rings by `transform`, which the compositor does alone, on home and at
  the table. The rings' own transform stays free for the spins in flight and the way back's fan.
- **Title (F4)**: "Deck Atlas" on home only in STIX Two Math, 28 px, regular (`HomeTitle.svelte`; Norman, 2026-12-18; Philosopher Bold
  before), self-hosted in `public/fonts/` with its OFL text, cut down to Latin letters and punctuation (22 KB instead of 403 KB),
  credited in Settings › About (`src/ui/credits.ts`) and the README; no outside request. `font-display: swap`; until it has loaded a
  local serif scaled to the same width (Times New Roman or Liberation Serif at 105 %, Noto Serif at 93 %) on a fixed 34 px line, so
  nothing moves when it swaps.
- **Ring detail (R4 + R1)** (`Device.svelte`, in the turning ring, so the spin turns it too): a whitish groove (34 % white, 1.1 wide) at
  77.5 % of the radius, just inside the dark groove. Moved in from the mockup's 84.5 %, to stay clear of the seat lights. On the band
  outside the dark groove a star with hollow curved sides (Norman's sketch, et-47, picked from the device band mockup, V1; it replaced
  eight thick ticks): one thin line, tips at 96.5 %, dips at 81.5 %, the sides bowed in by a cube. 8 points until et-50, 6 since, with
  the seat sockets on its tips (below).
- **Two-Headed Giant's seat lights** all blue (`SeatLights.svelte`).
- **Credits** (`CreditsRoll.svelte`): ten taps on "Deck Atlas", each within 2 s of the one before, open a window where the credits roll up
  from below the screen to above it in 26 s at an even pace, like a film's end: the title, then each credit as what, name, by whom
  (forty-life, Scryfall, qr, STIX Two Math), not the notice or the licence. A tap, Back or the end closes it; taps in its first second don't
  (`GRACE`), so one tap too many of the ten fast ones doesn't close it at once (Norman, 2026-12-18). With Reduce motion a still list.
  The taps do nothing else (the title is no button; `touch-action: manipulation` so quick taps don't zoom).
- Tests: `e2e/home-look.spec.ts` (each orb on a socket at rest, choosing and sideways, the sockets staying; the way back's socket; the
  orbits turning, still with Reduce motion, paused and dim with burn-in protection; the font from the app itself; the credits), and in
  `e2e/home.spec.ts` the order of the portals and of the fan and the lights all blue.

#### Easing: E3 with a settle per motion (et-22)

Norman, after the easing mockup (`easing-where.html`, removed 2026-12-18): "E3 everywhere but we apply different bounce to different parts, so it feels more organic."
Every motion has E3's shape: a raised cosine that runs past the end by its overshoot at 80 % of the time and settles back on half a cosine.
The overshoot is one of four steps, 2, 4, 6 and 8 % (never less than 2, never more than 8, Norman), generated by `src/ui/settle.ts` as CSS
`linear()` with a point every 5 % (`--settle-2` to `--settle-8`, set on `<html>` at the start; `settle(n)` for animations in script). Where a
browser has no `linear()` (before Chrome 113 and Safari 17.2) the properties keep `app.css`'s `cubic-bezier(0.37, 0, 0.63, 1)`, the
plain raised cosine, and `settle()` gives that too: a `linear()` there would be invalid, and inside a custom property leave no transition at
all. `--spring` (`cubic-bezier(0.3, 1.5, 0.5, 1)`, 8 % past the end at full speed from the start) is gone. Durations unchanged.

**The rule.** A moving thing overshoots like a mass on a spring: more the more momentum it brings for its stiffness, so more the farther it
travels compared with its own size and the lighter it is.
- **8 %**: a small thing travelling far, more than twice its size, in plain sight.
- **6 %**: a small thing travelling as far, but coming out of nothing or going into something: the fade or the place it enters hides part
  of the swing, so one step less.
- **4 %**: a change in place or a short way: growing or shrinking, a press, less than its own size, rings turning on their spot. Presses
  stay quick (0.25 to 0.35 s), so they settle a little and fast.
- **2 %**: big or heavy things, whatever they do: the whole device, a window, the screen.
- In a staggered group every other item settles a step less, so the group doesn't move as one block.

| Motion | Where | Step |
|---|---|---|
| A portal's orb flying to the way back and home (~5 times its size) | `flight.ts` | 8 |
| The turn mark sweeping round End turn | `table.css` `.turnmark` | 8 |
| Portals drawing into the device and coming out again (they fade) | `ring-orb.css` translate | 6 |
| Type orbs coming out of the device | `TypeOrbs.svelte` come-out | 6, every other 4 |
| The fan's areas flying out of the way back | `WayBack.svelte` `.fan div` | 6, every other 4 |
| The chosen type orb into the core ("Enter"; it shrinks into it) | `TypeOrbs.svelte` `sendIn` | 6 |
| The chosen type orb growing to 1.32, its hub growing | `ring-orb.css` scale, `Orb.svelte` hub | 4 |
| An orb pressed (0.92) | `ring-orb.css` `.orb` | 4 |
| The way back pressed (6 px) and peeking up (60 px, less than its 96 px) | `WayBack.svelte` | 4 |
| A lit area in the fan (1.2) | `WayBack.svelte` `.fan span` | 4 |
| Turn order balance's knob | `NewGame.svelte` | 4 |
| A small orb's rings spinning in flight and into the core | `flight.ts`, `sendIn` | 4 |
| End turn's words turning to face a player | `table.css` `.label` | 4 |
| The device moving up and shrinking while choosing | `Home.svelte` `.map` | 2 |
| The device's rings spinning on (choosing, "Enter") | `Device.svelte` `spin` | 2 |
| The core pressed (0.96) | `HomeCore.svelte` | 2 |
| The window for a new game rising | `NewGame.svelte` rise | 2 |
| The start screen opening out of the core (past its end nothing shows) | `App.svelte` | 2 |
| Type orbs fading away where they are (et-6) | `TypeOrbs.svelte` fade-away | 2 |

Not motion, so not on the rule: fades of opacity alone and colour changes keep their plain curves; the credits roll at an even pace, as a
film's do. Changed with the curve: the device's spin and a small orb's spin no longer start at full speed and run out slowly, but start and
end at rest; the table's two springs (the turn mark, End turn's words) were their own `cubic-bezier(.3, 1.2, .5, 1)`, now on the rule.

### Seat lights J (et-50)

Norman, 2026-12-18, option J of `mockups/seat-lights.html` (A to I there are what it was chosen from; `seat-lights.js` has J's numbers).
Built as drawn; it replaces the lights at the seats' table angles (`AROUND` and `seatLights` in `table-layout.ts`, deleted).
- **Sockets** (`SeatLights.svelte`, in `Device.svelte`'s turning ring): six, one on each tip of the 6-point star, always there, also at
  rest: 30 px, a 6 px rim of home's grey, a dark cut-out (#07080a) with a faint edge (#343840). A light (blue, `--portal`) fills one.
- **Which light up**, from the top clockwise in the ring's own frame: 2 opposite, 3 a triangle, 4 a wide rectangle (top and bottom open),
  5 all but the bottom, 6 all. Balanced patterns: the lights no longer say where a seat is at the table. A light never moves; a new count
  only fades lights in or out in their sockets (0.25 s). Home gets the number of seats (`seats`), 0 when not choosing.
- **The rings.** At rest inner (arcs and studs) and outer ring (grooves, star, sockets) turn as one, once in 80 s by the clock. While
  choosing the inner ring turns the other way, 3 times as fast, eased over in 0.7 s (a raised cosine) as the window opens and back as it
  closes. It sits inside the outer ring and turns against it at 4 times the pace, once in 20 s: an endless CSS turn, paused at rest, and a
  0.7 s bend of 6.3° that takes back what full speed runs ahead of the eased start (and gives it again on the stop; the curve
  x + sin(πx)/π as `cubic-bezier(0.42, 0.84, 0.57, 1)`, within 0.03°). Only `transform`, so the compositor does it: main thread while
  choosing about 11 ms/s (Chromium, CPU slowed 4 times; 14 before et-50); a frame loop tried first cost 400. With Reduce motion nothing
  turns.
- **The glow.** While choosing, everything inside the whitish groove, core included, glows as the core does when pressed, a little more:
  0.65 and 0.28 at the same stops, one gradient (`--inner-glow` on home's `.map`, a circle of 0.548 d) under the ring's lines
  (`Device.svelte` `.glow`) and again in the core over its grey, under its name (`HomeCore.svelte` `::after`). It fades in 0.7 s. No ring
  line changes colour.
- **Clear of the chosen orb** (decided while building): in the mockup a light passing under the chosen type orb (1.32 times, its edge
  10.5 px off the device's) was overlapped by about 4 px. The sockets sit 5 px inside the device's edge instead of on it, so their outer
  edge stays 0.5 px clear at any device size, still on the star's tips (96.5 % is 2.6 to 4.9 px inside). They reach in to 100 − 4000/d %
  of the radius: 77.7 % at 360×640 (d = 180), so the whitish groove at 77.5 % stays whole there; only on the smallest device (150 px,
  Chrome's zoom) a rim crosses it.
- **Spins stay** (found while building): home's spins (`spin()`, now in `Device.svelte`) turned the ring by `rotate` and dropped back at
  the end, a jump of 96° after the window opened. They now start where the ring is and keep the angle. Home drawn anew starts again where
  the clock says.
- Tests: `e2e/home-look.spec.ts` (six sockets 60° apart in the turning ring, lights that only fade, which light per count, the glow, the
  inner ring 15 to 21° a second against the outer while choosing and still after, the spin kept, the chosen orb clear of the lights, Reduce
  motion); `e2e/home.spec.ts` counts the lights per type and their colour.

### Built: the table's look from Norman's phone checks (fb-6, 2026-12-17)

From Norman's walkthrough on the Fairphone and the iPhone (`work-packages/phone-checks.md`). Only the look changed; life, turns and stored games
are as before.
- **Two-Headed Giant: the halo reaches twice as far.** The light of the big button (`.seat::before` in `table.css`) has its stops at 24%, 52%
  and 82% of the way from the button to the tile's far corner; with teams the table has `.teams` and the stops are doubled (`--halo: 2`), so
  the light is as bright at the button and fades out past the far corner: it lies over the whole of both teammates' tiles. Same colours, so
  it stays calm: the life numbers lie under the faint part of it. Every other game keeps its halo.
- **AMOLED: the big button shows as its blue orb while the controls are awake** (the turn passed, or a tap on the orbs): the orb, the four
  small orbs and their bars, and (Norman's decision on 2026-12-17) the grey ring round the button, the mark on it and the light on whoever's
  turn it is (with Two-Headed Giant the team's bigger halo) come at once and fade together in 0.6 s after the 5 seconds, leaving only the
  blue words, as before. So nothing but the words is lit for longer than the controls are awake. With 5 and 6 players it is the slim bar
  that shows; before anyone starts, the grey "Who starts?" button with its ring. All in `amoled.css` (the light: `.table:has(.strip.awake)`);
  nothing fades with Reduce motion.
- Tested in `e2e/two-headed-giant.spec.ts` (the halo on both teammates ends at least twice as far as on one player) and `e2e/amoled.spec.ts`
  (with 4 players and with Two-Headed Giant: the orb, its ring, the mark, the light on the right tiles, the small orbs and the bars there
  while awake, after a turn and after a tap on the menu, and gone 5 seconds later with the words left), measured once things rest
  (`settled` in `e2e/helpers.ts`).

### Less text (tx-1)

Norman, 2026-12-17: too much text. Self-explanatory things lost their text; what needs explaining went behind the one help part,
`src/ui/Help.svelte`: a small "?" (48 px) beside the thing, whose tap opens a short panel in the window style (`Overlay`); Back, Escape or a
tap beside it closes it. It opens as the finger lifts, like `TapButton`, so it works while other fingers are down (`e2e/touch.spec.ts`).
Inside the player's window the panel opens over that window, facing the player. Warnings that protect data stay, shorter.
- **Help panels:** "About turn order balance" beside the switch in the window for a new game (what the house rule is; that Settings has all
  places), and "How to count" in the player's window (tap adds, hold corrects, commander damage takes life), which replaced the line "Tap adds,
  hold to correct".
- **Home:** the portals and the core show only the area's name (the lines "Decks", "Start a game", "Past games", "Your group" are gone), and
  the core shows only "New game" while choosing (the chosen orb keeps "4 players"). "A new version is available." is "New version"; the OLED
  question explains itself in one sentence.
- **Start screen:** "Every seat needs a player and a deck." is gone (the empty seats and the greyed-out Start game say it); "same as last
  game" is an icon; "goes first" is "1st", like the other places. With no group: "No group yet" and Open Settings. Sheets: "+ Someone new",
  "+ New deck", "Borrow", "Swap with", "swap" beside a seated player, "Nobody yet", "Already in the list", "Not saved. Try again."; the
  starting life sheet lost "Tap the number to type any amount."
- **Table and menu:** the menu's items lost their small lines except Undo's; "Changes", "Before turn 1"; "Who won?" lost its paragraph,
  "Draw for everyone still in" is "Draw"; Start over says "Everything counted is lost. Nothing is saved.", Discard "Nothing is saved.". The
  orbs say "Planes: later", "Planechase is off", "Dice: later", "Mana: later"; the big button "Tap whoever starts". The player's window lost
  "The game ends for everyone." and the tax line; the art credit stays.
- **End screen:** "More than one is a draw.", "Winning move" (or "How did it end?"), "Description" without "optional", and "Not saved. Try
  Done again." if saving fails.
- **Settings:** turn order balance's table moved from a fold into the "?" beside its switch ("How turn order balance works"). "About Display",
  beside the heading, says what the OLED answer and commander art do; visible stays only "Not with an OLED screen: a still picture would burn
  in."
- The gravestones' epitaphs stay: they are the design, not instructions.

### Tap areas (et-12)

Norman, 2026-12-17, after the emulator test (atlas-3, look-7a/7b/8/9): grow every tap area to 48 px and keep how the buttons look, where the
room allows. A control drawn smaller gets the class `tap-area` (`src/app.css`): an invisible box of 48 px round its middle, its `::after`, takes
its taps. Its neighbours keep the difference clear, so two tap areas never overlap.
- **With it:** the orbs round the big button (44), scry and mana (44), the window's Close and "Turn to another side" (44), the menu's items and
  the buttons of "Who won?", "Start over?" and "Discard this game?" (46), Out / Still in, Back in, the start screen's top buttons (46), the sheet's
  Close (44) and the arrow for who is second (46); the end screen's move and winner chips, Change result and One turn less/more (44); Atlas's
  List / Map (42), the style's − and + (46), Clear commander (40), "+ Second commander", "Someone else’s?" and Clear (links); Chronicle's switch
  (44) and table-size chips (38), a game's Change / Add and its move chips (38); Settings' buttons (44), choice chips (36), "Show the key",
  Licence, the Fan Content Policy link, the confirm dialog's buttons and the scanner's Close (44).
- **Grown in place instead:** "starts" / "second" on a tile are 48 high, 4 px more below the name, which stays where it was (the tile's edge
  is above). The end screen's Close under the winner chips grows only downwards. A chip whose name may be cut with "…" needs
  `overflow: hidden`, which would cut the box, so Atlas's chips (38 and 40) have a clear border with the background only inside it, and a
  negative margin takes the border back. Rows that scroll sideways (Atlas, Chronicle) got 3 px more padding above and below, taken back by
  their margin, as a scrolling row cuts what reaches out of it. Card search's suggestions are 48 high instead of 44.
- **What looks a little different:** wrapped rows of chips stand further apart where their tap areas need it: Settings' choices 12 px
  instead of 8 (and a row of them is 1 px higher), the deck form's chips 8 instead of 6, a game's move chips and Atlas's chips on a computer 10
  instead of 6.
- **Left smaller, on purpose:** the credit links forty-life, Scryfall and qr stay at their line height, as a box of 48 would cover the links
  on the lines round them. On a game's page player and deck are two to a row of 64 px, so each now takes half the row (32 px, across the
  whole column) instead of 26. In the middle row with 5 and 6 players the bar lies over the top 11 px of "starts" and "second", and scry
  and mana (drawn 38) stand between the bar and an orb: growing them away from those would take taps meant for the life total.
- **The life total keeps its taps:** the orbs reach 2 px further, scry and mana 2 px (5 px in short tiles), "starts" / "second" 4 px,
  all only into the edges of a tile's halves; the middle of each half stays the half's.
- **Test:** `e2e/tap-targets.spec.ts` walks the start screen, its sheets and the window for a new game, the table with 4 and with 6 players
  (choosing who starts, playing, a player out), the player's window, the menu and its three questions, the end screen, home, Atlas (list,
  map, deck page, form, style), Chronicle (players, decks, games, a game and its move, a player) and Settings with and without a group. It
  measures every button, link, switch and chip with the browser's own hit test (the middle 48 px of each must tap it and nothing else) and
  lists what fails; the exceptions above are named in it. It runs in Chromium only (it counts whole pixels as Chromium's hit test takes
  them). `e2e/touch.spec.ts` taps an orb at the edge of its tap area while another finger, just beyond it, changes a life total.

### Large text: Chrome's zoom (et-13)

Chrome ignores Android's font size, so a friend who needs bigger text sets Chrome's own zoom (Settings > Accessibility); pinch zoom stays off.
On Norman's phone 150 % makes the page 275x522 css px, 200 % 206x392. Norman, 2026-12-17: everything usable at 150 %; at 200 % the life totals
show and every button can be reached, even if cramped. Rules that hold at any size, nothing for one zoom:
- **Life total:** at least 18 px, drawn over the small field where a tile has no room between name and field (it was 0 px at 200 %).
- **Names:** "starts" / "second" goes under the name where both don't fit side by side; beside the slim bar (5 and 6 players), which lies over
  the top of the tile, the pill gives up its letters once the name is down to about two. On a narrow slim side tile − and + stand 34 px in
  from the ends, as beside the round button, clear of the orbs.
- **Duel:** the big button shrinks (down to 60 px) so that the row of four orbs fits; narrower still, the orbs stand two and two beside it.
- **Menu, player window:** a low menu puts its items two to a row; a low player window stacks the table and the counters. What still doesn't
  fit scrolls inside the window, also with a finger that slides on a button (there, and only there, buttons allow panning).
- **Start screen:** the top buttons wrap onto more lines instead of cutting the type of game; narrower than 250 px, Clear table and Start
  game stand above the way back. **End screen:** Back to game and Done stay side by side (Back to game takes two lines). **Chronicle:**
  narrower than 300 px a ranking row puts the record under the percentage, so the name keeps its room.
- **Looks different at normal size:** only where a name was cut with "starts" beside it (4 players at 360 px wide): the name is now whole,
  with the pill under it.
- **Test:** `e2e/zoom.spec.ts` (sizes `ZOOM_150`, `ZOOM_200` in `e2e/fit.ts`): at 150 % the table fits as at every phone size, with every
  number of players and every turn, and no name is cut to fewer than two letters; at 200 % every life total is at least 18 px; at both every
  button of the table, the player window, the menu, who won, the end screen and the start screen can be pressed (scrolled to if need be), and
  the ranking shows its names.
- **The rest (et-17):** Atlas, Settings, Chronicle's pages and home, by the same kind of rules: what doesn't fit beside goes under.
  - **Home:** where even the smallest device (150 px) leaves no room for the portals and their names, the whole group shrinks until it fits
    between the title and the last game, names 8 px from the screen's edges (`fitMap` in `src/ui/fit-map.ts`; at 200 % to about half, which
    the zoom brings back to about the normal size). Standing only; sideways is et-7's.
  - **Atlas:** "+ Deck" goes under the title, List | Map under the search where the search would be narrower than 10em; narrower than 300 px
    a deck's record goes under its name, and name and line wrap instead of ending in "…". "Tap a dot" stays in its place under the map
    and no longer sticks to the bottom over the triangle (look-1; it did so on a 360 × 620 phone too); a chosen deck's card still does. On the
    style screen − and + go under the name where both don't fit. The link field's hint is now "Moxfield, Archidekt …", and narrower than
    300 px the fields keep 10 px inside instead of 14, so "Commander or deck name" fits.
  - **Pages with Back** (a deck, its form and style, a player, a game): the title goes under Back where its longest word doesn't fit beside
    it, instead of breaking inside a word.
  - **Settings:** a label keeps its line; the chips go under it where even the widest chip doesn't fit beside it, and chips don't wrap their
    words (look-10). "?" panels where the turn-order table doesn't fit (narrower than 20em) show one line per number of players instead,
    places without a bonus left out (look-28).
  - **Chronicle:** Players, Decks and Games wrap onto a second line instead of touching; narrower than 300 px a night's winners go under its
    date and a game's table size under the game, a deck's row puts its percentage and record beside the art and the name under them, and
    a player's Against puts the name above the three numbers (look-11).
  - **Looks different at normal size:** "Type of game" in Settings on one line (it was squeezed to two), the map's "Tap a dot" on a short
    phone (above), the link field's hint.
  - **Test:** `e2e/zoom.spec.ts` with `layoutProblems` in `e2e/fit.ts`: at 150 % nothing on Atlas's list and map, a deck's page, its form,
    a new deck, the style, Settings and its three "?" panels, Chronicle's ranking of decks, a player's page and the games list is off the
    screen, cut with "…", a hint too long for its field, running out of its box, or lying on something else (only chip rows scroll
    sideways); on the map the corner names stay clear of the card's place; home as in `e2e/home.spec.ts`. At 200 % every button there can be
    pressed and the names show.
- **The re-check's leftovers (et-32, 2026-12-18)** (A2-1 to A2-4 and look-5 of the emulator re-check, and the player window at 200 %), each
  only below a size no phone has at normal zoom, so 412x915 looks the same, pixel for pixel:
  - **Tiles on the long sides narrower than 120 px** (200 %; `narrow-tile.css`, imported by `Tile.svelte`): the small field is half its size
    (CSS `zoom`; at 200 % that is about its normal size on the screen), the life total stands between the name and it, and with 5 and 6 players
    the name gets the face's width less the orbs at its ends (two letters and "s…" before anyone starts), − and + (20 px) stand beside the small field
    at the outer edge, 8 px from the ends, clear of the orbs and the field. With 4 and 6 players the tiles at 200 % fit as at every phone size (A2-2, A2-3).
  - **Start screen:** at 150 % the seats on the long sides are narrow, and "first?" or the arrow to the second player reach 24 px into them:
    their faces keep 28 px on that side (A2-4). Seats lower than 60 px (200 %) are too low for a name turned sideways: their faces stand upright,
    the name at 15 px first, the deck beside it or under it where there is room, 18 px kept free on the side of "first?", which is 44 px
    instead of 60 below 250 px wide (A2-1).
  - **A bug at every size:** the mark "same as last game" on a seat shared its class with the Clear table / Last table button and was drawn as an
    empty grey button 54 px high under the deck; that made the seat's lines reach "first?" at 150 %. Now only the button has the look.
  - **Player window:** counters four to a row where a quarter is at least 54 px, fewer where narrower (a window at an end at 150 and 200 %); a
    window as low as at 150 % sideways keeps the counters at least 236 px wide and its labels at 8.75 px (at 150 % still larger on the screen than 11.5 px at normal size), so "Experience" and the names in its table
    are whole (look-5). A window narrower or lower than 200 px (200 %) scrolls: there what lies beyond the end fades out over 24 px, and a finger
    on a button pans it.
  - **Test:** `e2e/zoom.spec.ts`: the table fits at 200 % with 4 and 6 players (`expectFits`, names of two letters or more, − and + not under
    anything); the start screen with 2, 4 and 6 players at 150 and 200 % shows names that aren't cut to fewer than two letters nor under "first?"
    or the arrow, also after a game with a first player chosen; the player window's labels are whole and a scrolling one fades and pans.
    `expectFits` counts only what shows of a name cut with "…".
  - **Not done:** turn order balance at 200 % with 3, 5 and 6 players (scry and mana meet the name or the life total). Scry and mana no longer
    meet − and + (et-33). The tiles at the ends, the arrow on the start screen and the duel window's Close are done (et-37, below); turn
    order balance at 200 % too (et-38, below).
- **Left for later:** landscape (et-14).

### The table sideways (et-14)

From the emulator test (look-25 to 27): a phone turned sideways during a game kept the standing table, so names were squeezed away, the small
fields stuck out of their tiles, the player window's buttons were 30 px high and the end screen showed one or two rows of its form. Norman,
2026-12-17: usable, not designed, and the table isn't turned back by 90°. So no new layout: the tiles keep their places and the way they face, and only what didn't fit moves inside its
tile. Sideways is the same query as home's (landscape, at most 560 px high); standing is unchanged, pixel for pixel. All in
`sideways-table.css`, plus a few lines in `player-window.css` and `end-screen.css`.
- **Tiles on the long sides** are low and long, so their face is narrow. The name stands below the orbs round the big button (half the button,
  8 px and an orb deep) and gets the whole width of the face, "starts" / "second" under it; scry or mana below the name in its corner, the life
  total below those, with − and + beside it. With 5 and 6 players poison goes under the places of the small field and the places get narrower
  (down to about 25 px), so the field fits a tile of 95 px.
- **Tiles at the ends** (a duel, the third and the fifth player) are long and very low: the name goes to the left end, scry to the right end
  like mana, − and + a little below the middle, the small field to the middle of the right half, and the life total gets the whole height
  below the big button or the slim bar's orbs.
- **"Out?" and the gravestone** stack along a narrow face, so their buttons stay inside it.
- **Player window:** the room round it as standing (20 px across the phone, 48 px along it). Turned to a long side it is narrow and long as
  its player sees it, so the table and the counters stack; at an end it is wide and low, so they stand side by side, the counters with two
  thirds of the width. Every row is at least 48 px, every button at least 48 px wide; whatever doesn't fit scrolls (with 6 players and
  commander art a little), and its buttons pan as in et-13's low window.
- **End screen:** Back to game and Done come at the end of the page instead of staying over the form, which gets the whole screen.
- **Sizes:** at 863x304 (a Pixel 7 under Chrome's bar) the life totals are 32 px with 5 and 6 players (42 at the end), 49 with 4, 61 with 3 (48 at the end),
  64 in a duel; at 640x300 about the same.
- **Not done:** with partners and 5 or 6 players the places of the small field get as narrow as without, so two numbers in one place are
  tight. A layout made for sideways (for example the players along the long sides of the screen) would be a design of its own.
- **Test:** `e2e/sideways-table.spec.ts` at 863x304, 640x300 and 783x412 with the wide font of CI and commander art: with 2 to 6 players, from
  choosing who starts through every turn, everything fits (`expectFits`), no name is cut and every life total is at least 28 px, and standing
  again it fits as before; with turn order balance scry and mana fit whoever goes first; the player window's buttons are at least 48 px and
  every button of it, of "How is … out?", of a gravestone and of "Out?" can be reached; the end screen keeps its bar off the form and every
  field and button can be reached; several fingers on several tiles count once each, and a tap on a counter in the window counts once.

### One layer at a time; the menu keeps its side (et-15)

From the emulator test (play-end-2 note 2, play-life note), Norman, 2026-12-17.
- **A tap beside closes one layer, like Back.** With the "?" open in a player's window, a tap on the table beside the window closed the panel
  and the window at once: the window is turned, so the panel's backdrop covers only the window and the tap landed on the window's. Now a
  window that something is open on top of closes only that (the newest in `close-on-back.ts`); the next tap closes the window. Escape
  also closes only the newest. The rule is in `src/ui/Overlay.svelte`, so it holds for every window and sheet; elsewhere (new game,
  Settings) the "?" panel already covers the screen, and the end screen's "Change result" card doesn't close on a tap beside.
- **The open menu keeps facing whoever opened it.** Undo that takes back "Turn ended" turned the menu to the other player, so Undo jumped
  (y 1850 to 780 on a Pixel 7) and a second tap on the same spot did nothing. Now the menu takes its side once, as it opens, and Undo can be
  tapped several times in the same spot; the arrows still turn it. Opened again, it faces whoever's turn it is.
- **Test:** in `e2e/player-window.spec.ts` the "?" panel and the window close one tap (and one Escape) at a time, for a player on each
  side; in `e2e/gameplay.spec.ts` two turns are taken back with two taps on the same spot while Undo doesn't move.

### Planechase (et-29)

Norman's pick from `mockups/planechase.html` (2026-12-17, 23:55): P2 with the plane's full text, and O3. Rules as in CR 901.
- **The window** (`PlanechaseWindow.svelte`, `planechase.css`) has the player window's size and look. It opens facing whoever's turn it is,
  the planar controller, and the arrows turn it to the next side, as the menu (et-15). The head has the plane's name and its type line, or
  "Back to …" right after a planeswalk; then the plane's full text in the app's style, a paragraph each, with mana as grey letter tokens and
  {CHAOS} as our own burst (no Wizards symbols). The paragraph that matters now is marked: the chaos line after a roll of chaos, the
  leaving line after a roll of planeswalk, the arriving line just after arriving. A plane that counts on itself (Aretopolis's scroll
  counters) has a counter: a tap adds one, a hold opens − and +.
- **The die is the Roll button**: before a roll it shows a die, then the face rolled in this turn (Blank, the chaos burst, the planet),
  with "Roll · free", then "costs 1", "costs 2" … End turn starts again from free; taking End turn back before anyone rolls again brings
  back the count of that turn.
  Beside it **Planeswalk**: the plane goes to the bottom and the next card comes up. A phenomenon has only "Done: next plane". Roll and
  Planeswalk act once per press, as End turn: two fingers or a bounce are one roll, since a roll costs mana. Chaotic Aether's rule is in the
  die: blank rolls are chaos until a player planeswalks away from a plane. Time Distortion is only its text. When every card has come up,
  the deck is shuffled again and the window says so once.
- **"Back to …"** takes back the latest planeswalk until the next roll. The menu's Undo takes back neither rolls nor planeswalks.
- **"Read the card"** shows the real card's picture from Scryfall in the same window, which keeps its size; the picture is turned upright
  and fills what room there is. A tap on it, beside the window or Back goes one layer back, to the text. The credit under it names the
  artist ("Art by …, from Scryfall. ™ & © Wizards of the Coast"); under the text it is "From Scryfall. …". Since et-39 the text's box ends
  with the text; since et-46 "Read the card" is "Show card", a blue link under the text's box ("Norman's test, Planechase (et-46)").
- **O3:** the plane's name, small, under "End turn", facing the active player. With burn-in protection it shows only while the controls are
  awake.
- **Burn-in protection:** the window is black, text only (no "Read the card"), wanders by a few pixels and closes itself after a minute
  untouched. **Reduce motion:** the die doesn't tumble.
- **The deck** (`src/core/planar-deck.ts`): one for the table, shuffled at the game's start with a plane on top (phenomena go to the
  bottom), made of the sets in Settings › Battlefield › Planechase (the Anthology alone at first). Its order, the current plane and its
  counters, and the rolls of this turn are kept with the running game (`planes` in `running-game.ts`), so a reload loses nothing; nothing of
  it goes into the finished game. Start over shuffles it anew. Four cards that look into the planar deck are left out for now (BACKLOG).
- **No cards on this phone** (never online since Planechase was first switched on): the window says so and the die works; play with paper
  planes. The deck is made as soon as cards are kept, the next time the window opens.
- **Settings › Battlefield › Planechase** (`PlanechaseSettings.svelte`, the et-20 style): the sets as switches; "Cards" with what is kept and
  Download planes (all pictures, about 9 MB for the Anthology; Stop while it runs; Remove pictures once all are kept); "Card text" with when
  it was fetched and Refresh. Where the cards come from is in [game-modes-research.md](game-modes-research.md) ("Built").
- **Test:** `src/core/planar-deck.test.ts`, `planes.test.ts`, `src/ui/plane-cards.test.ts`; `e2e/planechase.spec.ts` (window, die, planeswalk,
  turning, Read the card, offline with nothing kept, burn-in protection, Settings); several fingers with the window open in
  `e2e/touch.spec.ts`; the window and the Settings page in `tap-targets.spec.ts` and `zoom.spec.ts`. Scryfall is never reached in tests.

### Norman's phone test, 2026-12-18 00:40 (et-33)

Found on the live app; built the next night while Norman slept, each choice by what fits the table's look (KISS).
- **Commanders with two faces** (Urabrask): the deck keeps Scryfall's full name, "Urabrask // The Great Work", but Scryfall's collection
  lookup finds such a card only by a face's name (checked 2026-12-18; "Esika, God of the Tree // …" the same). `lookUpArt`
  (`src/ui/card-art.ts`) asks by the front's name and shows the front face's picture (`card_faces[0].image_uris`), in Atlas and on the
  tiles; a partner with two faces the same, both pictures half each as before.
- **Home's rings follow the clock** (Norman's pick): the device's rings, the three dashed orbits and every orb's rings stand where the time
  says, `Date.now()` modulo their turn (`src/ui/follow-clock.ts`), on every screen, after a reload, back home, and again when the page shows
  after the phone slept (a sleeping phone may hold the page's own time). Only animations that repeat for ever are set, nothing per frame:
  home at rest costs what it did. Reduce motion still stands them still and burn-in protection still pauses them, at the clock's angle.
- **No stray light on a tile.** A half of a tile lit (`#8882`) by `:active`; after a tap the phone's browser makes what then lies under the
  finger active for a moment, and the button tapped was gone by then: turn order balance's mana or scry, the player window's X over another
  tile. The halves now light only while a finger is down on them (`data-pressed` from `HoldButton.svelte`), so no badge or button on a tile
  and no window's X lights the tile, and nothing changes.
- **Day or night behind End turn:** a big sun or moon (the same symbols as in the player window), 86 % of the round button, the width of the
  slim bar, faint (opacity .2, with burn-in protection .12 while only the words show), facing whoever's turn it is with the words. The small
  symbol beside "Turn" stays.
- **The mark for whose turn it is covers that player's tile** as seen from the middle of the big button: with 4 players a quarter, from line
  to line; a tile across the table (2 players, the end of 3) a half; both teammates of Two-Headed Giant a half. Measured from the layout
  (`spanOf` in `table-orbs.ts`, the tiles with half the 5 px gap round them), so it fits every size, sideways too. On the slim bar (5 and 6
  players) it is the part of the bar's ring within those angles: a tile beside the bar gets that whole side, a tile above or below it the
  corner towards it. It replaces the arc of 56°.
- **− and + in the middle of their half** of the tile, between the tile's middle and its end (a quarter of the tile's length from the end),
  but never nearer the middle than leaves a two-digit life total 12 px (`--sign` in `table.css`, from `--life`, which is now set on the
  tile's face so that the halves can read it); at the end of 5 players also clear of the small field. With 4 players they are exactly in the
  middle of their half; with 6 on a small phone a little further out. The sign catches no touch: a finger that lands on it would be held
  by it and not by the half, and sliding off would not end a hold (`e2e/touch.spec.ts` found it). The sum of quick taps grows outwards
  from there. A life total of three digits shrinks to the width of two (et-37). Kept as they were: sideways (et-14, at the ends beside the life total) and on side
  tiles under 120 px (et-32, Chrome's zoom at 200 %: at the ends, where they keep clear of "starts"). The rest of the table is the same pixel
  for pixel at every phone size (compared with − and +, the mark and the sun hidden). `e2e/fit.ts` now checks − and + against the life
  total, the name and the small field too, in the glyphs' own height.
- **Turn order balance at Chrome's zoom** (et-32's leftover): on a tile too low for − or + to stand clear of scry or mana, they stand below
  it (200 %, 3 and 4 players); beside the slim bar at 150 % there is no room clear of it, nor below it, where the small field is, so the one
  in that corner is hidden while the button is there (the half still takes the tap, and the sum of quick taps shows).
- **Not changed:** Rename in the player window (Norman, after the question).
- **Test:** `src/ui/card-art.test.ts`, `follow-clock.test.ts`, `src/features/battlefield/table-orbs.test.ts`; `e2e/atlas-art.spec.ts` (two faces
  as Scryfall answers), `home-look.spec.ts` (the rings on the clock after a reload, back home and waking), `stray-flash.spec.ts` (every frame
  watched for a lit half while mana, scry and the window's X are tapped), `turn-mark.spec.ts` (the mark with 2 to 6 players, the sun and
  moon), `table-fit.spec.ts` with the stricter − and + checks, and `zoom.spec.ts` (turn order balance at 150 and 200 %, whoever goes first).

### Polish, second round (et-36)

From the polish audit (et-23, P1, P2, P5; its page and screenshots are in git at b9421bd), built while Norman slept, each choice by the app's existing look.
- **The menu's log (P1)** takes the rest of the menu: under the four buttons in a menu that stands (2 players), beside them in a menu turned to
  a long side and wide enough (4 and 6 players, at least 480 × 281 px: the buttons on the left half, the log on the right). The buttons and
  their order stay. Newest first as before, grouped by turn under "Changes", which stays put while the lines scroll; what lies below fades
  out over the last 40 px instead of being cut, and the same 40 px of room after the last line let the end come out of the fade. A low menu
  (Chrome's zoom, under 281 px) keeps et-13's two buttons to a row and scrolls as a whole, the log with it, without the fade.
- **Partners in the player window (P2):** one Tax cell, as with one commander, so the counters keep their three rows of four and "I win"
  sits beside K.O. as before. The cell has two halves, one per partner, the first one's at the start as in the window's table; a tap adds
  2 to that partner's tax, a hold opens its correction ("Commander tax for Tymna the Weaver"). The two numbers sit either side of the tax
  symbol, with "Tax" below (the line between the halves only as high as the numbers since et-37). In a cell narrower than 90 px (Chrome's zoom) the symbol is left
  out, so that two numbers of two digits fit. The halves are named for screen readers ("Commander tax for Thrasios, 2").
- **One look for "Are you sure?" (P5):** every question before something is done is ConfirmDialog's box as et-34 left it: a title, a line on
  what happens, two equal buttons side by side. First the safe choice: the main button, in the soft blue, with the focus, so a hurried tap
  or Enter loses nothing (Norman's rule for Keep playing, et-8, now everywhere). Then the action, named for what it does: plain where nothing
  is lost, red text where something is, red where it can't be undone on any phone. `src/ui/Confirm.svelte` draws it, `src/ui/confirm.css`
  holds the look; the table's menu uses the same classes on its own buttons (TapButton, for several fingers at once).

  | Question | Safe, main | Action | Was |
  |---|---|---|---|
  | Delete this deck? (Atlas, the deck's form) | Keep it | Delete, red text | red text over a quiet "Keep it", stacked |
  | Restore this deck? (a deleted deck) | Cancel | Restore, plain | grey Restore over Cancel; now with a line, "It goes back into the lists." |
  | Delete this deck for good? | Keep it | Delete for good, red text | red text over "Keep it", stacked |
  | Merge these two decks / players? | Keep both | Merge for good, red | full-width red over a quiet "Keep both" |
  | Leave the group? (typed name) | Cancel | Leave, red | outlined Cancel, dark red Leave; the field keeps the focus |
  | Are you Tobin? (alias on another phone) | Cancel | Yes, that's me, plain | outlined Cancel, blue "Yes, that's me" with the focus |
  | Start over? / Discard this game? (table menu) | Keep playing | Start over / Discard, red text | pills, the same colours |

  The red is the merge's #b4231f; Leave's lighter red-600 became it. Not changed, as they are no "Are you sure?": the player window's "Out?"
  and "… wins the game?", the tile's "Out?" and "Who won?" (they can be taken back, et-8), the duplicates notice and the OLED question.
- **Test:** `e2e/confirm.spec.ts` (each question: order, main and focused, the action's colour, side by side in its own frame), the menu's log
  in `e2e/gameplay.spec.ts` (2, 4, 6 players), partners in `e2e/player-window.spec.ts` (2, 4, 6 players, at 100, 150 and 200 %).

### Small leftovers (et-37)

From the night tester's round 1 (E1-3, E2-1), et-33's open note and et-32's "Not done", built while Norman slept, each choice by the app's
existing look (KISS), and two more from CI's WebKit run (the player window's labels and the partners' Tax cell). At 412x915 the table and
the start screen are the same pixel for pixel with two-digit totals; the player window only where a label was cut or is a little smaller.
- **A life total of three digits** (100 and more) is two thirds of its size (`.life.three` in `table.css`), so it is as wide as two digits
  and keeps clear of − and + wherever two digits do: every phone size, 150 and 200 %, 2 to 6 players and a duel, also sideways (et-14's
  "beside the life total", as with two digits). Not below 18 px, as every total. Chosen over moving − and + further out, which has no room
  on narrow tiles.
- **The tiles at the ends at 200 %** (2, 3 and 5 players; a tile at an end narrower than 240 px, which no phone has at normal zoom,
  `narrow-tile.css`): "starts" or "second" goes under the name there, so the name stands 6 px lower (clear of the ring round the big
  button, which the turn mark is drawn on) and the life total starts below both, with − and + beside it. Where the tile is also lower than
  160 px (3 and 5 players, not a duel) the small field is half its size, as on the side tiles at 200 %, and the life total stands between the
  name and it.
- **The start screen's arrow at 200 %:** where the table has no room for it above "first?" it went over "40 life"; it now stands at the right
  end of that row, beside "40 life", still pointing from the first to the second player (`StartTable.svelte`).
- **The player window's Close** keeps its round 44 px (`flex:none`); in a window narrower than 200 px (a duel's or the end tile's at 200 %)
  the head's gaps are 4 px and the name gives way with "…" ("Pl…").
- **The counters' labels fit their cell** in any font (from CI's WebKit run: "Experience" was cut at 100 % in a window turned sideways; in the
  wide font of the tests it was cut on a 412 px phone too, and on a 360 px one in Chromium's own): each counter is a container, and its label
  is at most 11.5 px and at most a 5.8th of the cell's width ("Experience" takes 5.6 of its size). So in the narrow cells of a window turned
  to a long side the labels are a little smaller (about 11 px on a 412 px phone, 10.3 px on a 360 px one); elsewhere unchanged. The 150 and
  200 % size of look-5 (8.75 px) stays the most there.
- **Partners' Tax cell** (et-36) reads as one cell: each number in the middle of its own half, close to the middle; between them the tax
  symbol, or where a cell narrower than 90 px leaves it out, a short line only as high as the numbers; "Tax" under them across both. The line
  through the whole cell is gone. In WebKit's narrower cells the second number had taken the symbol's place, on the line.
- **After "Merge for good"** (E2-1), see "Merging duplicates" in [data-and-sync.md](data-and-sync.md).
- **Settings sideways** (E1-3): the pages ran in 220 of a phone's 304 px under Chrome's bar, above the way back's 84 px room. Sideways (the
  query of et-14) each Settings page now runs the whole height, as Atlas and Chronicle do, and ends with that room, so scrolled to its end
  nothing lies under the orb (`settings.css`). Standing is unchanged (et-26's "ends above the way back").
- **Found, not done:** with commander art at 150 % the artist's line meets − and + on the tiles of 4 players and the end tile of 5
  (done in et-38, below).
- **Test:** `e2e/player-window.spec.ts` (labels whole at 100 % with one commander, 2, 4, 6 players, 412, 390 and 360 px wide; the
  partners' check back in WebKit, and the Tax cell's halves at 100, 150 and 200 %), `e2e/table-fit.spec.ts` (120 life, 2 to 6 players, every
  phone size), `e2e/zoom.spec.ts` (120 life at 150 and 200 %; the table at 200 % now fits with every number of players; the window's Close
  round and inside), `e2e/merge.spec.ts` (the kept one's page, a second tap meanwhile, two fingers on Merge for good and Keep both at once),
  `e2e/group-page.spec.ts` (sideways at 863x304).

### Tester round 2 (et-38)

From the night tester's round 2 (R2-1 to R2-9, no S1 or S2), built while Norman slept, each choice by the app's existing look (KISS). At
412x915 the table is the same pixel for pixel with 2 to 4 players; with 5 and 6 only the slim bar changed (the plane's name on one line, the
mark's round ends, a smaller "Who starts?"), and on a 360 px phone a smaller "Turn" with a plane.
- **The big button's words fit it at any size** (R2-1, R2-3, and R2-2's words that ran together): the button is a size container. On the
  round button "Turn", the clock and the plane's name get smaller with it below about 72 px (`min(13px, 18cqw)`, `min(11.5px, 16cqw)`; at
  every phone size 13 and 11.5 px as before), and below 80 px (a duel at 150 %, any table at 200 %) the plane's name takes one line, shortened
  with "…" ("Glen …"). On the slim bar the plane's name always takes one line with "…": along the bar it has the bar's length less its
  round ends ("Stronghold Furnace" whole at normal size); upright (the player at the end of 5) the bar's width. Two lines don't fit across
  a bar of 55 px (R2-1: 64 px of words). With a plane, on a bar narrower than 54 px (a 360 px phone, Chrome's zoom) "Turn" and the plane
  are smaller with the bar. "Who starts?" on the slim bar is at most 23 % of the bar's width, so that "starts?" fits across it in any font
  (in the tests' wide font it stuck out by 4 px at 100 %; on an iPhone it may have too). `fitProblems` now checks that the words stay
  inside the button, in every table test.
- **Turn order balance at 200 %** (R2-2, and et-32's "Not done" for 3, 5 and 6 players; `narrow-tile.css`): on a side tile narrower than 120 px
  and an end tile narrower than 240 px, scry and mana are half their size (22 px, about their normal size on the screen at that zoom, as the
  small field), scry its eye only. On a side tile they stand in the life total's row, beside it: beside the round button at the end away
  from it, just inside − or +; beside the slim bar at the end without an orb on a tile at an end of the column, else just clear of the orb
  (19 px there, as they are a little smaller there at normal size too). The name keeps its room. On an end tile they stand in its top corner,
  below the orb beside the big button or the bar. At 150 % only the end tile of 5 changed: "Scry 2" reached under the orb at the bar's end,
  so there scry is its eye only. The Planeswalk the tester saw on a "120" was turn order balance's mana.
- **The slim bar's turn mark** (R2-7) has round ends (`stroke-linecap:round`): its ends lie on the ring in the open, above the middle of the
  bar, where the round button's ends lie at an orb's bar.
- **Commander art at 150 %** (from et-37): on a tile narrower than 160 px or an end tile lower than 190 px (Chrome's zoom; no phone at normal
  zoom has one) the artist's line keeps between − and +, 12 px from each. `--sign` is now in px (a quarter of the face, which is what 50 % of
  a half was), so that the line can use it.
- **The "New version" bar at 200 %** (R2-4): the tester's screenshots (4:59) show the bar without et-35's room above the way back, that is the
  build before et-35's deploy (04:31; the bar shows while the old build runs). With et-35 the whole of Update can be pressed at 200 % too;
  `e2e/pwa.spec.ts` now checks it there. No change.
- **Merging** (R2-9, R2-8): see "Merging duplicates" in [data-and-sync.md](data-and-sync.md).
- **Test:** `e2e/zoom.spec.ts` (turn order balance at 150 and 200 % now fits wholly, names of two letters or more, with 3 to 6 players and
  whoever goes first; the table with commander art at 150 and 200 %, 2 to 6 players, whoever goes first), `e2e/fit.ts` (the big button's
  words), `e2e/pwa.spec.ts` (Update at 200 %), `e2e/merge.spec.ts` (Merge for good by touch only), `src/core/merging.test.ts`.

### Polish extras (et-39)

Norman's picks from the polish audit (et-23, 2026-12-18 morning), built while he tested, each choice by the app's
existing look. P10, P11 and P14 are in atlas-design.md, chronicle-design.md and data-and-sync.md.
- **"How is Isolde out?"** (P12): "Still in" is the last button in the row of ways out, a quiet pill (no fill, a thin outline, grey words),
  instead of a pill of its own under the row. The ways out stand 8 px apart and are 4 px narrower on each side, so that the four and "Still
  in" fit in one row in a window on a long side (545 of 582 px at 412x915 in the tests' font). Where they don't (more ways after a limit,
  a standing window, Chrome's zoom, maybe WebKit's wider font) the row wraps, and "Still in" stays last. "Out?" with Still in / Out is
  unchanged.
- **The Planechase window** (P13; Norman's rule stays: the window keeps its size, also with "Read the card"). The text's box ends with the
  text, up to the room there is, where a long text scrolls as before; the buttons stay where they were, at the window's end (standing) or
  beside the text (on a long side). The rest of the window is its plain background; a tap there does nothing (only a tap beside the window
  goes a layer back, so that a finger at the table doesn't close it by chance). "Read the card" is a quiet pill (as "Still in") with the die
  and Planeswalk: on a long side the last of their column, as high as a pill; standing, the three are tiles in one row as high as the die,
  each with its icon above the words, which is how they fit side by side (they wrap where they can't, at Chrome's zoom). With "Read the
  card" open a tap on the picture or its empty room goes back to the text, as before.
- **Test:** `e2e/planechase.spec.ts` (the window's box is the same for a short plane, a long one and with "Read the card", with 2 and 4
  players; the short text's box leaves room, the long one fills it and scrolls; the three buttons in one row or column; a tap on the
  picture's empty room goes back), `e2e/player-window.spec.ts` ("Still in" last in the row, one row on a long side in Chromium).

### Table orbs (et-43)

Norman's picks from the table-orbs mockup (2026-12-18, removed; in git at 78dcf50), looks only: no orb or button moved, changed size, tap area or what it does.
- **The four orbs' rings stand still** ("D2 static", with Norman's addition). Each ring with its three studs stands at a random angle,
  chosen when the table is drawn, so no two look alike. A tap on an orb spins its ring for 1 s, slowing down, to a new random angle 90° to
  270° on, the orb's own way (`orbTurns`); then it stands still again. The orb does what it did, at the same moment. With Reduce motion the
  ring is at its new angle at once. Asleep in AMOLED the orbs are hidden as before. `Orb.svelte` has `still` and `spin()` for this; home's
  orbs and the way back turn as before. The angle is the ring's `rotate`, as Reduce motion holds `transform` at none.
- **End turn stays plain blue** with its dark grey ring (`--line`), "Who starts?" grey as before. Built first with depth ("R3": light
  inside at the top, shade at the bottom, a light ring), then taken back: Norman didn't like the light ring and the shading (2026-12-18).
  The seats' halo stays as it is.
- **Test:** `e2e/table-orbs.spec.ts` (four different angles, no animation after load and nothing moves; a tap spins for 1000 ms its own
  way by 90° to 270° while the menu opens or "Dice: later" shows; two fingers on the menu orb open one menu; Reduce motion jumps; the big
  button plain blue with the grey ring, also before anyone starts), `e2e/amoled.spec.ts` (the ring's colour awake).

### Norman's test, Planechase (et-46)

Norman on his Fairphone 6 (Brave), 2026-12-18: "the 'roll ...' button is squished on my phone and the planeswalk button is massive"; "the
'read the card' is a button, i would like it to be a blue text 'show card' instead"; "if you press outside of the window it should close".
Built by the app's existing look; the window keeps its size (et-39's test of its box passes unchanged).
- **The die and Planeswalk are two tiles alike:** 96 px high (the die's height, as et-39), the icon above the words (13 px, bold, on one
  or two lines), side by side and in the middle where both fit, at least 104 and at most 144 px wide each; on a long side one above the
  other in a column of 144 px beside the text (it was 200). A phenomenon's "Done: next plane" is such a tile too. In Chromium:

  | Window | Before (die, Planeswalk) | After (each) |
  |---|---|---|
  | Standing, 412x915 | 96x96, 121x96 (and Read the card 121x96) | 144x96 |
  | Long side, 412x915 and 390x844 | 200x96, 200x113 and 200x91 (Planeswalk grew to fill the column) | 144x96, one above the other |
  | Long side, 360x640 | 59x96 (squeezed to its words), 279x96 | 144x96, one above the other |
  | Standing at 150 % | 96x96, 113x96 | 105x96 |
  | Long side at 150 % and 200 % | 59x96, 161 to 331x96 | 144x96 and 135x96, side by side |

  The squeeze came from the low window (Chrome's zoom, et-13), where the text and the buttons stack and scroll: the die took only its
  words' width and Planeswalk the rest. A window on a long side of a 360 px phone is 320 px high, which counted as low (under 330). Now
  a window is low under 300 px, where the two tiles no longer fit one above the other beside the text: on a 360 px phone the long side
  looks as on a 412 px one, at Chrome's zoom it stacks as before.
- **"Show card"** (was "Read the card", a quiet pill with the die and Planeswalk): a link in the window's blue (`--strong`), no fill, no
  outline, as "Back to …" in the head, right under the text's box at its start (14 px, bold); its tap area is 48 px as every link's. It
  opens the card's picture in the same window as before; a tap on the picture, beside the window or Back goes back to the text, as before.
  Not with burn-in protection, as before.
- **A tap beside the window closes it** (on the table, any side): it already did (`Overlay.svelte`: on lifting the finger, the click
  that follows swallowed). Now tested by touch beside each of the four edges, with 2, 4 and 5 players, 412x915, 390x844 and 360x640: the
  window closes, no life total changes, the turn doesn't pass, no other window opens. A tap in the window's empty room does nothing (kept).
  With the card's picture shown, a tap beside goes back to the text first (one layer at a time, Norman 2026-12-17; asked again after et-46,
  Norman 2026-12-18: it stays so). Norman to say: if on the phone a tap beside didn't close the window with the text showing, with how many
  players and where.
- **Test:** `e2e/planechase.spec.ts`: the die and Planeswalk alike, 104 to 144 px wide and 96 px high, words whole on at most two lines,
  with 2 to 6 players on every side, at 412x915, 390x844 and 360x640, each at 100, 150 and 200 %; "Show card" a link in `--strong` with no
  fill or frame, under the text; a tap beside each edge closes the window and changes nothing beneath, a tap in its empty room does
  nothing; two fingers on the die or Planeswalk act once (Chromium). `e2e/tap-targets.spec.ts` with Show card.

## Game table

Agreed
- The player's name is on their tile.
- Each tile has a small field at its bottom centre, seen from the player. It shows the table in small: the commander damage
  taken from each opponent, "me" on the player's own place, and poison as an icon with the number below. It stays as small
  as possible, and the whole field is the button that opens the player window.
- Warnings are a gradient from the tile's border inwards that doesn't reach the middle:

| Warning | When |
|---|---|
| Green | above 6 poison |
| Dark red | below 15 life |
| Yellow | 12 or more commander damage from one commander |

Agreed with the mockup
- **Life:** the right half of a tile adds, the left half takes away. A tap is 1, holding repeats 5, slowly (see "Table fixes" above). The sum of quick taps
  shows where the − or + is and disappears after about two seconds; it is one change, also for undo.
- **Several warnings at once:** the border takes the colour of whatever is closest to knocking the player out. The other
  numbers are coloured too. The glow grows stronger towards the limit.
- **Next turn:** the big button in the middle (changed 2026-12-15, it was on the name). It passes clockwise and skips players who are out.
  The turn number goes up when it comes round to the player who started. If nobody was chosen to go first, every tile
  offers "starts".
- **Knock-outs:** at 0 life, 10 poison (15 in Two-Headed Giant) or 21 damage from one commander, the tile asks "Out?" at
  once, also inside the player window. Its buttons ignore taps for the first 0.6 seconds, because someone may still be
  tapping. "Still in" asks again only when it gets worse, or after a recovery. Whoever is out goes dark, with the turn and
  the reason, and can come back in.
- **Life stops at 0.** What commander damage takes beyond that is remembered, so a correction or undo gives back the right
  amount. Gaining life by hand counts up from 0; a correction after that gives back as if the damage had never been dealt (3 life, 5 commander damage,
  +1, the 5 corrected away: 4).
- **Partners:** two numbers in one place of the small field. All places have the same size, so every player's field looks alike.
- **Two-Headed Giant:** teammates share life, take their turn together and go out together. Either of them ends the turn, and
  there is no direction to choose. Commander damage is counted per player.
- **Undo** takes back the latest change of the whole table, as often as needed, including turns and knock-outs. Who goes first, chosen on the start screen, is no change at the table: right after such a start Undo has nothing to take back (a-4).

For whoever builds it: react to each finger being lifted, not to the browser's `click`, on every button of the table. In
Chromium a click went missing after a finger slid off a tile, so "end turn" was lost.

## Player window

Agreed
- Drawn over the table, smaller than the screen, closed with an x at the top right.
- Shows the table in small with "me" on the own place and 0 on the others. A tap on an opponent adds commander damage, a
  long press allows correcting it.
- Also here: monarch, initiative, ascend, day/night, energy, experience, treasure, poison, rad, commander tax, K.O.
- Commander damage lowers life by the same amount, and a correction gives it back. Both are one change.
- Parked: editing the player from here.

Agreed with the mockup
- The window faces the player who opened it. A tap beside it closes it too.
- **One rule for every number:** a tap adds, holding opens a correction with a large − and +. Holding those counts in fives.
  Nothing goes below 0. Tax goes up by 2 per tap.
- With two commanders, damage and tax are counted for each.
- **Monarch and initiative** belong to one player at a time: a tap takes them from whoever has them, and the button shows
  who that is. Ascend is per player. Day/night is for the whole table: a tap switches it, holding turns it off.
- **On the tile:** monarch, initiative, ascend and tax show left of the small field, energy, experience, treasure and rad to
  the right, only once used. On short tiles they sit above the field. Day or night shows in the middle button.
- **K.O.** asks how: gave up, empty library, card effect, other, plus the limit that was reached, if any.
- **Two-Headed Giant:** the team shares poison as well as life (limit 15).
- Undo also takes back the counters that aren't saved with the game.

## Middle strip and menu

Agreed
- Symbols that are always visible, with "End turn" in the middle: menu and Planechase on one side, dice and mana on the
  other. Dice and mana are for later. More may follow once the app has been used for a while.
- **"End turn" is one big round button in the middle,** so everyone reaches it and it isn't in anyone's way (changed 2026-12-15). Its words and the turn
  number face the player whose turn it is.
- The menu opens a window with undo, the latest changes, end game and discard game.
- The strip has no space of its own; it lies over the tiles.
- It lies where the first two rows meet, or the two tiles with 2 players. Between its buttons the tiles still react. Names,
  numbers and buttons on the tiles move away from it.
- The middle button shows the turn number, and day or night.
- "Start over" asks first, then starts over with the same players, seats and decks. Nothing of the old game is saved.
- **Start over keeps who went first** (Norman, 2026-12-17, emulator test play-end-2; et-8): the same player starts, the same way round, at
  turn 1 with starting life, so the big button doesn't ask "Who starts?" again; that question is only for a new table. As with a starter chosen
  on the start screen, Undo leaves it. If nobody had started yet, it still asks; if the table was still asking who is second, it asks that again.
  Built in `startedOver` of `src/core/running.ts`.
- **"Start over?" and "Discard this game?" highlight "Keep playing"** (Norman, 2026-12-17; et-8): it is the main button and has the focus,
  so a hurried tap or Enter loses nothing; Start over and Discard are the plain button with red text. These are the only questions in the
  menu and on the end screen that lose something: "Who won?", "Out?" and "… wins the game?" can be taken back (Back to game, Undo, Back in).
- The Planechase symbol doesn't switch it during the game (Norman, 2026-12-17): it opens the Planechase window ("Planechase (et-29)").
- The menu faces the player whose turn it is when it opens, and keeps that side while open (et-15); arrows turn it to another side. Changes are grouped by turn.
- The menu symbol took the place of reset, and "Start over" moved into the menu, because the middle button now ends the turn.
- As long as nobody started, the middle button asks "Who starts?".
- **One press, one pass** (Norman, 2026-12-17, emulator test 3a): all fingers on End turn are one press, which passes once, as the first finger
  lifts; for 0.6 s after a pass, taps on it do nothing, like "Out?" (a bounce, a quick double tap). Built in et-3: `once` of `TapButton.svelte`.
- **Back** (Android's button, Safari's swipe back) on "Who won?", "Start over?" or "Discard this game?" goes to the menu's list, as "Keep
  playing" does; on the list it closes the menu (Norman, 2026-12-17, emulator test home-4). The X, a tap beside the menu and Escape still close
  it from every page. Built in et-1: `onBack` of `src/ui/Overlay.svelte` (`e2e/back-button.spec.ts`, `e2e/pwa.spec.ts`).
- **Back goes one step also twice in a row** (et-5, emulator test chronicle-1): in Chrome back goes to the app's one CloseWatcher, which
  `src/ui/back-button.ts` opens again after each press, as a page may hold one without a tap; the guard entry in the history, put back
  without a tap, was skipped by the next press, which left the app. Back also closes an open card or question with a Cancel (a game's
  winning move and note, Rename, "Delete this deck?", a deleted deck's questions, "Change result") as Cancel does (chronicle-2).
- **Safari's swipe shows the screen below** (Norman, 2026-12-17, iPhone; et-24): outside Chrome (no CloseWatcher: Safari, also the
  home-screen app, and Firefox) the history holds one entry per back step: the one the app started on (for "Press back again to exit"), home's,
  and one for each screen, overlay and card above home. During the swipe Safari shows the picture of the entry below, taken when that entry
  was left, so it now shows the screen one comes back to; before, one guard entry stayed on top and the picture was of whatever was on screen
  when it was last put back (the battlefield, the first-start OLED question). Opening a level adds its entry on the tap; a press (the swipe)
  goes one step and adds nothing; the app's own way back (Back, "‹ Settings", Cancel, Escape, a tap beside, home from deep inside, Discard)
  steps the history back as many entries with `history.go`, and that step is no press. `src/screen-levels.ts` counts the screens (the
  start table lies above the window for a new game, which lies above home; in a game the table is home and its end screen one above),
  `close-on-back.ts` the overlays and cards, `src/ui/back-button.ts` keeps the history in step, once the screens have settled after a tap or
  a press. After a reload the app stays above the entries of the load before. Chrome keeps its CloseWatcher and one guard entry, unchanged.
  Tests: `src/ui/back-button.test.ts`, `src/screen-levels.test.ts`, `e2e/back-steps.spec.ts` (in Chromium without its CloseWatcher, and
  in WebKit on CI).

## End of game

Agreed
- When only one side is left, the game is over without asking the winner: the clock stops and the turns are recorded, up to the turn in which it ended.
- Someone can also win while others are still in: "I win" in the player window, next to K.O., with a confirmation.
- The winner writes the winning move as text. A type (poison, commander damage ...) is wanted if it can be made to work.
- An optional description of the game.
- Final places are saved for the statistics: first out is last.
- A draw counts for those still in. Whoever went out before the turn was last ended with the big button did not draw; someone who went out on their own
  turn, which passed the turn on by itself, draws with those who go out next, because a board wipe is tapped one player at a time. The ranking leaves draws out.
- The end screen shows decks, the move and some facts about the game.
- **How it was won:** the cause is saved per player who went out, as the table already does, so different causes are no
  problem. The optional type only describes the final move. It is filled in when the last knock-out was poison, commander
  damage, an empty library or giving up. 0 life can be several things, so there it stays empty. A hit that reached two limits at once, such as a
  commander's 21st point that also took the last life, goes out for the more telling one: poison, then commander damage, then life (a-4). The number of
  turns stops at 999, the most a game can record.
- **Saving:** closing the app loses nothing, also on this screen. **Done** stores the game and shares it (changed 2026-12-15); until then "Back to
  game", the winner and the number of turns can be corrected. After Done only the winning move and the description can change.
- **Back to game** takes back the ending, including the knock-out that caused it.
  What was typed stays for the next time the game ends (et-11, Norman 2026-12-17): the winning move, its type and the description come back
  on the end screen, without asking; the winner and result are chosen again. A type the table filled in by itself doesn't stay, since the
  game may end another way. Start over, Discard and a new game start with nothing typed. The kept text lives only while the app is open
  (`typed` in `table-game.svelte.ts`), not in the stored running game, so a reload after "Back to game" loses it.
- If the last player is being asked "Out?" too, the game waits for the answer. If they go out, everyone who went out since
  the turn was last ended with the big button draws.
- Whoever was still in when someone won shares second place. In Two-Headed Giant places are per team.
- **Change result:** tap who won; more than one means a draw. The menu's "End game" also asks who won, or a draw.
- Facts: length, turns (can be corrected), longest turn, biggest hit, most commander damage. Only what there is to tell.
- The screen is upright, not turned to the winner, because the phone's keyboard is always upright.

For whoever builds it: the tap that ends the game must not also land on the end screen.

## Gravestones

Agreed
- A player who is out gets a gravestone on their tile, with the symbol of what killed them and a line of flavour text.
- Norman may ask a friend to write the lines. The task for them is [`mockups/gravestone-texts.md`](../mockups/gravestone-texts.md);
  the lines in the mockup are placeholders.

Agreed with the mockup
- Symbols: broken heart (life), swords (commander damage), drop (poison), book (empty library), flag (gave up), card (card
  effect), skull (other). The same symbol stands in the list of places at the end.
- Lines have at most 60 characters, so they fit with 6 players on a small phone. The line isn't saved with the game.

## Tasks noted for later

- Dice and mana buttons in the middle strip. What the mana button does is still to be asked.

## What a game must record

The database is built from this list. Settled on 2026-12-15; the fields are in [data-and-sync.md](data-and-sync.md#games). New kinds of timeline
entries can be added later.

| What | When | State |
|---|---|---|
| Type of game | start | agreed |
| Planechase, yes or no | start | agreed |
| Starting life | start | agreed |
| Seats in clockwise order, each with a player | start | agreed |
| Deck per seat. Whose it is and its commanders belong to the deck | start | agreed |
| Teams | start | agreed |
| Who goes first; may be chosen at the table | start | agreed |
| Direction of play | start | agreed |
| Turn order balance, on or off | start | agreed |
| Bonus mana used, scry done | timeline | agreed 2026-12-15 |
| Start and end time | start, end | from the plan |
| Life changes | timeline | agreed |
| Commander damage per commander, which also lowers life | timeline | agreed |
| Poison | timeline | agreed |
| Commander tax | timeline | agreed |
| Knock-outs and coming back in: who, which turn, how | timeline | agreed: limit reached, gave up, empty library, card effect, other |
| Next turn: whose turn it is now, and the turn number | timeline | agreed |
| Winners, or who drew | end | agreed |
| Winning move as text; description | end | agreed, both optional |
| Type of the winning move | end | agreed, optional |
| Final places | worked out from the winners and the knock-outs | agreed; shared when players were still in |
| Corrected number of turns | end | from the plan |

Not recorded: monarch, initiative, ascend, day/night, energy, experience, treasure, rad. They are only an aid during the
game. They must still survive a reload while it runs.

### Norman's test, 2026-12-18 (et-44, built)

- The New game window's "To the table" is **"Enter"**.
- The seating screen got the shared top bar (et-44, C3) with **"‹ Back"** to the New game window and the title "Seats". **Taken back the
  same day** (Norman): the type box already goes to the window, and the title didn't fit; the orb at the bottom still goes home.
  The running game's table gets no Back: its menu orb is the way out, and a button at the edge would be hit mid-game.

**Built** on 2026-12-18 with the design kit (`docs/ui-kit.md`). Tried in Chromium at 412x915, 390x844, 360x640 and Chrome's 150 and
200 %, Back also with a second finger on a seat (`e2e/kit.spec.ts`).
- **"Enter"** is the window's button; its look is unchanged.
- **The top bar** on the start screen ("‹ Back" and "Seats", which cost the seats about 60 px and made the screen scroll at 200 %) was taken
  back the same day (Norman): the type box goes to the window, as Android's back button does.
- **The kit at the end of a game:** who won and the winning move's type are the kit's chips, the fields the kit's, "Change result" and
  Close quiet pills. The table's own buttons (54 px), tiles and windows keep their scale.
