# Chronicle design

For steps 3 and 7 of [the plan](../PLAN.md). Chronicle holds everything about games that are over: the ranking, the list of
games, adding a game, and a page for each player. **Agreed** comes from Norman (2026-12-15, after an analysis
with the group's real games and simulations); **Proposed** waits for his answer. There are no mockups yet. All names are made up.

## Ranking

The analysis behind it, with a prototype, is in `../deck-atlas/playgroup/ranking-analysis/`. It has real names, so it stays out of
this repo. Where it differs, this document holds.

### The number
Agreed
- Players and decks are ranked by their **win rate at a table of 4**, always with the real record beside it: `40%, 7 of 16`.
  Three-player games are easier to win, so 50% there counts like 40% at a table of 4.
- With one table size chosen, it is the plain win rate at that size.
- A place and a percentage need **5 games**. Players and decks with fewer stand below the others with only their record, `1 of 3`.
- A deck's number counts **only the games its owner played with it**. Games others played with it are on the deck's page under
  "Played by others". A win always counts for whoever played. There is no switch and no "doesn't count" mark.
- A line on the screen says that after few games one evening can swap places. With 16 games, luck alone often makes gaps
  as big as the real ones.

**The formula.** `s` is how strong someone is compared with one average opponent, so their chance to win against `n − 1`
opponents is `s / (s + n − 1)`. Find the `s` whose chances, added up over all games, give the number of wins. Show `s / (s + 3)`.
No wins is 0%, only wins is 100%. Each column is the same strength:

| at a table of 4 | 10% | 15% | 20% | **25%** | 30% | 35% | 40% | 50% | 60% |
|---|---|---|---|---|---|---|---|---|---|
| 2 sides | 25 | 35 | 43 | **50** | 56 | 62 | 67 | 75 | 82 |
| 3 sides | 14 | 21 | 27 | **33** | 39 | 45 | 50 | 60 | 69 |
| 5 sides | 8 | 12 | 16 | **20** | 24 | 29 | 33 | 43 | 53 |
| 6 sides | 6 | 10 | 13 | **17** | 20 | 24 | 29 | 38 | 47 |

*Example:* Ada won 7 of 16 games, 6 of them at tables of three and 10 at tables of four. Is that 40%? 40% at four is 50% at three,
so you would expect 6 × 50% + 10 × 40% = 7 wins. That matches, so Ada's number is 40%. Plain wins ÷ games would say 44%.

**Why this one.** It was compared in simulated groups of five with uneven attendance:

| Compared with | Why not |
|---|---|
| Plain win rate | favours whoever plays at small tables: of two equally good players, the one always at tables of three is ahead 9 times out of 10 after 100 games. Converted it is 50:50 |
| The old +/− (wins above par) | a total, so playing more often moves you up or down by itself |
| Wins ÷ fair share | nearly the same order, but passes 100%, and a win can lower it |
| Elo, strength models | hardly a better order, nobody can check them, and correcting an old game moves people who weren't in it |
| Final places | only help if places follow skill, and old and entered games don't have them |

It still assumes average opponents. And any fair number over several table sizes has to count three-player wins as easier; the
old +/− did that too. What is gone is points per game.

### Views
Agreed

| View | Question it answers | Where |
|---|---|---|
| Players | Who is doing best? | Chronicle, first screen; your own row stands out |
| Decks | Which deck does best in its owner's hands? | the other half of the switch |
| Player page | With which of my decks, at which table sizes, and against whom? | tap a player; this is "only my decks" |
| Deck page | How is this deck doing, and who else played it? | Atlas; tap a deck anywhere |

**Two filters,** on the two lists only. Pages always show all games.
- **Table size:** all, or one of the sizes that occurred.
- **Year:** appears once there are games from two years.

```
 Players | Decks        All games v     Ada                    40% at a table of 4
 -----------------------------------    7 of 16                          1st place
 Win rate at a table of 4        (?)    Table size
 1  Ada     you     40%     7 of 16       3 players       50%     3 of 6
 2  Brik            27%     3 of 11       4 players       40%    4 of 10
 3  Cleo            15%     2 of 14     My decks
 Fewer than 5 games                       ...
    Dora                     1 of 3     Borrowed decks
 After few games, one evening             ...
 can swap places.                       Against       games     Ada    they
```

Left out: sortable columns, filters for owner, archetype, format, night, "with player" and minimum games, streaks, trends, a
head-to-head matrix. One evening is answered by the list of games.

**How games are won** stays in the plan: what knocked players out, from live games. What exactly it shows is still open.

### Rules for special cases

| Case | Rule | State |
|---|---|---|
| Duel, Two-Headed Giant | two sides. Everyone on the winning side gets a whole win | agreed with the number |
| Draw | stays in the list of games, the ranking leaves it out for everyone at the table | agreed |
| Nobody knows who won | the same | proposed |
| Same percentage as shown | same place: 1, 1, 3 | proposed |
| Guest | an ordinary player, below the line until 5 games. Their games count for the others | agreed with the number |
| Seat without a player or deck | can't be saved | agreed |
| Merged player or deck | counts as the one it was merged into, also as the owner of a deck | as built |
| Deleted game | doesn't count | as built |
| Deleted player or deck | still counts | as built |

### How it is built
Built in step 3b, in `src/core/ranking.ts`, with the proposed rules above. Plain functions in `core`, no browser, Svelte or database. Games become one flat list with a result per seat; every view is
**choose results, then count**. Nothing is stored or cached: 3,000 games took 17 ms on a computer (not measured on a phone).

```ts
interface Result {                  // one seat of one game
  game: string; playedAt: number
  sides: number; side: number       // 4 sides in a four-player game, 2 in Two-Headed Giant
  player: string | null; deck: string | null; owner: string | null
  won: boolean
}
interface Filter { sides?: number; year?: number }
interface Row { id: string; games: number; wins: number; rate: number; place: number | null }

resultsOf(games, players, decks): Result[]   // the only place that knows deleted, merged, draws and undecided
pick(results, filter): Result[]              // the only place that filters
winRate(results, table = 4): number          // the only place with the formula
ranking(results, keyOf, table = 4): Row[]    // group, count, place
```

| View | Call |
|---|---|
| Players | `ranking(results, r => r.player)` |
| Decks | results where `owner === player`, by deck |
| One player's decks | the same, for one owner |
| Decks someone borrowed | their results where `owner !== player`, by deck |
| A deck "played by others" | its results where `owner !== player`, by player |
| Table size 3 chosen | `pick(results, { sides: 3 })`, then `table = 3`, which gives the plain win rate |

- `winRate`: try the middle between 0 and 1, count the expected wins, keep the half that fits, about 30 times. It never falls after a win.
- **A filter only says which games count, never how.** Screens hand over a `Filter` and draw rows. A new filter is one field, one
  line in `pick` and one row of chips; it has to answer a real question.
- Tests: the table and the example above; one table size gives wins ÷ games; a win never lowers the number; correcting a game never
  moves anyone who wasn't a winner before or after; a borrowed game changes the player and not the deck; every special case.

## List of games

Agreed
- In Chronicle, not in Battlefield. Grouped by night; a night runs until 6 in the morning.
- In a finished game only the winning move and the description can be changed (Norman, 2026-12-15). Everything else has to be right before it is
  saved. Two phones recorded the same game, or the winner is wrong: see "Who may change what" in [data-and-sync.md](data-and-sync.md).

Proposed: each night is one line with its date and the wins per player; a tap on a game shows it.

## Adding a game

Agreed
- For games nobody recorded live: players (2 to 8) with their decks, who won or a draw, the date (today unless changed), and an
  optional note. Everyone plays for themselves, or it is a duel.
- Once saved it is final, like a live game. So Save first shows the game in one sentence and asks.

```
 Add a game                     Tue 15 Dec v
 Ada        Cog Regent               [ won ]
 Brik       Tide                     [     ]
 Cleo       Vale                     [     ]
 + player                           [ draw ]
 Note (optional) ___________________________
                                    [ Save ]
```

- Players and decks are chosen as on the game table, including "someone new" and a new deck.

Left out: entering team games, Emperor, Star and Archenemy; turns, life and places of an entered game; renaming a deck across
games (decks are records, so one correction is enough); correcting the result of a saved game; merging two recordings of the same game.
