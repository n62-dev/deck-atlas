# Game modes research (2026-12-16)

Research for one rules table in `src/core/game-types.ts`: one registry entry per mode. Nothing here is decided; the decisions Norman has to make
are in "Open questions for Norman" at the end. The second part, "Planechase cards", covers where the app gets plane and phenomenon cards.

**Main source:** the Magic Comprehensive Rules (CR), effective **6 November 2026**, fetched on 2026-12-16 from
[media.wizards.com](https://media.wizards.com/2026/downloads/MagicCompRules%2020261106.txt). The numbering has moved since older copies: the
multiplayer section is now 800 General, 801 Limited Range of Influence, 802 Attack Multiple Players, 803 Attack Left/Right, 804 Deploy
Creatures, **805 Shared Team Turns**, 806 Free-for-All, 807 Grand Melee, 808 Team vs. Team, **809 Emperor**, **810 Two-Headed Giant**, 811
Alternating Teams; the casual variants are 901 Planechase, 903 Commander, 904 Archenemy. Rule numbers below are from this copy.
**Star is not in the CR at all** (see below). Other sources are named where used.

Reading guide: "CR" = Comprehensive Rules; "WotC page" = a Wizards of the Coast web page; "house" = nothing official says it, so it is a choice.

## The table, part 1: who plays and how life works

| Mode | Players (CR / sources) | Teams and seating | Starting life | Commander damage | Poison to lose | Other loss conditions |
|---|---|---|---|---|---|---|
| **Free-for-all** (Commander default) | Any number above 2; app: 3-6 (CR 806.1, 903.2). WotC Commander page says "3 - 5" and also "four players", so it is a guide, not a limit | None; seated randomly (806.3) | 40 each (CR 103.4c, 903.7; mtgcommander.net) | 21 combat damage from the same commander, per player (CR 903.10a, 704.6c) | 10 (CR 104.3d, 704.5c) | 0 life, empty library on draw, concede, effects that say you lose (CR 104.3) |
| **Duel** (Commander, 2 players) | 2 (CR 903.2) | None | 40 each (CR 103.4c: Commander is 40 whatever the player count) | 21 per commander (CR 903.10a) | 10 | Same as above |
| **Two-Headed Giant** (2HG) Commander | Exactly 2 teams of 2 = 4 (CR 810.1) | Teammates sit side by side, each team on one side (CR 810.3, 805.1); the player in the team's rightmost seat is the "primary player" who breaks ties (805.2) | Shared team life. **CR says 30** (103.4a, 810.4). **WotC's 2HG page and the WPN 2HG Commander night page say 60 "in Commander"**; CR does not mention it. App uses 60 | **Unclear.** CR 903.10a is per player ("a player who's been dealt 21 or more ... by the same commander"); damage in 2HG happens to each player individually (CR 810.9). WotC's 2HG page says "A team loses when they take 21 or more damage from a single commander", which can be read as a team total. No CR or Rules Committee text found that settles it | **15 for the team**, shared (CR 810.8d, 704.6b, 810.10) | Either player losing loses the team (CR 810.8a); a concession is the team's (810.8b); team life 0 or less (810.8c) |
| **Archenemy** (standard) | 1 archenemy + "any number" of others (CR 904.2); WotC page: 4+ (the archenemy and at least 3) | Exactly two teams, one has one player (CR 904.2a); the team's members sit adjacent (805.1) | **Archenemy 40, every other player 20, each their own life** (CR 904.5; WotC Archenemy page) | None (not a Commander variant) | 10 | A team loses when all its members have lost (CR 104.3g); the archenemy loses at 0 etc. |
| **Archenemy, Commander option** | Same | Same | **Archenemy 60. The opposing team shares one life total of 60** (CR 904.13b, uses 810.8 and 810.9) | Normal Commander rules apply (904.13a): 21 per commander. CR does not say whether that is per team player or per team; same open point as 2HG | **Not shared:** 10 for the archenemy, 10 for each team member individually (CR 904.13c) | As above |
| **Star** (Pentagram, Five-Point) | **Exactly 5**, one per colour (WotC casual-formats page, 2008; EDHREC; draftsim) | No teams. Seated in colour-wheel order W U B R G; your two neighbours are allies, the two across are your enemies | **Not stated** by any source. Default 20 (CR 103.4); in Commander 40 would be the house choice | Not stated; "like any other Commander game" (EDHREC) so 21 | 10 (default) | Normal |
| **Emperor** | 2 or more teams of 3, so 6 for two teams (CR 809.1); equal bigger teams allowed (809.6, 8 for 2x4) | Each team sits together; the emperor is in the middle, a general on each side (809.2) | **CR does not give a number**; WotC casual page: 20 each, separate. In Commander house choice 40 | Not stated for Emperor; per player, 21, as normal Commander | 10 each (not shared) | **The team loses when its emperor loses** (CR 809.5b, 104.3i), whatever happens to the generals |
| **Team vs. Team** | 2 or more teams, any size each (CR 808.1) | Each team sits together, its own order (808.2) | Not stated; each player has their own (CR 808.5: teammates share nothing); Commander house choice 40 | Per player as normal Commander | 10 each | A team loses when all its members have lost (104.3g) |
| **Alternating Teams** | 2 or more teams of equal size (CR 811.1) | **Seated alternately**, no one next to a teammate (CR 811.3) | Not stated; individual | Per player | 10 each | As Team vs. Team |
| **Grand Melee** | "Normally only 10 or more" (CR 807.1) | None | n/a | n/a | n/a | Out of reach of a 6-seat app; ignore |
| **Brawl** (a Commander option) | Two-player or multiplayer (CR 903.12f) | None | **25 for two players, 30 for more** (CR 903.12f, 103.4d) | **None: Brawl doesn't use the 21 rule** (CR 903.12h) | 10 | 60-card decks (903.12d) |
| **Oathbreaker** | Not in the CR. Official page (magic.wizards.com/formats/oathbreaker): 60-card deck with a planeswalker and a signature spell | None | 20 (WotC page and mtg.wiki, secondary) | **None** (mtg.wiki, EDHREC) | 10 | Normal |
| **Planechase** (an add-on, see below) | Any number, 2 or more (CR 901.2) | Whatever the base mode says | Nothing of its own | Nothing | Nothing | None; adds the planar die and plane cards |

## The table, part 2: turns, going first, winning

| Mode | Turn structure | First player and direction | First player's draw | Mulligan | Attack / range | Win condition | What the app records |
|---|---|---|---|---|---|---|---|
| **Free-for-all** | One player at a time | Chosen by "any mutually agreeable method" (CR 103.1); clockwise (103.1); the loser of the last game chooses in a match (103.1) | **Nobody skips** (CR 103.8c, 800.7). The group's turn order balance gives the first seat the extra card after turn 1; that is a house rule | The first mulligan is free in multiplayer (CR 103.5c, 800.6); then the normal London mulligan | One of attack left / attack right / attack multiple players must be chosen (CR 806.2b); Commander default is attack multiple players (903.2); range of influence normally off (806.2a) | Last player left (CR 104.2a) | Winner = one seat; a draw = the seats that lost together (104.4a) |
| **Duel** | One player | Any agreed method | **The starting player skips the draw** (CR 103.8a) | Normal (the free first mulligan is for multiplayer; Brawl has it too, 903.12g) | Only one opponent | The other player loses | One winner or a draw |
| **2HG** | **Shared team turns**: the team takes one turn, each player draws in the team's draw step, plays a land, teams have priority (CR 805.4, 805.5, 810.2) | A team chosen as in 103.1 ("starting team", 805.3, 103.1a); then alternate | **The team who plays first skips the draw** (CR 103.8b, 810.6) | The starting team declares first, all mulligans together (CR 805.3a, 103.5d); the free first mulligan applies (800.6) | The team attacks and blocks as one group; either player may block for the other (CR 805.10, 810.7) | One team left; both players win (CR 104.2c, 810.8a) | One side wins, both seats win (built) |
| **Archenemy** | The one-player team takes single turns; the other team takes **shared team turns** (CR 904.2, 805) | **The archenemy goes first, always** (CR 904.6, 103.1b) | Nobody skips (CR 103.8c covers all multiplayer games but 2HG) | As 2HG for the team (805.3a); archenemy as free-for-all | Attack multiple players (CR 904.2); the team attacks and blocks as one group (805.10) | The team wins when the archenemy loses; the archenemy wins when every team member has lost (CR 104.2c, 104.3g; WotC Archenemy page) | Two sides; every team member wins or loses, including ones eliminated earlier (CR 104.2c) |
| **Star** | One player at a time | WotC page: the **white** player starts, play continues clockwise | Nobody skips | As free-for-all | WotC page: "Each player can attack any other player (even their allies)". Other sources say only enemies unless agreed; the CR has nothing on Star, so this is a house rule | **A player wins when both their enemies are out**, whoever did it, and "may be able to win even after being eliminated"; two players can win at the same time (WotC page, EDHREC) | Winners are not "the last one standing": zero, one or two winners are possible, and an already knocked-out player can win |
| **Emperor** | One player at a time; **not** shared turns (CR 809.3 lists no shared team turns) | A random **emperor** goes first; turn order goes to the players' left (CR 809.4) | Nobody skips | As free-for-all | **Range of influence 2 for emperors, 1 for generals; a player can attack only the opponent seated right next to them** (CR 809.3a, 809.3c, 801); the deploy creatures option is always on (CR 804, 809.3b): every creature has "{T}: target teammate gains control of this creature, sorcery speed" | **A team wins when its emperor wins, loses when its emperor loses** (CR 809.5, 104.2d, 104.3i); a draw for the emperor is a draw for the team (809.5c) | Sides; which seat is the emperor matters for the result |
| **Team vs. Team** | One player at a time | A random team is chosen; **the middle seat of that team** (odd) or **left of the midpoint** (even) goes first; turn order to the left (CR 808.4) | Nobody skips | As free-for-all | Attack multiple players (808.3a); range of influence usually off | Last team with a player left (CR 104.2c) | Sides |
| **Alternating Teams** | One player at a time | Any method (CR 103.1) | Nobody skips | As free-for-all | **Only opponents seated next to you**, one of the attack options also chosen (CR 811.2b, 811.4); range 2 recommended (811.2a) | Last team | Sides |
| **Brawl** | One player at a time | As the base mode | Duel: skip (103.8a); else none | Free first mulligan (CR 903.12g) | As Commander | Last player; no commander-damage loss | One winner |
| **Planechase** add-on | Unchanged. The **planar controller is the active player**, or the primary player of the active team in 2HG (CR 901.6, 901.12b) | The starting player turns the first plane card face up after mulligans, skipping phenomena (CR 901.5, 103.7) | Unchanged | Unchanged | Plane and phenomenon cards ignore range of influence (CR 901.13) | Unchanged | Only a yes/no on the game (built: `planechase`) |

## Notes per mode

### Free-for-all
CR 806 (and 903.2 for Commander). Seats are random (806.3), so the app's start screen can fill seats in any order. Exactly one of
attack left, attack right or attack multiple players is in force (806.2b); Commander uses attack multiple players, so the app need not model attacks.
Commander damage is 21 from one commander (CR 903.10a), counted per receiving player per commander; a partner pair counts as two commanders.
Starting life 40 is a rule in the CR (103.4c, 903.7), and mtgcommander.net's own rules page says the same. The group's house rule of turn order balance
sits on top of CR 103.8c (no skip) and is already registered.
Links: [Comprehensive Rules](https://media.wizards.com/2026/downloads/MagicCompRules%2020261106.txt), [Commander rules](https://mtgcommander.net/index.php/rules/), [WotC Commander](https://magic.wizards.com/en/formats/commander).

### Duel
A two-player Commander game, CR 903.2; life is 40 in every Commander game (103.4c), and the first player skips the draw (103.8a). Other 1v1 Commander
communities use other life totals; none is in the CR and none was checked here. In the app's registry this is the only entry with the two-player draw skip.

### Two-Headed Giant
CR 810, with shared team turns (805). The pieces that matter to a counter:
- **Shared life** and **shared poison**, each applied "to each player individually, the result applied to the team's total" (CR 810.9, 810.10). Teammates cannot swap life totals (810.9e).
- **Poison: 15** (CR 810.8d, 704.6b). With more than two per team (Three-Headed Giant) it grows by 5 per extra player and life by 15 (CR 810.11); that only matters if a bigger team is ever added (6 players = 3 teams of 2 is **not** 2HG, which is always two teams).
- **Life: 30 in the CR, 60 for Commander on Wizards' pages.** The CR's 810.11 says "for each player a team has beyond the second, +15", i.e. 30 is the base for two. WotC's [2HG format page](https://magic.wizards.com/en/formats/two-headed-giant) says "Each team starts with 60 life" under Commander and the [WPN 2HG Commander night page](https://wpn.wizards.com/en/event/two-headed-giant-commander-night-marvels-spider-man) says "both share a 60-life total". So 60 is Wizards' own Commander figure, not a CR rule. The Wizards page also says "There is no unified construction, though each player's deck should be a legal Commander deck by itself".
- **Commander damage is the one place the sources do not agree.** CR 903.10a / 704.6c: "A player who's been dealt 21 or more combat damage by the same commander over the course of the game loses the game" (per player). WotC's 2HG page: "A team loses when they take 21 or more damage from a single commander OR have 15 or more poison counters" (it can mean a team total). A fan article (EDHREC) reads it as one team total; another (TableCommander) says "tracked per opposing commander as normal". Whichever is picked, if either player loses, the team loses (810.8a), so the per-player reading is the more lenient one. The app counts per player today.
- **Turn:** both players take the turn together, each draws in the team's draw step (805.4b), and each may play a land (805.4c). The starting team skips the draw (103.8b, 810.6). Unlike the app's tile light-up, "End turn" is the team's.
- **A concession is the team's** (810.8b).

### Archenemy
CR 904. Setup is two teams, one of them a single player, with attack-multiple-players and shared team turns (904.2). The archenemy always goes first (904.6, 103.1b), and sets a scheme in motion at the start of each of their precombat main phases (904.9), which needs a scheme deck (at least 20 cards, 904.3; the Commander option needs 10, 904.13d). Scryfall also has scheme cards (`layout:scheme`), not looked at here.
**Life has two official setups:** standard 40 for the archenemy and 20 for each other player, separate (904.5, WotC [Archenemy page](https://magic.wizards.com/formats/archenemy)), or the Commander option with 60 for the archenemy and a **shared** 60 for the team (904.13b). In the Commander option poison is **not** shared: 10 each (904.13c). Commander damage is "the normal rules for Commander" (904.13a); the CR does not say how that interacts with the shared team life, the same gap as 2HG.
The team wins when the archenemy loses; the archenemy wins when the whole team has lost (WotC page; CR 104.2c, 104.3g, which here does **not** say "either player loses, the team loses" as 2HG does). "Supervillain Rumble" (904.12) is a free-for-all where each player is an archenemy with their own scheme deck; the WotC page says 40 each.

### Star (Pentagram, Five-Point)
**Not in the Comprehensive Rules** (searched, no hit). The only official text is the 2008 Wizards article
[Casual Formats](https://magic.wizards.com/en/articles/archive/feature/casual-formats-2008-08-11), restated by [EDHREC](https://edhrec.com/articles/have-you-ever-played-commander-star) and [Draftsim](https://draftsim.com/mtg-multiplayer-formats/).
- Five players, one per colour (white, blue, black, red, green), seated around the colour wheel: your two neighbours are allies, the two across are your enemies ("each player will be seated in between their color's allies and opposite its enemies").
- The white player starts and play goes clockwise (WotC page).
- You win when **both** of your enemies have been eliminated, "regardless of who eliminated them"; you may win even after being eliminated yourself; two players can win simultaneously (WotC, EDHREC).
- Attack: WotC's text says a player "can attack any other player (even their allies)"; other write-ups say only enemies unless agreed. House rule.
- Deck rule: each deck contains only its colour (and, for Commander, a commander of that colour identity). Most Commander decks are multicolour, so a group would need special mono-colour decks.
- Life and commander damage are not stated anywhere. 20 by CR 103.4; with Commander decks 40 and 21 would be the natural reading.
- Seat maths the app can use: in a ring of five, the enemies of seat *i* are seats *i+2* and *i+3* (mod 5), allies are *i±1*. A player's result is a set of two enemies that are out, not a "last one standing", so the app's `winners` cannot be derived from "who is left": it is who has both enemies out.

### Emperor
CR 809: two or more teams of three; "each team has one emperor, who sits in the middle of the team"; the other two are generals (809.2). Range of influence 2 for emperors and 1 for generals (809.3a); a player can attack only an opponent seated next to them (809.3c); deploy creatures is always on (804.2, 809.3b). A random emperor goes first and the turn order goes to the left (809.4). The team wins when its emperor wins and loses when it loses (809.5a, 809.5b, 104.2d, 104.3i). Everything is individual otherwise: **separate life** (WotC casual page: 20), no shared resources, teammates may look at each other's hands (809.7). With bigger teams the ranges change (809.6a, e.g. 2x4 players: emperors 3, generals 1 to 2), but eight is beyond the 6 seats the app has. Emperor is always played with the limited range of influence (801.1), which changes how effects work (801.4, 801.10), but a life counter does not enforce that.
Emperor with Commander decks is not an official combination (the CR's Commander section names Free-for-All and two-player as the default, 903.2): the group would choose 40 life and 21 commander damage per player.

### Team vs. Team and Alternating Teams
Two plausible ways to play "2v2 but not 2HG" (or 3v3):
- **Team vs. Team** (808): teams sit together; every player has their own life, own turn, own library; no shared resources (808.5); attack multiple players; a random team is chosen and the player at its centre (odd team size) or left of its middle (even) goes first (808.4). Team wins when the other teams have all lost (104.2c). Not shared turns, so none of 2HG's rules apply: the draw is not skipped (103.8c).
- **Alternating Teams** (811): teammates sit alternately; only opponents seated next to you can be attacked (811.4); range of influence 2 recommended (811.2a).
Neither is a "Commander variant" in the CR; the group would pick 40 life and per-player commander damage. For stats, both are "sides" like 2HG, but with separate life totals and no shared poison.

### Brawl and Oathbreaker
- **Brawl** (CR 903.12) is an option inside the Commander rules: 60 cards, standard-legal, **25 life for two players, 30 for more**, free first mulligan, and **no 21-commander-damage loss** (903.12h). Oathbreaker is a community format listed on Wizards' site: 60 cards, 20 life, no commander damage (secondary sources; not in the CR).
- **Do they matter?** Only if the group plays them. They would be entries that differ in two fields only: starting life, and "no commander damage". It tells the registry to make commander damage optional (`null`), not always 21.

### Planechase (an add-on to any mode)
CR 901. It adds a planar deck (at least 10 plane and phenomenon cards, at most 2 phenomena, different names, 901.3) and a planar die: one face is the planeswalker symbol, one is chaos, four are blank (901.3a). Alternatively **one communal planar deck** for the table (901.15a): at least min(40, 10 x players) cards and at most 2 x players phenomena (901.15), which suits one phone at a table. The planar controller is whoever is the active player (901.6); in 2HG the primary player of the active team (901.12b). Only the active player may roll, in a main phase with an empty stack, and the first roll each turn is free; **each later roll costs {1} more than the one before** (901.9). Blank does nothing, chaos triggers "whenever chaos ensues", planeswalker moves to the next plane (901.9a-c). Plane and phenomenon abilities ignore range of influence (901.13). Grand Melee has several face-up planes (901.14); not relevant.
For the app: Planechase never changes players, life, turns or winners; its flag is correct as a plain yes/no on a game.

### What a stats page needs to know (all modes)
- A "win" is per seat, but the **rule that produces the winners differs**: last player (FFA, Duel), last team (2HG, Archenemy, Team vs. Team, Alternating Teams), the emperor's survival (Emperor), both enemies eliminated (Star). A team win means every member wins, even one eliminated earlier (CR 104.2c). The stored `winners` as a list of sides already covers all of these if "side" is a team or a single player; **Star** is the only one where one game can have two winning seats that are not teammates (two players with different enemies both finishing). If the records stay "winner sides", Star winners would be stored as two separate sides, which fits `winners: number[]` without a change.
- A **draw** is when the remaining players or teams lose at the same time (CR 104.4a, 104.4d), or an effect says so; under range of influence (Emperor) a draw can affect only some players (104.4e).
- Commander damage does not exist in Brawl and Oathbreaker.
- **Seats that went out are not always "dead":** the emperor's generals lose with the emperor; a Star player knocked out can still win; an Archenemy team's members win together.

## Fields a registry entry needs, from this research
Not a design, just what differs between modes so that it can be data: `counts`; `teams` (none / fixed two-per-team columns as now / one-versus-rest / emperor triples / alternating) with who plays first; `life` as one number or `{ archenemy, others }`; `lifeShared` (2HG, Archenemy Commander option) with a **life that depends on a Commander/non-Commander base**; `commanderDamage` (`21` or none) with a scope (per player vs. per team, the open point); `poison` (10, or 15 for the 2HG team) and whether it is shared; `firstDrawSkip` (`none`, `player` for Duel, `team` for 2HG); `sharedTurns` (2HG, the Archenemy's team); `firstPlayer` ("chosen" or "archenemy" or "emperor" or "white"); `win` rule (`last-seat`, `last-side`, `emperor`, `both-enemies`, `archenemy`); optional notes for seating (adjacent teams, alternating, star ring). The existing turn order balance rows belong to Free-for-all only.

## Open questions for Norman

Each has a recommendation first. They are choices, not things the sources could settle.

1. **Which modes does the group want to play?** The design lists Free-for-all, Duel and 2HG as startable and Star, Emperor and Archenemy as listed but not startable. *Recommendation:* keep the three built; next in line **Archenemy** (a plausible Commander night for 4 to 6 people, one player against the rest, only needs two life totals and a first player), then **Emperor** (needs exactly 6), then **Star** (needs exactly 5). **Team vs. Team 2v2** (separate life, 4 players) only if the group asks. Brawl, Oathbreaker, Alternating Teams and Grand Melee stay out. The registry keeps them cheap: one entry each.
2. **2HG starting life: 60 or 30?** The CR says 30 (103.4a, 810.4), Wizards' format page and WPN event page say 60 for Commander. *Recommendation:* keep **60** (as built), and note it as Wizards' Commander figure, not a CR rule.
3. **2HG commander damage: per player or one team total?** The CR text is per player (903.10a); Wizards' format page can be read as a team total. *Recommendation:* keep **per player** (as built: the tile that took the damage counts it, and the damage is dealt to a player under CR 810.9); say it in the Settings rules text so that the group knows. If the group prefers the team total, it is one field in the registry (scope `team`) and a change to how the player window sums it.
4. **Duel: 40 or 20 life?** The CR says 40 in every Commander game (103.4c). *Recommendation:* keep **40** (as built); a two-player game at 20 is already possible through the starting life setting.
5. **Archenemy: which life?** (a) standard 40 for the archenemy and 20 each for the others (CR 904.5), or (b) the Commander option: 60 for the archenemy and a shared 60 for the team (CR 904.13b), poison 10 each, not shared. *Recommendation:* **(b)**, because the group plays Commander decks. Both are one registry entry's `life` field. Also: the team's players count **3 to 5** besides the archenemy (4 to 6 in total, as WotC's page says 4+; the CR also allows 3 in total), the team sits side by side, the archenemy goes first, and the team takes **shared team turns** (like 2HG). Is commander damage per player here too (recommendation: yes, as for 2HG)?
6. **Star: only 5 players? colours? life? attack rule?** *Recommendation:* **5 players only**, 40 life and 21 commander damage like normal Commander, attacks unrestricted as WotC's page says (the app does not enforce attacks anyway), and **no colour requirement for the decks**: the app only needs the two enemies of each seat (*i+2* and *i+3* in the ring). Ask whether the group would give the seats colours (white starts) or just says "the player who started".
7. **Emperor: life and commander damage?** *Recommendation:* exactly **6 players**, two teams of three, **40 life each, individual**, commander damage 21 per player, **no shared turns**, a team loses when its emperor loses. The first player is a random emperor. The app records which seat is the emperor; it does not enforce range of influence (2/1) or "only the neighbour". Does the group want the 801 range of influence at all, or play Emperor as plain teams?
8. **Do you want "Team vs. Team 2v2" next to 2HG?** *Recommendation:* no for now; the group plays 2HG for 2v2. If yes: 4 players, 40 life each, no shared life or poison, 10 poison, teammates side by side (Team vs. Team) or alternating (811), random first player.
9. **Shall Brawl or Oathbreaker be modes?** *Recommendation:* no. If ever: Brawl 25/30 life and no commander damage, Oathbreaker 20 life and no commander damage. The registry should allow "no commander damage" as a value, so make that field optional.
10. **First player's draw:** the CR skips it only for Duel (103.8a) and for the starting 2HG team (103.8b, 810.6); all other multiplayer games, Archenemy and Emperor included, skip nothing (103.8c). *Recommendation:* as the CR, plus the group's own balance house rule for Free-for-all only. A "balance" table for Archenemy, Emperor or Star is not needed.
11. **Planechase** (the second part): which card set does the group use, one communal deck, text and image, offline? See the questions at the end of that section.

---

# Planechase cards

Where can the app get the plane cards and phenomenon cards? Answer in short: from Scryfall, at run time, **one search request** that is kept on the phone; the images come from `cards.scryfall.io`. Everything below was checked against the live API on 2026-12-16.

## What the app did with Planechase before et-29
(Kept as it was found on 2026-12-16; what is built now is under "Built (et-29)" at the end.)
- **A yes/no per game, nothing more.** `planechase: boolean` is saved with the running game and the finished game (`src/core/records.ts`, `src/core/fields.ts`, `src/db/running-game.ts`, `src/db/finish-game.ts`), is set by the box "Planechase" on the start screen (`src/features/battlefield/Start.svelte`, `start.ts`) and is kept with "Last table". The old page's games do not carry it over (`docs/data-and-sync.md`).
- **No button at the table, no die, no plane.** `docs/battlefield-design.md` agrees "The Planechase symbol switches it on or off during the game" (Middle strip section) and has the Planechase orb in the mockups (`mockups/device-family.js`, `middle-menu.js`), but `src` has neither the orb nor a die nor a plane card. "Tasks noted for later" says: "Planechase: fetch the plane cards and show a random one."
- So a plane card **never has to be saved with a game** and the stored data does not change. (If Norman ever wants "which planes did we visit" in Chronicle, that is a shared-data change; nothing asks for it.)

## What Scryfall has
Planar cards (planes, phenomena) are `layout: planar`. The searches `layout:planar` (263 cards) and `t:plane or t:phenomenon` (257 cards) differ by 6 joke "Rank" cards in the funny set `ounk`, which are not planes; the set filter below leaves them out anyway.

| Set (Scryfall code) | Cards | Planes / phenomena | Images | Notes |
|---|---|---|---|---|
| Planechase, 2009 (`ohop`) | 40 | 40 / 0 | high-res scans | Phenomena did not exist yet |
| Planechase 2012 (`opc2`) | 40 | 32 / 8 | high-res | |
| **Planechase Anthology** (`opca`) | **86** | **78 / 8** | high-res | **A superset**: all 80 cards of 2009 and 2012 plus 6 new ones (checked by name) |
| March of the Machine Commander (`moc`) | 50 | 45 / 5 | **low-res** per Scryfall | Commander product with a planar deck inside; includes reprints (names also in the Anthology) |
| Doctor Who Commander (`who`) | 40 | 36 / 4 | high-res | Commander product with a planar deck inside |
| Promos (`dci`, `phop`, `prm`, `pssc`) | 5 + 1 + 6 + 10 | planes only | high-res | Single cards; 10 names exist only here |
| "Black Lotus Unknown Planechase" (`ounk`, a funny set) | 116 prints, 102 names | | high-res | Joke cards, not for play |

Counts, checked with `layout:planar` and `unique=prints`: 394 prints in all, 263 different cards, 257 without the 6 Ranks. **The official sets (Anthology + March of the Machine Commander + Doctor Who) are 151 different cards: 139 planes and 12 phenomena** (`unique=cards` returns each name once, 151 results, one page).
The sets named in the task: 2009, 2012, Anthology, March of the Machine Commander and Doctor Who are all there. There is no Planechase set beyond those; no other Commander product (Commander Legends etc.) has planar cards.

**All or one "standard" set?** Planechase's own rule is that a planar deck has at least 10 cards, at most 2 phenomena and every name different (CR 901.3), and the single communal deck option wants at least min(40, 10 x players) cards (901.15a). Any of the sets satisfies that. The Anthology is the one box that has everything the two old Planechase boxes had, so it is the natural "standard" deck: **86 cards, 78 planes and 8 phenomena**. MOM Commander and Doctor Who add 65 new names (151 minus 86), and some of the Doctor Who planes are themed; they could be extra switches later.

## The API facts the app needs
One request: `https://api.scryfall.com/cards/search?q=layout:planar set:opca&unique=cards` returns all 86 in one page (the page limit is 175; 151 across all official sets also fits). Fields on each card (checked):
- `name`, `type_line` ("Plane — Dominaria", "Phenomenon"), `oracle_text` (e.g. "Whenever chaos ensues, discard your hand."; the chaos symbol appears as the text `{CHAOS}`, and mana and tap symbols as `{1}`, `{U}`, `{T}` and so on in the 151 official cards; the app has to draw them or leave them as words).
- `image_uris.normal` (JPEG, **488 x 680, about 107 KB** for the card measured), `large` (672 x 936, 211 KB), `small` (146 x 204, 11 KB, too small to read), `png`, `art_crop` (1214 x 543, 233 KB, a landscape crop of the art), `border_crop`.
- **Planar images are stored sideways**: the file is portrait and the card inside is turned 90 degrees (the title reads from the bottom up). The app has to turn the picture 90 degrees to show it as a landscape card. Rotation is not "distorting, skewing or stretching" the image, which is what Scryfall forbids, and the card is meant to be read as a landscape card.
- `artist` (needed for credit), `set`, `collector_number`, `id`, `oversized: true`, `layout: planar`, `border_color: black`. No `card_faces`, no mana cost.
- `image_status`: `highres_scan` for Anthology and Doctor Who, `lowres` for every March of the Machine Commander card (usable, softer).
- Trimmed to `id`, `name`, `type_line`, `oracle_text`, one image URL and the artist, 86 cards are about 20 to 25 KB of JSON; the untrimmed 151 are 265 KB.

## Bulk data or the search?
- **Search is right here.** One request, 86 cards, no huge file. `search` is limited to **2 requests per second** (Scryfall's [rate limits](https://scryfall.com/docs/api/rate-limits)); one request is far below it. Other API methods get 10 per second; `*.scryfall.io` (images) has no limit. A 429 blocks the client for 30 seconds and must not be ignored.
- **Bulk data** is for looking up many names or resolving many images: gzipped JSONL, the smallest "Oracle Cards" file is 25.6 MB compressed, "Default Cards" 56 MB and "All Cards" 217 MB on 2026-12-16, updated every 12 to 24 hours. Far too big for a phone to fetch for 86 cards. Not needed.
- **CORS** works from a web page: `access-control-allow-origin: *` on both the API and the image host (checked), so a browser app can read the response; card-art already does.
- **Required headers:** every request must carry `User-Agent` and `Accept` (docs). From a web page the browser's own `User-Agent` stays, and `Accept: application/json` is what `card-art.ts` sends.
- **Content Security Policy:** `index.html` already allows `connect-src https://api.scryfall.com` and `img-src https://cards.scryfall.io`. A plain `<img>` of a plane works without a change; **fetching the images with `fetch()` to store them would also need `https://cards.scryfall.io` in `connect-src`**.

## Scryfall's terms ([API docs](https://scryfall.com/docs/api))
- Free, under Wizards' Fan Content Policy, "for the primary purpose of creating additional Magic software". **No paywall**; the app has none.
- **No repackaging, republishing or proxying of Scryfall data**: "Your software must create additional value for end-users." So the card list must **not be committed to this public repository** (that would republish it); fetch it at run time. Keeping a copy on the phone for the user's own use is encouraged ("We encourage you to cache the data you download ... at least for 24 hours").
- Images: do not cover, crop or clip off the **copyright or artist name**, do not distort, skew, stretch, blur, sharpen, desaturate, colour-shift, or watermark them, and do not imply another maker or game. The full card image already shows the artist and copyright line; if the app shows only text or `art_crop`, it must show the artist and "Magic: The Gathering is (c) Wizards of the Coast" elsewhere in the same view. The app's existing wording for commander art (design doc, "Art by ... from Scryfall. TM and (c) Wizards of the Coast") does exactly that.
- No Scryfall logo or implied endorsement. Card images are Wizards' property (fan-content terms), not Scryfall's.
- Text and Oracle data change rarely: "downloading card data once per week or right after set releases would most likely be sufficient". Prices do not matter here.
- Images are served with `cache-control: public, max-age=31556952` (a year), which is what card-art relies on.

## An offline-first approach (a game night without Wi-Fi)
What `card-art.ts` does for commander art is a good model and is **enough for the card text**: ask once, keep the answer in the phone's own storage (not in the shared database; nothing of it is shared or synced), and without a connection use what is kept. Concretely:
1. **The list.** When Planechase is switched on at the start screen (or on a "Download plane cards" button in Settings), and the phone is online, send the one search above, trim each card to the few fields and keep the list in `localStorage` or Dexie (25 KB). Refresh when it is older than about a week, or by hand; never at game start, never in the way of a game. If it fails, use what is kept; if nothing is kept, Planechase just has no plane cards (the die works without them).
2. **The text** (name, type, oracle text, artist) is then always available offline: a "plane" screen can show it without any image. This is the whole offline guarantee for a game night.
3. **The pictures.** Two levels:
   - *Light (like card art):* show `image_uris.normal` in an `<img>` and let the browser cache keep it (a year). Free and simple, but the browser may drop it, and a plane never viewed online is missing offline; the text fallback covers that.
   - *Full:* when downloading, also fetch the 86 `normal` images into the Cache Storage API (86 x ~107 KB is about **9 MB**; all 151 official cards about 16 MB). Needs `connect-src https://cards.scryfall.io`, and either the service worker or a plain `caches.open()` from the page (the app registers a service worker, `src/app-update.svelte.ts`, but card-art's comment says pictures stay out of it). It is the only way to promise pictures offline; it is also a new store to manage (eviction, "delete downloaded planes").
4. **The die** is plain code: six faces, one chaos, one planeswalker, four blank (CR 901.3a), with the "{1} more each time this turn" cost shown (901.9). It needs no data.
5. **The planar deck** is a shuffled list of the kept cards, one **communal deck** (CR 901.15), no phenomenon rules beyond "at most 2 x players" (901.15a): with 86 cards that is satisfied by picking at random without repeats and leaving the 8 phenomena in; the app does not have to build a legal deck of 10 cards per player.
6. **Nothing of it is saved with the game** (see above), so no change to shared data.

## Open questions for Norman (Planechase cards)
12. **Which cards?** *Recommendation:* the **Planechase Anthology, 86 cards (78 planes, 8 phenomena)**: it is every card of the 2009 and 2012 boxes plus six, with high-resolution images, and it is one search. March of the Machine Commander (50, low-res images) and Doctor Who (40) can be added later as switches, each one more clause in the same search; "all 151" is possible too.
13. **A single table deck, or one per player?** *Recommendation:* **one communal deck on the phone** (CR 901.15), because the phone is the table's: no one needs to own a planar deck.
14. **Text only, or also the picture?** *Recommendation:* show the **card picture, turned to landscape**, with the text as the fallback; and do the **light** picture caching first (the browser cache), the full download only if the group really plays without Wi-Fi. If the group does play offline, the download is a Settings button, about 9 MB, on Wi-Fi.
15. **Do plane visits belong in Chronicle?** *Recommendation:* no. A plane has no effect on who won; it would only need shared-data changes for a statistic nobody asked for.

## Decided with Norman, 2026-12-16

Modes in the rules table (designed in now; only the first three can be started until each is built):

| Mode | Players | Life | Teams | Commander damage | First draw | Turn order balance |
|---|---|---|---|---|---|---|
| Free-for-all | 3–6 | 40 | none | per player | no skip (CR 103.8c); house malus in the balance table | Norman's table |
| Duel | 2 | 40 | none | per player | first player skips (103.8a) | none |
| Two-Headed Giant | 4 | **setting**, default 60 per team | 2 of 2, shared life and turns, poison 15 | **setting**, default **team total** (Wizards' 2HG page); per player as option | first team skips (103.8b) | none |
| Archenemy (later) | 4–6 | **setting**, default 60 vs a shared 60 (CR 904.13); 40 vs 20 each as option | archenemy vs a team with shared turns; poison not shared | per player | no skip; archenemy goes first | none |
| Emperor (later) | 6 | 40 each | two teams of 3; the team loses when its emperor dies | per player | no skip | none |
| Star (later) | 5 | 40 each | none; each seat is a colour of the pentagram, white goes first, your enemies are the two across | per player | no skip | none |

- Emperor: the app records only who the emperors are; range of influence is left to the players.
- Star: the colours are names for the seats only; decks need not be those colours (Star isn't in the CR, and the original article
  sets no deck rule).
- Commander damage is a per-mode field that can be off (for Brawl/Oathbreaker-like modes, which are not planned).
- At most 6 players at one table; stored games may still hold up to 8.
- Not planned: Team vs Team 2v2, Brawl, Oathbreaker, Alternating Teams, Grand Melee.

Planechase:
- Card sets are a **setting**: Anthology (86) on by default; March of the Machine Commander and Doctor Who can be switched on.
- Offline: the card list and text are kept on the phone; pictures are kept once seen, and Settings has a "Download planes" button
  (about 9 MB for the Anthology). The card list is never committed to the repo (Scryfall's terms).
- One communal planar deck on the phone (CR 901.15). Plane visits are not recorded in Chronicle; no change to shared data.
- Built in et-29, below.

## Built (et-29, 2026-12-18)

As planned above, with Norman's pick of the window (P2 with the full text, O3; the window itself in
[battlefield-design.md](battlefield-design.md), "Planechase (et-29)").
- **The list** (`src/ui/plane-cards.ts`): one search, `layout:planar (set:opca or set:who or set:moc)` with `unique=prints`, read page
  after page (176 prints fill two pages; 0.6 s between them, Scryfall's 2 searches a second), trimmed to id, name, type line, oracle text,
  artist, set and the `normal` picture's address, and kept in `localStorage` (`deck-atlas-planes`) with the time it was fetched. All three
  sets are fetched at once, so switching a set on in Settings needs no new request. Asked for when Planechase is switched on at the start
  screen, when Settings › Battlefield › Planechase opens, and by its Refresh; again only once it is a week old. Never as a game starts:
  the start takes the cards kept. If Scryfall fails, what is kept stays.
- **The deck** takes each name once, from the Anthology first, then Doctor Who, then March of the Machine (whose pictures are softer), and
  only from the sets switched on (`deckCards` in `src/core/planes.ts`; the Anthology alone by default). The four cards that look into the
  planar deck (Interplanar Tunnel, Spatial Merging, Pools of Becoming, Stairs to Infinity) are left out for now: 82 Anthology cards.
- **The pictures, full level** (`src/ui/plane-pictures.ts`): the Cache Storage API from the page, a cache of its own (`deck-atlas-planes`,
  which the service worker leaves alone: it deletes only its own caches). A picture is kept once shown; Download planes keeps all of the
  sets switched on, three at a time, with Stop; Remove pictures empties the cache. The window shows the kept copy through a `blob:`
  address. The policy has `blob:` in `img-src` and `https://cards.scryfall.io` in `connect-src` for this (`tests/security-files.test.ts`).
- **Credit:** "Art by …, from Scryfall. ™ & © Wizards of the Coast" under the picture (the picture itself keeps the artist and copyright
  line uncut and undistorted; it is only turned upright), "From Scryfall. …" under the text, and once on the Settings page. See
  [fan-content.md](fan-content.md).
- **The running game** keeps the deck (`planes` in `src/db/running-game.ts`, optional, so games kept before still load); the finished
  game keeps only its yes/no, as before.
