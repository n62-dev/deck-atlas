# Battlefield design

What the Battlefield is today: the way in from home, the start screen, the table and the end of a game. Each decision has its reason and,
where Norman made it, his name. The full history (versions, mockup rounds, what was tried and taken back, old measurements) is in git:
`git show 0f55a28:docs/battlefield-design.md`.

The list of games, adding a game afterwards and the ranking are in Chronicle: [chronicle-design.md](chronicle-design.md). How a game is
stored is in [data-and-sync.md](data-and-sync.md#games).

## Look

- **Always dark, flat and clean:** plain dark greys and one blue for whatever is active; no gradients on buttons, no metal, no gold
  (Norman). A table at night shouldn't glare, and one blue is enough to say "this one".
- **All players look the same,** no player colours (Norman). The name and the place at the table say who is who.
- **Screens must not burn in** (Norman: a friend's AMOLED screen was damaged by another life counter). The answer is to move and hide, never
  to dim, because the numbers must stay readable; see [AMOLED mode and burn-in](#amoled-mode-and-burn-in).
- **Every tap target is at least 48 by 48 px,** and buttons look as they are drawn (Norman); see [Tap areas](#tap-areas).
- Buttons, chips, fields and top bars outside the table follow [ui-kit.md](ui-kit.md). The table's own buttons, tiles and windows keep their
  larger scale, as they are used at arm's length.

## Mockups

`mockups/` holds the approved pictures; all names in them are made up. `device-family.html` is the device as one family (home, the window
for a new game, the start screen and the table's orbs); `2-game.html`, `player-window.js`, `middle-menu.js`, `end-game.js`, `gravestone.js`,
`turn-order.js`, `planechase.html` and `seat-lights.html` show their parts. Where a mockup and this document differ, this document and the
code are right: the mockups were not all brought up to date. Work only from Norman's description, never from Lifetap.

## Home and the New game window

Battlefield is the core of the atlas device on home (`src/ui/Home.svelte`, `Device.svelte`, `HomeCore.svelte`); Settings stands above it,
Chronicle left and Atlas right as portals (Norman: Atlas under a right thumb). The app opens at home, or on the table while a game runs.
With Settings › Display › Home navigation set to "Bar with 4 tabs" there is no home and the app opens on Battlefield.

- **The device** is a few flat rings: an inner ring of three arcs with blue studs, a dark groove, a whitish groove inside it, and on the band
  outside a thin hexagon (a star from Norman's sketch until 2026-12-18; with 6 points its dips sat only 2 units inside straight sides, so Norman picked the hexagon from `mockups/star-band.html`). The rings turn once in 80 s, placed by the clock
  (`follow-clock.ts`), so they never jump when home is drawn again. Nothing turns with Reduce motion.
- **A tap on the core opens the New game window** (`NewGame.svelte`) over home: the portals draw into the device, the device moves up and
  shrinks as far as needed to stay clear of the window, and the types of game come out where the portals stood. Without a group, or before
  the start screen has loaded, the core goes straight to Battlefield.
- **The types of game are orbs round the device** (`TypeOrbs.svelte`, places from `src/ui/orbs.ts`), from `GAME_TYPES` in
  `src/core/game-types.ts`: only the modes that can be started, all six: Free-for-all, Duel, Two-Headed Giant, Archenemy, Emperor and Star. *n* orbs stand evenly from
  −120° to 120° through the top, so the bottom stays free for the window; the first type takes the top (with an even number, the place right of it). The chosen one grows to 1.32 times,
  turns blue and shows its second line ("4 players"). At most 6 round the device; with more types the sixth place is **More**, which turns
  to the next ones (Norman: 7 didn't fit on a small phone).
- **The window** holds only Players (2 to 6, greyed out where the type doesn't take them), the turn order balance switch with its "?", and
  **Enter**. Every choice changes the start table at once (`start-setup.svelte.ts` shares it with the start screen). Choosing 2 players
  makes it a Duel, more a Free-for-all; Two-Headed Giant is always 4 (`countPicksMode`).
- **Enter**, or a second tap on the chosen orb, sends that orb into the core; the rings spin on and the start screen opens out of the core as
  a growing circle (none with Reduce motion). The way back orb takes no press during that half second, on purpose (Norman).
- **Back** is the way back orb at the bottom: from the window home, or to the start screen when the window was opened from there. The type
  orbs then fade where they are in 0.2 s while the device slides down (Norman: flying back into the device was slow and read as "they vanish
  and appear again").
- **Sideways** (landscape, at most 560 px high) the window stands right of the way back and the device with its type orbs left of it.

### Seat lights

Norman's option J of `mockups/seat-lights.html` (2026-12-18; `src/ui/SeatLights.svelte`, inside `Device.svelte`'s turning ring).

- **Six sockets** sit on the six corners of the hexagon, always there, also at rest: 30 px, a 6 px rim in home's grey, a dark cut-out with a faint
  edge. They sit 5 px inside the device's edge, so the chosen type orb never covers one as it passes.
- **The lights ride in the sockets.** While the window is open a blue light fills one socket per seat, from the top clockwise in the ring's
  own frame: 2 opposite, 3 a triangle, 4 a wide rectangle (top and bottom open), 5 all but the bottom, 6 all. They are balanced patterns,
  not where a seat is at the table. A light never moves: a new count only fades lights in or out (0.25 s). Two-Headed Giant's lights are all
  blue too (Norman).
- **While choosing** the inner section (inside the whitish groove, core included) glows as the core does when pressed, a little more, and the
  inner ring turns the other way, three times as fast, eased in and out over 0.7 s. Only `transform`, so the phone's compositor does it.
  Home's spins (when the window opens or a type is chosen) keep the angle they reach.

## Start screen

The table itself, not a list of players, so the seats match the real table before the game starts (`Start.svelte`, `StartTable.svelte`,
`start.ts`). The phone's owner sets the type, puts the phone down, and the players choose their decks one by one.

- **Top row:** the type box ("Free-for-all, 4 players", opens the New game window), **Planechase** (on or off for the whole game) and the
  starting life (40 by default, 60 in Two-Headed Giant; any number from 1 to 999 can be typed). There is no top bar: the type box already
  goes to the window and the way back orb goes home (Norman took "‹ Back" and "Seats" back, 2026-12-18).
- **Seats** face the long sides of the phone as at the table; with 3 or 5 players the odd one sits at the short end, and a duel sits top and
  bottom. Names and the lists for a seat face the player who sits there; typing happens upright, like the keyboard.
- **A seat gets a player, then a deck:** their own, or "Borrow" for someone else's; a deck already seated elsewhere is greyed out.
  "+ Someone new" and "+ New deck" add one right there; a new deck needs only its commander's name (a second commander can be added) and is a
  real deck from then on. A guest is a player like everyone else. After a deck is chosen everything closes (Norman: opening the next seat by
  itself was disruptive).
- **Swapping:** drag a tile onto another, or choose someone who is already seated.
- **Every seat needs a player and a deck** before Start game works, because a saved game is final.
- **Who goes first** (Norman, 2026-12-19): Settings › Battlefield has **Roll turn order** and **Roll turn direction**, both on at first.
  With Roll turn order, "first?" where the tiles meet draws one (a light runs round and slows down). With Roll turn direction the
  direction is drawn with it: the arrow from the first to the second player shows it, and a tap reverses it. Every seat shows its place
  ("1st", "2nd" …). Two-Headed Giant lights both teammates and has no direction. What is still open at Start is rolled then, without the
  light, if Settings says so; the rest is picked on the table.
  - "first?" draws over all seats, empty ones too; whoever sits there later keeps that place (Norman, 2026-12-19).
  - A duel and Two-Headed Giant never ask for a second player and set no direction: a duel has only the one other seat; Two-Headed Giant
    has two teams, and when the first is picked a teammate stands for the team.
- **Last table and Clear table:** after a game the app returns here with everyone still seated with their deck, marked "same as last game";
  only who goes first is open again (people often switch decks). Clear table empties the seats and keeps type, players, life and Planechase
  (Norman); Last table brings the seats back, so Clear table doesn't ask first.
- **Settings' defaults** reach the next new table, with no reload: a table nobody has started to fill takes them at once, one with someone
  seated keeps its own.
- **Planechase on** asks Scryfall for the plane cards if this phone has none or they are a week old; never as the game starts.
- **No group yet:** the screen says so, with a button that opens Settings.

## Turn order balance

A house rule from Norman's table, switched on in the New game window or in Settings and kept for the next games. Only Free-for-all has it.
A game keeps the rule it started with: `setupFor` copies its row into the running game, and the finished game stores it.

| Place in the turn order | 3 players | 4 players | 5 players | 6 players |
|---|---|---|---|---|
| 1st | malus* | malus* | malus* | malus* |
| 2nd | scry 1 | – | – | – |
| 3rd | mana | scry 2 | scry 1 | – |
| 4th | | mana | scry 2 | scry 1 |
| 5th | | | mana | scry 2 |
| 6th | | | | mana |

\* Draws 7, plays turn 1, draws the extra card after turn 1 ends. Shown only in Settings' table, behind its "?".

- **Scry** is a button in the tile's top corner during that player's first round; it lights up on their turn and goes when tapped or when
  that turn ends. **Mana** (one mana of any colour, once per game, not a Treasure) stays until tapped. Both are timeline entries, so Undo and
  a reload treat them like everything else. Someone who is out has neither.
- They stand in the corner away from the big button, which bulges into the other one. The window says what the switch gives at this table
  ("3rd scry 2 · 4th 1 mana"); the start screen shows it in each seat's place.
- The rules live as data: `MODES` in `game-types.ts` (one list of every mode with its counts, life, teams, poison limit, commander damage and
  balance rows) and `BONUSES` in `src/core/turn-order.ts`. Nothing outside the list compares mode names.

## Game table

`Table.svelte`, `Tile.svelte`, `table.css`, places from `table-layout.ts`, rules in `src/core/table.ts`.

- **Layout:** tiles face the long sides, the left column turned one way and the right the other; seats run clockwise from the top left, which
  is the turn order. With 3 players the short end gets a shorter row; with 5 it gets a full one (its small field is three rows deep). A duel
  is one player at the top, turned to face down, and one at the bottom, both full width: two tiles side by side were too narrow.
- **On a tile:** the name at the top, the life total in the middle, the small field at the bottom centre. Names, numbers and buttons keep
  clear of the big button and its orbs, which lie over the tiles. The screen stays on from the start of a game to its end.
- **Life:** the right half of a tile adds, the left half takes away. A tap is 1; holding counts 5 a step, the first after 0.5 s and then one
  every 0.6 s (`COUNT_HOLD` in `src/ui/press.ts`; Norman: it ran away before). Quick taps show their sum beside the number for about two
  seconds and are one change for Undo. − and + stand in the middle of their half, never so near the middle that they touch a two-digit
  total (Norman); longer ones ("120", "−12", "−107") shrink to the width of two.
- **Life stops at 0,** except for someone who can't lose or is still in at 0 (below): there it counts on, −7 and a gain of 3 is −4. What commander
  damage takes beyond 0 is always remembered, so a correction or Undo gives back the right amount, and the question names it ("−4 life").
- **The small field** shows the table in small: commander damage taken from each opponent, "me" on the player's own place, poison below.
  All places are the same size, so every field looks alike; partners are two numbers in one place. Used counters stand beside it: monarch,
  initiative, ascend and tax left, energy, experience, treasure, rad, speed and the Ring right (`Marks.svelte`). The whole field opens the player window; the name opens its Actions.
- **Warnings** are a glow from the tile's border inwards that grows towards the limit and never reaches the middle: dark red below 15 life,
  green above 6 poison, yellow at 12 or more commander damage from one commander (`src/core/warnings.ts`). The border takes the colour of
  whatever is closest to knocking the player out; the numbers are coloured too. Settings › Warning colours switches them off.
- **Knock-outs:** at 0 life, 10 poison (15 in Two-Headed Giant) or 21 damage from one commander the tile asks "Out?", also inside the player
  window. Its buttons ignore taps for 0.6 s, because someone may still be tapping. Whoever is out gets a [gravestone](#gravestones) and can
  come back in, which counts as "Still in".
- **"Still in"** (Norman, 2026-12-24) is only the answer to that question; the app doesn't assume why. Each reached limit is asked once, and more of the
  same doesn't ask again. The tile shows a grey "Still in" button; a tap asks again, on that tile only, and nothing is stored unless the answer
  is "Out". Above the limit the button goes by itself, and reaching the limit again asks again. The reason in the question, and of the
  knock-out, is the limit that is new.
- **"Can't lose"** (Platinum Angel and the like; Norman, 2026-12-24) is a switch at any life, in the player window's Actions. While it is on, life
  counts on below 0 and no limit asks. It stays on until someone turns it off; at a limit that asks at once ("−7 life. Out or still in"), also
  about one answered before. K.O. still works (conceding), and the last one in wins at once. That opponents can't win needs nothing: the app
  only ends a game when one side is left or someone says so.
- **On the tile** both stand in the corner of scry and mana: "Can't lose" a blue square with a shield, no words, at every size (a tap opens Actions, so
  a stray tap doesn't switch it off); "Still in" grey, in words where there is room, else a heart with a pulse. With both, only the shield
  shows. Beside an unused scry or mana both are symbols; with 5 and 6 players one stands at each end of the tile.
- **Turns** pass clockwise (or the other way, as chosen) and skip players who are out; the number goes up when it comes round to whoever
  started. What isn't rolled is picked here: the big button says **Pick first player**, every name is big and blue where its life total
  stands (life and − / + hidden, the small field still there), and a tap on one makes them first; then, unless the direction is
  rolled, **Pick second player** offers the two beside the first. Only then is it "End turn". Several fingers at once pick one player. A
  blue arrow from the first to the second player, on the line between their tiles, shows the direction until the first turn ends. The
  light of the big button falls on whoever's turn it is (a radial glow from the button's middle into their tile), and a blue border stands round it (Norman, 2026-12-24; Settings › Battlefield ›
  Border on active player, on at first; in AMOLED mode only while the controls are awake).
- **Undo** (in the menu) takes back the latest change of the whole table, as often as needed, including turns and knock-outs. A first
  player chosen on the start screen is no change at the table.
- **Two-Headed Giant:** the teams are the two columns. Teammates share life (60), poison (limit 15), the turn, "Can't lose", and the question "Out?" with
  its "Still in"; either can tap. 21 commander damage, counted per player, is only that player's question. Commander damage is counted on the player who took it, by default as a team total (Settings), and a teammate deals none. Both
  tiles light up, and the glow reaches twice as far so it covers both.

## Player window

`PlayerWindow.svelte`, `player-window.css`. A card in the middle of the table with room round it (at least 20 px across, 48 px along), so the
table shows dimmed round it. It faces the player who opened it; the X or a tap beside it closes it, Back goes one page back in it (K.O. and I win to Actions) and then closes it.

- **The table in small** with "me" on the own place: a tap on an opponent adds commander damage, which lowers life by the same amount (one
  change). With partners damage and tax are counted for each.
- **One rule for every number:** a tap adds, holding opens a correction with a large − and +, where a tap is 1 and holding counts in fives.
  None of them goes below 0. Tax goes up by 2. Partners share one Tax cell with a half each. The "?" explains it ("How to count").
- **Counters:** monarch and initiative belong to one player at a time (a tap takes them over); ascend is per player; day or night is for the
  whole table (a tap switches, holding turns it off) and shows behind End turn. Also energy, experience, treasure, poison and rad, and since 2026-12-26 **speed** (CR 702.179)
  and **the Ring** (how often it tempted the player, CR 701.54; Norman's pick from `mockups/speed-ring.png`), which stop at 4; held, Ring lists what it does, what it does already in white. They are
  timeline entries, so Undo and a reload keep them, but they aren't saved with the finished game.
- **Actions** (Norman, 2026-12-24; more of them 2026-12-25) is a row of its own and opens a page of the window (`PlayerActions.svelte`, rules in `src/core/actions.ts`).
  **A tap on the player's name on the tile opens it at once** (Norman, 2026-12-25), so that strip no longer counts life. Done goes back to the window, or to the table if the
  name or the shield opened it. What changes numbers closes the window, so that the table shows it, and is one Undo and one line in the menu:
  - **Set life** (CR 119.5): a number with − and +, or 1, 10 and the starting life at once. **Halve life:** even life at once, odd life asks which way to round, as cards differ.
    **Double life** at once. **Swap life** (CR 701.12c) with anyone still in, but never someone who shares the life (CR 810.9e); in Emperor a teammate in reach can be chosen.
  - **Random opponent:** draws an opponent still in, shown big; "Again" draws anew. Nothing is stored.
  - **Take out** (Norman, 2026-12-25): "target player loses the game". A tap on an opponent and they are out by card effect, with nothing more to ask; K.O. is for oneself. Who can't lose isn't offered.
  - **Can't lose**, **K.O.** in red and **I win** in blue (with a team "We win").
- **K.O.** asks how: the limit that was reached, gave up, empty library, card effect, other. "Still in" is the last, quiet button of that
  row. **I win** asks for a confirmation.
- With commander art, the artist's credit stands under the name: "Art by … from Scryfall. ™ & © Wizards of the Coast".

## Middle strip and menu

The strip has no room of its own: it lies over the tiles where the first rows meet (between the two tiles of a duel, along the middle row
with 5 and 6 players). Between its buttons the tiles still react.

### End turn

- **One big round button in the middle** (Norman), so everyone reaches it and it is in nobody's way. Plain blue with a 3 px dark grey ring;
  depth and a light ring were tried and dropped (Norman). Before anyone starts it is grey and says "Who starts?"; a tap says "Tap whoever
  starts".
- **Its words face whoever's turn it is:** "Turn 4", "End turn", the game timer under them if Settings has it, and the current plane's name
  with Planechase. Day or night shows as a big faint sun or moon behind the words.
- **One press, one pass** (Norman): all fingers on it are one press, which passes once as the first finger lifts; for 0.6 s after, taps on it
  do nothing (`once` in `TapButton.svelte`).
- **With 5 and 6 players it is a slim upright bar** on the line between the left and right columns, along the middle row and 11 px into the
  rows above and below (`slim-table.css`): a round button would crowd the corners of six tiles. Its words run along it for a player beside
  it and stand upright for the player at the short end and before anyone starts.

### The four orbs

Menu, Planechase, dice and ping are 44 px orbs (`Orb.svelte`, places from `table-orbs.ts`), each joined to End turn by a short 6 px dark
grey bar, standing on the lines between the tiles so they cover no name, life total or button:

- 4 players and Two-Headed Giant: top, left, right and bottom of the button. 3 players: up (ping above menu), left and right. 2 players: two
  each side along the middle; on a narrow screen two and two beside the button. 5 and 6 players: at both ends of the slim bar.
- **Their rings stand still** at a random angle each (Norman), so no two look alike; a tap spins the ring 90° to 270° on in 1 s while the orb
  does its job.
- **Menu** opens the menu. **Planechase** opens its window (below; in Archenemy the schemes' orb stands here); without Planechase it is dimmed and says "Planechase is off" (the table
  can't switch it: Norman, it is set on the start screen). **Dice** is dimmed and says "Dice: later"; what it
  will do is still to be decided.
- **Ping** (the heart; Norman, 2026-12-25; it took the mana orb's place): a tap takes 1 life from every opponent of whoever's turn it is, at once and with nothing to
  confirm. Quick taps add up and are one change. With burn-in protection the first tap only brings the orb back. Before anyone starts it does nothing.
  **Held**, a window (`PingWindow.svelte`, the player window's look) asks how much each opponent loses; **Ping** does just that, **Drain** also gives the player the amount,
  once or for every opponent still in. Everything of one ping is one Undo and one line in the menu. A team in Two-Headed Giant loses it for each player (CR 810.9). A ping
  on someone else's turn is tapped by hand. Stored as ordinary life changes written at the same moment (`src/core/ping.ts`, `changeStart` in `running.ts`).

### Turn mark

A 4 px blue line on the grey ring round End turn, snug against the button and 1 px past the ring, that marks whose turn it is. No wider and
no dot: the names beside the slim bar begin about 4 px from it (Norman). Hidden before anyone starts.

- **It covers that player's tile, gap line to gap line** (Norman): seen from the button's middle, the mark spans exactly the stretch between
  the gaps that bound the tile (`spanOf` in `table-orbs.ts`, tiles taken with half the 5 px gap round them). With 4 players that is a quarter,
  a tile across the table (2 players, the end of 3) a half, both teammates of Two-Headed Giant a half. On the round button it turns the
  short way to the next player.
- **On the slim bar (5 and 6 players)** each seat gets exactly the piece of the bar's ring that lies against its tile, and the gaps between
  the tiles are the boundaries (Norman, 2026-12-18), as the round button's arc does: a tile beside the bar gets that whole side between the
  row gaps; a tile in the row above or below gets the bar's end from its row gap round the corner to the line between the columns; the
  player at the short end of 5 gets the whole bottom end. `slimMark` gives every point of the ring to the nearest tile (with half the gap),
  so the pieces meet on the gap lines; the row gaps cross the ring where its corners begin, so a corner seat's piece is short. It jumps to
  the next seat and has round ends, which reach about 2 px past the line.

### Menu

`TableMenu.svelte`. It faces whoever's turn it is when it opens and keeps that side while open, so Undo stays under the finger when it takes
a turn back (Norman); the arrows turn it to another side.

- **Undo** with the change it would take back, **End game** (who won, or "Draw"), **Start over** and **Discard game**, and the log of
  changes ("Changes", newest first, grouped by turn) under the buttons, or beside them in a menu turned to a long side.
- **Start over** starts again with the same players, seats and decks, and keeps who went first and the direction (Norman): that question is
  only for a new table. Nothing of the old game is saved.
- **"Start over?" and "Discard this game?"** put **Keep playing** first, as the main button with the focus, so a hurried tap or Enter loses
  nothing (Norman); the action is the plain button with red text. The questions' look is the app's one look ([ui-kit.md](ui-kit.md)).
- **Back** on a question goes to the menu's list, as Keep playing does; on the list it closes the menu (Norman).

## Archenemy

Norman's picks of 2026-12-25 from `mockups/archenemy.html`; the rules are Archenemy's Commander option (CR 904.13). 4 to 6 players, one against all the others.

- **Whoever goes first is the archenemy**: drawn with "archenemy?" on the start screen, or picked on the table ("Pick archenemy"; along the slim bar, as the word is too
  wide to stand in it). Only then are there sides (`alone` in `src/core/table.ts`): before, every seat is its own. No direction, no second to pick, no turn order balance.
- **The team** shares 60 life, against the archenemy's 60, and its turn, and goes out together. Poison (10) and commander damage are each player's own, so "Out?" asks only on
  the tile that reached a limit. A small symbol stands before the archenemy's name.
- **Schemes take Planechase's orb** (Norman), so there is no Planechase in this mode; the dice orb keeps its place. The orb is blue while a scheme waits, once each of the
  archenemy's turns, and has the number of ongoing schemes at its corner. It is dimmed until the archenemy is known.
- **The window** (`SchemeWindow.svelte`, Planechase's look) faces the archenemy: the scheme's text, the ongoing ones to tap and read or to abandon, counters on those that count,
  **Next scheme** (after this turn's, **One more scheme**, as some cards say so) and **Take back**, one step. Texts only, no pictures.
- **The deck** (`src/core/scheme-deck.ts`) has every scheme Scryfall knows, one of each, shuffled as the game starts. It is kept with the running game and not in the
  finished one. The texts are fetched while Archenemy is chosen on the start screen and kept for a week (`src/ui/scheme-cards.ts`). A phone without them says so; paper schemes work.
- Like every mode but Free-for-all it doesn't count in the ranking.

## Star

5 players, 40 life; Norman's rules of 2026-12-25 (who wins: `src/core/winning.ts`; sources in [game-modes-research.md](game-modes-research.md)).

- **You win when both players across from you are out** and you are still in, whoever did it. Any decks, no colours. Who is out can't win any more; the game goes on.
- **Two neighbours can win with the same knock-out** (one game in six if they came in random order): both win, on the end screen, in the Chronicle and under "Other games". Stored as two
  winners; `isDrawn` tells them from a draw, which is any other pair or more. Several winners are never simply a draw: ask it.
- **The two enemies are ringed** in the small field and in the player window; the ring dims with the cell once one is out.
- The end waits while anyone still in is asked "Out?". Ping takes life from everyone else, allies too, as they aren't a team; sources disagree, so this is the general rule.

## Emperor

6 players, three against three along the long sides; 40 life each (Norman, 2026-12-25), the rest CR 809.

- **The middle seat of each side is the emperor**, with a symbol before the name (one between two; a crown is the monarch here). Swapping seats on the start screen changes who it is.
- **A team shares only the win** (`apart` in `src/core/table.ts`): life, poison, turns and being out are each player's own. `unitOf` is who shares those, `teamOf` who wins together.
- **An emperor goes first**, drawn or picked between the two; the turns go clockwise, so nobody is asked who is second.
- **A general who is out** is skipped. **An emperor out** ends the game: the whole other team wins, its generals who are out as well. Both at once is a draw.
- **Ping reaches two seats for an emperor and one for a general** (CR 809.3a), over those still in. The rules close the seats up from the next turn on, the app at once.
  Nothing else checks who can reach or attack whom.

## Planechase

Norman's pick from `mockups/planechase.html`: the plane's full text, and the plane's name under End turn. Rules as in CR 901.
`PlanechaseWindow.svelte`, the deck in `src/core/planar-deck.ts`, where the cards come from in
[game-modes-research.md](game-modes-research.md).

- **Switched on at the start screen** for the whole game. The deck is one for the table, shuffled at the start with a plane on top
  (phenomena go to the bottom), made of the sets in Settings › Battlefield › Planechase. Its order, the plane and its counters and this
  turn's rolls are kept with the running game, so a reload loses nothing; none of it goes into the finished game.
- **The window** has the player window's size and keeps it. It opens facing whoever's turn it is, the planar controller; the arrows turn it.
  The head has the plane's name and type line, or "Back to …" right after a planeswalk, which takes it back until the next roll. The text is
  in the app's style, mana as grey letters and {CHAOS} as our own burst (no Wizards symbols); the paragraph that matters now is marked. A
  plane that counts on itself has a counter.
- **Roll and Planeswalk** are two tiles alike (Norman: the die was squeezed and Planeswalk huge): the die shows the face rolled this turn and
  "Roll · free", then "costs 1", "costs 2" …; End turn starts again from free. Each acts once per press, as a roll costs mana. A phenomenon
  has "Done: next plane". Chaotic Aether's rule is in the die; when every card has come up the deck is shuffled again.
- **Show card** is a blue link under the text (Norman: a link, not a button): the real card from Scryfall in the same window. A tap on it,
  Back or a tap beside goes back to the text; with the text showing, a tap beside closes the window (Norman). Undo in the menu takes back
  neither rolls nor planeswalks.
- **No cards on this phone:** the window says so and the die still works; play with paper planes.
- **Burn-in protection:** black, text only (no Show card), wandering, and it closes itself after a minute untouched. Reduce motion: the die
  doesn't tumble.

## End of game

`EndScreen.svelte`, the rules in `src/core/ending.ts`.

- **It ends by itself** after the change that leaves one side in (unless that player is being asked "Out?"), and as a draw if nobody is
  left. "I win" in the player window and the menu's End game end it while others are still in; whoever was still in shares second place.
- **A draw** is everyone who went out since the turn was last ended with the big button, because a board wipe is tapped one player at a
  time. Someone who went out on their own turn (which passed the turn on) draws with those who go out next. "Change result" puts the rare
  other case right. The ranking leaves draws out.
- **The number of turns** is the turn in which the game ended; it can be corrected here, up to 999.
- **The end screen** replaces the table and is kept with the running game, so a reload loses nothing. It is upright, not turned to the
  winner, because the keyboard is upright. It takes no taps for its first 0.4 s, so the tap that ended the game can't land on it.
- **On it:** places (first out is last; per team in Two-Headed Giant), the winning move as text, its type (filled in from the last
  knock-out when that was poison, commander damage, an empty library or giving up; 0 life could be many things, so it stays empty), a
  description, and facts: length, turns, longest turn, biggest hit, the commander that dealt the most. Only what there is to tell. The
  description grows with its text up to 40 % of the screen, then scrolls inside (`src/ui/grow.ts`, after the first game night, 2026-12-19).
- **Change result:** tap who won; more than one is a draw.
- **Back to game** takes the ending back, and the knock-out that caused it if the table ended the game by itself. What was typed comes back
  next time the game ends, as long as the app stays open (Norman).
- **Done** saves and shares the game once, however often it is tapped; if saving fails it says "Not saved. Try Done again." and nothing is
  lost. After Done only the winning move and the description can change (in Chronicle). The app then returns to the start screen.

## Gravestones

A player who is out gets a gravestone on their tile (`Gravestone.svelte`, `gravestone.ts`): the symbol of what killed them, a line of
flavour text and "Back in".

- **Symbols:** broken heart (life), swords (commander damage), drop (poison), book (empty library), flag (gave up), gavel (a card says "you lose"; read and
  shown, not offered yet, see BACKLOG.md), sparkles (card effect), skull (other). The same symbol stands in the list of places at the end.
- **Life below 0** (Norman, 2026-12-24): who counted on below 0 ("Can't lose", "Still in") and goes out there has "−4 life" on the stone, in the menu's list and on
  the end screen (`src/core/out-life.ts`); a normal death says "0 life", however big the last hit. Not on the game's page in Chronicle: the saved game has neither.
- **Lines** (Norman's pick, 2026-12-18): Magic's lore for each way out, and a friend's lines for poison. At most 60 characters, so they
  fit 6 players on a small phone. The line depends on the game's start, the seat and the turn, so it stays the same during the game; it isn't
  saved.
- **How the life ran out** (`src/core/last-hits.ts`, 2026-12-24): out by life, the line looks back over that turn. **Drained:** someone else gained, at any time in that
  turn, also after the knock-out, about as much as the last hit took (1 more or less), or exactly what the whole table lost to a drain: every opponent of the one who gains, still in when
  the turn began, lost the same amount in one hit (less only if it left them at 0; who went out by something else in that turn doesn't count), and the gain is their losses together or that amount
  once for each. **Devoured:** the same with 10 or more, or a hit to 0 while someone gained 10 or more, however little was left (lifelink; Norman, 2026-12-24, twelve lines). **Trampled:** one hit of 10 or more that nobody gained. **Burned:** three or more hits of 1 to 3 and none bigger. Otherwise the plain lines for life. A
  knock-out on one's own turn ends that turn, so a gain tapped after it doesn't count. Changes at
  most 3 seconds apart are one hit, commander damage counts too. Below 0 every hit counts whole; only one that ends at 0 may have been more. Only as exact as people enter damage; nothing of it is stored.
- A tile of someone who is out is plain, without commander art.

## Touch rules

Touch has broken before: overlapping fingers made life run away. These hold for the whole table (`src/ui/press.test.ts` and
`e2e/touch.spec.ts` keep them).

- **React to a finger lifting, not to the browser's click,** on every button of the table (`TapButton.svelte`): in Chromium a click went
  missing after a finger slid off a tile, and "End turn" was lost.
- **Several fingers at once** each count for their own tile; one finger held on a tile doesn't stop the others. A tap on an orb at the edge
  of its tap area works while another finger changes a life total.
- **Guards against a bounce:** "Out?" and End turn ignore taps for 0.6 s; the end screen for 0.4 s. Roll and Planeswalk act once per press.
- **A tile's half lights only while a finger is down on it,** not by the browser's `:active`, which lit a tile after a tap on a button that
  had gone.
- **Windows close one layer at a time** (Norman): a tap beside, Escape or Back closes only the newest (`src/ui/Overlay.svelte`). A finger
  that goes down in a window and slides off doesn't close it; a tap beside it closes it on lift and nothing under it gets the tap.
- **Back** never leaves the app by accident: Chrome through one CloseWatcher, Safari and Firefox one history entry per level
  (`src/ui/back-button.ts`, `src/screen-levels.ts`), so Safari's swipe shows the screen one comes back to. A running game's table has no Back
  button: the menu orb is the way out, and a button at the edge would be hit mid-game (Norman).
- No vibration (Norman), and no setting for it.

### Tap areas

Norman: every tap area is 48 px, and the buttons keep how they look, where the room allows. A control drawn smaller gets the class
`tap-area` (`src/app.css`): an invisible 48 px box round its middle takes its taps. Neighbours keep apart, so two tap areas never overlap.

- **The life total keeps its taps:** the orbs, scry, mana and the buttons beside them reach only into the edges of a tile's halves; the middle of each half stays the
  half's.
- **Left smaller, on purpose:** the credit links in About (a 48 px box would cover the lines round them), and scry and mana (38 px) in the
  middle row of 5 and 6 players, between the bar and an orb.
- `e2e/tap-targets.spec.ts` walks every screen and checks with the browser's own hit test that the middle 48 px of each control tap it and
  nothing else; the exceptions are named in it.

## AMOLED mode and burn-in

What players see is **Burn-in protection**; in the code it is AMOLED mode, stored as `oled` (`src/core/preferences.ts`). All of the table's
part is in `amoled.css`, `lights.svelte.ts` and `wander.ts`.

- **The question** at first start, over whatever the app opens on: "Protect this screen from burn-in?", with "Yes, or not sure" first and
  "No". Closing it without an answer counts as yes, and until it is answered the mode is on: whoever wrongly answers "No" has no protection
  at all. It never shows during a game or when a QR link opened the app. Settings › Display › Burn-in protection changes it.
- **Black:** the whole app's background, the tiles, the player window, the menu and the end screen are `#000`, so those pixels are off;
  buttons are a very dark grey. What burned in on the friend's phone was white tiles and the lines between them.
- **Hidden until a touch:** − and +, zeros, "me" and the small field's cells (three dots when it shows nothing), the names of waiting players,
  a gravestone's line and "Back in", "Can't lose" and "Still in" (a first tap where one of these or a name is hidden only brings it back). A touch on a tile brings that tile's things back for 5 seconds. Whoever's turn it is has their name in
  blue.
- **The big button** is only its blue words, which work on the first tap. While the controls are awake (the turn passed, or a tap on the
  orbs) the blue button, its grey ring with the turn mark, the four orbs with their bars, and the light and the blue border on whoever's turn it is, and turn 1's arrow (which also shows when it first comes), come back
  together and fade together after 5 seconds (Norman), so nothing but the words stays lit longer. The first tap on a hidden orb only wakes
  them. The sun or moon is dimmer while asleep, the plane's name hidden.
- **Warnings** light the border for 5 seconds when they change; after that the life total keeps the warning's colour.
- **Wandering:** every 2 seconds, as long as no finger is on the table, what stays lit moves on: half a pixel a second sideways, slower up and
  down by the golden ratio, back and forth within its room (the life total between name and small field and clear of the button; the name
  along the top edge; the words on the button 18 px either way). The clock starts from the time of day, so each game starts somewhere else.
  The tap areas for life never move, and the sum of quick taps catches no taps.
- **No commander art** while it is on, even with the art switch on: a still picture would burn in. Home is black, without its vignette,
  and its orbits are dim and paused.
- **Off:** nothing moves and nothing is hidden.

## Commander art

Settings › Display › Commander art, off by default and per phone (Norman). Greyed out while burn-in protection is on.

- **The lookup** (`src/ui/card-art.ts`, shared with Atlas): one Scryfall request for all of a table's commanders, by the deck's commander
  names; a card with two faces is asked for by its front's name and shows its front. What it finds (the picture's address and the artist)
  is kept in this phone's `localStorage`, never stored with the deck or shared. Offline nothing is asked; the tiles stay plain and it tries
  again when the phone is back online.
- **On the tile** (`Art.svelte`): behind everything, facing its player, cut to fill the tile and darkened by 60 % so life and name stay
  readable. Two partners share the tile side by side, half each (Norman). Who is out has a plain tile.
- **The artist** is on the tile itself (Norman; Scryfall's guidelines want the artist on the same screen): a tiny faint line "Art by …" just
  above the small field, never wider than the room between − and +, catching no taps.

## Sizes, zoom and sideways

- **End turn** is 56 % of `min(60vw, 33vh, 280px)` (`--core` in `app.css`): 115 px on a 360×640 phone, 138 px on a 412×915 one. It sits in
  the middle across, on the line where the first rows meet. In a duel it shrinks (to 60 px at least) so the row of four orbs fits; narrower
  still the orbs stand two and two. The slim bar is 22.4 % of the same measure, at least 44 px wide.
- **Scry and mana, "Can't lose" and "Still in"** stand in the corner of their tile away from the big button; on short tiles the − and + step down. Beside the slim bar
  scry is its eye only, as "Scry 1" would reach the life total.
- **The words fit the button at any size:** it is a size container, and below about 80 px the plane's name takes one line with "…".
- `e2e/table-fit.spec.ts` checks every table from 2 to 6 players and Two-Headed Giant at 360×620, 360×640, 375×667, 390×800 and 412×915,
  on every turn, with and without art: every name, number, field and button inside its tile and under nothing. `e2e/table-fit-corner.spec.ts` does the
  same with "Can't lose" and "Still in" on every tile and life at −7, −12 and −107, also at 150 %, 200 % and sideways.

### Large text: Chrome's zoom

Chrome ignores Android's font size, so a friend who needs bigger text sets Chrome's own zoom; pinch zoom stays off. Norman: everything usable
at 150 %; at 200 % the life totals show and every button can be reached, even if cramped. Rules that hold at any size, nothing for one zoom:

- Life totals are at least 18 px. What doesn't fit beside goes under: "starts" under the name, − and + below scry or mana, a narrow tile's
  small field at half size with the life between name and field (`narrow-tile.css`).
- A low menu puts its items two to a row; a low player window stacks; what still doesn't fit scrolls inside the window, and there a finger
  on a button may pan.
- At 200 % the start screen's three buttons share one row, Planechase as a planet and life as its number; the seats' text stands upright: name, deck, "same as last game", place. The arrow
  goes to the free corner beside the way back where it would cover any of that (Norman, 2026-12-26, `mockups/start-zoom-200.png`).
- `e2e/zoom.spec.ts` checks 150 % (fits as at every phone size) and 200 % (every button reachable, every total at least 18 px).

### Sideways

Norman: a phone on the table often lies sideways; usable, not designed, and the table isn't turned back by 90°. Sideways is landscape and at
most 560 px high. The tiles keep their places and the way they face; only what didn't fit moves inside its tile (`sideways-table.css`):
names below the orbs with the face's whole width, the life total below, "Out?" and the gravestone stacked, the player window with the table
and counters side by side or stacked to suit its shape, the end screen's buttons at the end of the page. A layout made for sideways would be
a design of its own. `e2e/sideways-table.spec.ts` checks it.

## Motion

### Easing

Norman: "E3 everywhere but we apply different bounce to different parts, so it feels more organic." Every motion has E3's shape: a raised
cosine that runs past its end at 80 % of the time and settles back on half a cosine. The overshoot is one of four steps, 2, 4, 6 and 8 %
(never less than 2, never more than 8: Norman), generated by `src/ui/settle.ts` as CSS `linear()` (`--settle-2` to `--settle-8`;
`settle(n)` in script). Browsers without `linear()` get the plain raised cosine.

**The rule:** a moving thing overshoots like a mass on a spring, more the farther it travels for its size and the lighter it is.
- **8 %:** a small thing travelling far, more than twice its size, in plain sight (a portal's orb flying to the way back; the turn mark
  sweeping round End turn).
- **6 %:** the same, but coming out of nothing or going into something, as the fade hides part of the swing (portals into the device and
  out, type orbs coming out, the fan, the chosen orb into the core).
- **4 %:** a change in place or a short way: growing, a press, rings turning on their spot (an orb pressed, the chosen orb growing, End
  turn's words turning to face a player, a switch's knob).
- **2 %:** big or heavy things: the device, a window, the screen (the device moving up while choosing, its spins, the New game window
  rising, the start screen opening out of the core, type orbs fading away).
- In a staggered group every other item settles a step less, so the group doesn't move as one block.

Fades of opacity alone and colour changes keep their plain curves. Reduce motion (the phone's or Settings') stops every transition and
animation (`data-reduce-motion`).

## Less text

Norman: self-explanatory things carry no text; what needs explaining goes behind one small "?" beside the thing (`src/ui/Help.svelte`). Its
tap opens a short panel in the window style, facing the same way as the window it is in; Back, Escape or a tap beside closes it. It opens as
the finger lifts, so it works while other fingers are down. On the Battlefield: "About turn order balance" in the New game window and "How
to count" in the player window. Warnings that protect data stay, shorter. The gravestones' lines stay: they are the design, not instructions.

## Settings for the Battlefield

Per phone, never shared (`src/core/preferences.ts`). A changed default reaches the next new table.

- **Battlefield:** type of game (a page listing every mode), number of players (Free-for-all only), starting life per mode, commander damage
  for Two-Headed Giant (team total or per player), turn order balance with its table behind "?", start on the last table (on), warning
  colours (on), game timer (off), and Planechase's sets, cards and pictures.
- **Display:** home navigation (Atlas or "Bar with 4 tabs"), burn-in protection, commander art, reduce motion.

## What a game must record

The database is built from this list; the fields are in [data-and-sync.md](data-and-sync.md#games). New kinds of timeline entries can be
added later.

| What | When |
|---|---|
| Type of game | start |
| Planechase, yes or no | start |
| Starting life | start |
| Seats in clockwise order, each with a player | start |
| Deck per seat; whose it is and its commanders belong to the deck | start |
| Teams | start |
| Who goes first (may be chosen at the table) and the direction of play | start |
| Turn order balance, on or off, and its row | start |
| Bonus mana used, scry done | timeline |
| Start and end time | start, end |
| Life changes | timeline |
| Commander damage per commander, which also lowers life | timeline |
| Poison | timeline |
| Commander tax | timeline |
| Knock-outs and coming back in: who, which turn, how (limit reached, gave up, empty library, card effect, other) | timeline |
| Next turn: whose turn it is now, and the turn number | timeline |
| Winners, or who drew | end |
| Winning move as text, its type, a description; all optional | end |
| Final places, worked out from the winners and the knock-outs; shared when players were still in | end |
| Corrected number of turns | end |

Not recorded: "Can't lose", "Still in", monarch, initiative, ascend, day or night, energy, experience, treasure, rad, speed, the Ring. They are only an aid during the game, but they
survive a reload while it runs.
