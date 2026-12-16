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

## Game types as data (Norman, 2026-12-16: "this must be nailed now")

More game modes will come (the battle types become orbs on the device, built after this package). Adding a mode must be **adding
one entry to one list**, with no code to change elsewhere, and turn order balance must follow it. So this package also makes the
game types data-driven:

- **One registry** in `src/core/game-types.ts` (today `TYPES`): each type holds everything about it, e.g. label, short description
  ("3 to 6 players"), icon name, player counts, starting life, teams (how seats form teams, or none), whether the first player's
  first draw is the two-player skip, and its **turn order balance rows** (the table above, per player count; none for Duel and
  Two-Headed Giant today). Decide the exact fields from what the code needs; nothing for needs that don't exist yet.
- **Nothing compares type names** outside the registry. Today these do and must ask the registry instead: `hasBalance`, `canHave`,
  `typeFor` (game-types.ts), `GAME_TYPES` in `src/core/records.ts` (keep the stored values as they are), `finish-game.ts` line ~29
  (type from teams/seat count), `running-game.ts` line ~99 (fallback), `Start.svelte` (`teams`), `App.svelte` (`seatLights(…,
  type === 'two-headed-giant')`), `preferences.ts`. Find the rest with a search for the type names.
- A test that adds a made-up type to a copy of the registry (or checks every registry entry) proves the start screen, the bonuses
  and the Settings table follow it without other changes, where that's simple to test.
- Stored data: the type names in saved games and preferences stay exactly the same; phones on an older version must still read
  what newer ones send (an unknown type from a newer phone: say what happens today and keep it safe).
- The Settings fold shows one turn order table per type that has balance, built from the registry.

## Making the registry robust (Norman, 2026-12-16)

- **The rules live in code, not in the database.** Every phone on the same version has the same table: nothing to sync or merge. Only
  when the group may edit it (BACKLOG) does the group store its changes, as one shared record; the code table stays the default.
- **The compiler checks it:** every field of a mode is required, so a mode with a missing field doesn't build.
- **A test checks every entry makes sense:** player counts within 2–6, balance rows only for allowed counts with exactly one cell per seat,
  teams that divide the players evenly, only bonuses the table can show.
- **A game saves its own rules.** When a game starts it stores what each seat got (e.g. which seat scries 2, which has the mana), shared
  like the rest of the game, so changing the table never rewrites history: old and running games show what was really played. Old
  games that saved only `turnOrderBalance: true` read as the rule they were played with (the old 3rd-scry-1 / last-mana rule); say how.
  This is a change to shared data: document it in `docs/data-and-sync.md` and say what an older phone does with it.
- The Settings fold is built from the registry, so it can't go out of date.

## The complete rules table and the scaling review (Norman, 2026-12-16)

- **The modes and their rules** are decided in `docs/game-modes-research.md`, section "Decided with Norman". Put all six modes in the
  registry; Archenemy, Emperor and Star are listed but can't be started yet (the registry says so). Build now only what the three
  startable modes need, but give the registry the fields the table there shows (teams and what they share, poison limit, commander
  damage per player / team total / off, first-draw skip, who goes first, balance rows), so the later modes are data plus their table code.
- **Settings for rule variants:** Two-Headed Giant's starting life (default 60) and commander damage (default **team total**, per player as
  option). Team total changes how the player window sums commander damage in 2HG: build it. A game saves the variant it was started with,
  like `turnOrderBalance`. Archenemy's setting comes when Archenemy is built.
- **From `docs/scaling-review.md`, with this package:** finding 2 (an update mid-game throws the running game away: upgrade from version 3
  instead, with a test loading a version-3 game), finding 3 (replays use today's rules; `used` in `table.ts` is one flag for the table, so
  the first scry hides the second at 5–6 players: per seat, and a test that replays saved example games), finding 4 (keep `type` in the
  running game's setup; don't infer it from seat count; "has teams" must not stand for all 2HG rules), finding 5 (store each seat's
  bonuses as a new top-level game field, and add the rule to `docs/data-and-sync.md`: new things go in new top-level fields, never into
  `result`, a seat or an existing kind of entry; a game an older phone can't read is still left out with "update", as today), finding 7
  (player counts from the registry, a test that every count has a layout, tests loop over the registry; 6 is the maximum), and the
  hand-written bonus labels ("Scry 1" in 6 places).
