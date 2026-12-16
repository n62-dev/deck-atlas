# Turn order balance from one table (Norman, 2026-12-16)

Today `bonusesAt` in `src/core/turn-order.ts` is hard-coded: the 3rd player scries 1, the last player (from 4 players) gets the mana
emblem. That is wrong for 5 and 6 players. Norman's rule is this table:

| Seat (turn position) | 3 players | 4 players | 5 players | 6 players |
|---|---|---|---|---|
| 1st | malus* | malus* | malus* | malus* |
| 2nd | scry 1 | – | – | – |
| 3rd | mana | scry 2 | scry 1 | – |
| 4th | | mana | scry 2 | scry 1 |
| 5th | | | mana | scry 2 |
| 6th | | | | mana |

\* Draws 7, plays turn 1, draws the extra card after turn 1 ends. A house rule (in multiplayer Commander nobody skips the first draw).

Decided with Norman:
- **mana** is the existing emblem: one mana of any colour, once per game, a button on the tile used up by a tap. Not a Treasure token.
- **Scry 1 / scry 2** work as "Scry 1" does today: on that player's first turn, a button that lights up on their turn and goes when
  tapped or when that turn ends. The button shows the number.
- **The malus** shows only in the Settings table, not at the table.
- **The table is the single source.** Put it in `src/core` as data (seat → bonus per player count, per game type), and make the
  start screen's place pills, the bonus buttons at the table (`bonusesLeft` in `src/core/table.ts`), the timeline and the Settings
  table all read it. No other place may know which seat gets what. Norman wants it robust for any game type and number of players:
  today only Free-for-all with 3–6 players has balance (`hasBalance`); other types and counts have no row and get nothing, and adding
  one later must be adding data, not code. The table's shape should be reusable when players may edit it later (BACKLOG).
- **Settings:** next to the "Turn order balance" switch, a fold (e.g. "How turn order balance works") that opens this table and the
  malus footnote. Not shown plainly.

Mind stored data (`docs/data-and-sync.md`): the `scry` and `bonus-mana` timeline entries, games that finished with the old rule, a game
running on a phone while the app updates, and phones on an older version. Say what each sees. Ask (stop and report) if keeping a
running or finished game right needs a change to shared data.

Check every first player and both directions at 3 to 6 players in `e2e/table-fit.spec.ts` (scry 2 is wider than scry 1). Write the
decisions into `docs/battlefield-design.md` ("Turn order balance"). Report what Norman should try on the phones.
