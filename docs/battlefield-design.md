# Battlefield design

For whoever builds step 5 of [the plan](../PLAN.md). Work in progress since 2026-12-15: **Agreed** comes from Norman,
**Proposed** waits for their answer. Mockups are in [`mockups/`](../mockups/); all names in them are made up.

| Screen | Mockup | State |
|---|---|---|
| Start screen | `mockups/1-start.html` | approved 2026-12-15 |
| Game table, with warnings | `mockups/2-game.html` | approved 2026-12-15 |
| Player window (commander damage and counters) | `mockups/player-window.js`, opens from the game table | approved 2026-12-15 |
| Middle strip and menu | `mockups/middle-menu.js`, on the game table | approved 2026-12-15 |
| End of game | `mockups/end-game.js`, on the game table | approved 2026-12-15 |
| Turn order and its balance | `mockups/turn-order.js`, on both screens | approved 2026-12-15 |
| Gravestones | `mockups/gravestone.js`, on the game table | asked for by Norman, look not confirmed yet |

The list of games, adding a game and the ranking are in Chronicle: [chronicle-design.md](chronicle-design.md).

## How to continue with the mockups

- One screen at a time; change it until Norman approves it, then move its points here from **Proposed** to **Agreed**.
- On the phone, through Tailscale: `python3 -m http.server 8123 --bind <this computer's Tailscale address> --directory mockups`,
  then open `/2-game.html`. The purple **mockup** tab shows examples and is not part of the design.
- `node mockups/check.mjs [folder for pictures]` tries all screens in Chromium. Not tried in Safari or on a real iPhone.
- Only write here and in `mockups/`; commit only when Norman says so, and don't edit `PLAN.md`. Work only from Norman's description, never from Lifetap.
  Made-up names only.

**Differences from PLAN.md**, for whoever updates it: energy, experience, monarch, initiative, ascend, day/night, treasure and
rad are wanted as counters, but not saved. Commander damage has its own window instead of showing on the other tiles.
Planechase, the table as start screen, burn-in protection, commander art as a setting, turn direction, turn
order balance, gravestones, final places, the atlas as home screen instead of only a tab bar, the AMOLED question and the always dark look are new.

## Look

Agreed
- All players look the same, no player colours. The app is always dark, also when the phone is set to light; white tiles are gone (changed 2026-12-15).
- Commander art as the tile background is a setting, off by default.
- Screens must not burn in. A friend's AMOLED screen was damaged by another life counter.

- Against burn-in the screen must **not** dim, because the numbers have to stay readable. Shift the picture instead, so that
  nothing keeps lighting the same pixels. To do later, see [Tasks](#tasks-noted-for-later).
- In AMOLED mode the tiles are real black (`#000`), so those pixels are off. Otherwise they are dark grey.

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

Proposed in the mockup
- The window shows a light on the device for every seat, where it is at the table, and has the switch for turn order balance. The first button on the
  table screen opens it again.
- AMOLED mode: wandering at 1 pixel every 2 seconds, never while a finger is down; tap areas for life don't move. Hidden things come back for
  5 seconds after a touch. Three dots stand for an empty small field. Only the words are left of "End turn"; it always works on the first tap. The
  symbols beside it come back for 5 seconds after a turn ends, or after a tap where they are. Warnings light the border for 5 seconds, then the life
  total keeps the colour.

`mockups/device.js` and `device.css` draw the device, `looks.css` holds the colours and the AMOLED mode.

Measured with `node mockups/measure-burn-in.mjs`: a simulated 2-hour game with 6 players. Busy pixels are lit more than half the time;
"hardest" is the light of the most used 1% of pixels, 100 being white all along. Not comparable with the older table below, which counted differently.

| Look | Busy pixels | Hardest |
|---|---|---|
| Approved, white tiles | 302,756 of 312,000 | 100 |
| Approved, black tiles, 4-pixel shift | 9,632 | 50 |
| New look, AMOLED mode off, nothing moves | 28,065 | 84 |
| AMOLED mode | 88 (none with 4 or 5 players) | 35 |

So whoever wrongly answers "No" has no protection at all. For whoever builds it: in AMOLED mode the sum of quick taps ("+1") floats beside the number and can lie over the other half, so it must not catch taps.
Trading places inside a tile after each turn was tried and made no difference.
`node mockups/check-looks.mjs` checks that nothing overlaps while it wanders. The first two rows are from before the
approved look was replaced. Tested in desktop Chromium only, not on a real phone.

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
- Planechase can be switched on now and is saved with the game. Plane cards follow later.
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
- After a game everyone is still seated with their deck, marked "same as last game". Only who goes first is open again.
- **Clear table** is always there and empties everything; **Last table** then brings it back, so it doesn't ask first.
- The arrow lies between the first and second player; a tap reverses the direction. Every tile shows its place in the order.

## Turn order balance

Agreed
- A house rule, as a setting called "Turn order balance": the 3rd player scries 1 on their first turn; the last player gets an emblem for one mana of any
  colour, once per game. The scry shows in the first round, the mana in a corner of the tile, where a tap uses it up.
- With 3 players there is only the scry.
- The switch is under the type of game and is kept for the next games.
- Only in Free-for-all. "Scry 1" goes when tapped or when that turn ends. Both can be undone.
- If nobody was chosen to go first, the table asks: "starts" on every tile, then "second" on both neighbours.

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
- **Life:** the right half of a tile adds, the left half takes away. A tap is 1, holding repeats 5. The sum of quick taps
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
  amount.
- **Partners:** two numbers in one place of the small field. All places have the same size, so every player's field looks alike.
- **Two-Headed Giant:** teammates share life, take their turn together and go out together. Either of them ends the turn, and
  there is no direction to choose. Commander damage is counted per player.
- **Undo** takes back the latest change of the whole table, as often as needed, including turns and knock-outs.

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
- **Two-Headed Giant:** the team shares poison as well as life.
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
- The Planechase symbol switches it on or off during the game.
- The menu faces the player whose turn it is; arrows turn it to another side. Changes are grouped by turn.
- The menu symbol took the place of reset, and "Start over" moved into the menu, because the middle button now ends the turn.
- As long as nobody started, the middle button asks "Who starts?".

## End of game

Agreed
- When only one side is left, the game is over without asking the winner: the clock stops and the turns are recorded.
- Someone can also win while others are still in: "I win" in the player window, next to K.O., with a confirmation.
- The winner writes the winning move as text. A type (poison, commander damage ...) is wanted if it can be made to work.
- An optional description of the game.
- Final places are saved for the statistics: first out is last.
- A draw counts for those still in. Whoever went out before did not draw. The ranking leaves draws out.
- The end screen shows decks, the move and some facts about the game.
- **How it was won:** the cause is saved per player who went out, as the table already does, so different causes are no
  problem. The optional type only describes the final move. It is filled in when the last knock-out was poison, commander
  damage, an empty library or giving up. 0 life can be several things, so there it stays empty.
- **Saving:** closing the app loses nothing, also on this screen. **Done** stores the game and shares it (changed 2026-12-15); until then "Back to
  game", the winner and the number of turns can be corrected. After Done only the winning move and the description can change.
- **Back to game** takes back the ending, including the knock-out that caused it.
- If the last player is being asked "Out?" too, the game waits for the answer. If they go out, everyone who went out during
  that turn draws.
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

Proposed in the mockup
- Symbols: broken heart (life), swords (commander damage), drop (poison), book (empty library), flag (gave up), card (card
  effect), skull (other). The same symbol stands in the list of places at the end.
- Lines have at most 60 characters, so they fit with 6 players on a small phone. The line isn't saved with the game.

## Tasks noted for later

- Dice and mana buttons in the middle strip. What the mana button does is still to be asked.
- Planechase: fetch the plane cards and show a random one.
- **Burn-in protection by shifting.** The mockup only moves the table by up to 4 pixels a minute, which is too little: a
  stroke of a life total is wider than that. Method to continue with, tried once on 2026-12-15:
  - Let each life total, name and small field wander through all the free space in its tile, at most 1 pixel every 2 seconds,
    and never while a finger is down.
  - Move back and forth at a steady speed (a triangle wave), not in a circle or sine, which linger at the ends. Sideways and
    up and down run at speeds in the golden ratio, so the path doesn't repeat and covers the space evenly.
  - Measured on a simulated 2-hour game, black tiles, nothing else changing. "Busy" pixels are lit more than half the time:

    | Players | Busy pixels, 4-pixel shift | Busy pixels, wandering |
    |---|---|---|
    | 4 | 13,018 | 2,307 |
    | 6 | 17,844 | 13,170 |

  - So it works well with 4 players, but not yet with 6, where tiles have little free space and some pixels stayed lit all
    the time. Ideas to test there: smaller or thinner digits, or more room up and down.
  - Shifting spreads the wear, it doesn't remove it. White tiles light the whole screen and weren't measured.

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
