# Chronicle design

For steps 3 and 7 of [the plan](../PLAN.md). Chronicle holds everything about games that are over: the ranking, the list of
games, and a page for each player and each game. Everything below is **Agreed** by Norman (2026-12-15, after an analysis
with the group's real games and simulations; the mockups on 2026-12-16). All names are made up.

| Screen | Mockup | State |
|---|---|---|
| Ranking of players and decks, with both filters | `mockups/3-atlas.html` → Chronicle; `chronicle.js` | approved 2026-12-16 |
| Player page | `mockups/chronicle-pages.js`, tap a player | approved 2026-12-16 |
| List of games, one tile per night | `mockups/games-tab.js`, Games A | Norman's pick 2026-12-18, built (fb-10) |
| A game's page | `mockups/chronicle-pages.js`, tap a game | approved 2026-12-16 |
| How the number works (the "?") | `mockups/chronicle.js`, `explain` (a first try, not built) | three sentences, built 2026-12-18 (et-42) |

The mockups use the example group in `mockups/example-group.js`, whose numbers come from the formula below; `mockups/chronicle-games.js` makes up
turns, knock-outs and winning moves. `node mockups/check-chronicle.mjs [folder]` tries them in Chromium, with pictures.

## Ranking

The analysis behind it, with a prototype, is in `../deck-atlas/playgroup/ranking-analysis/`. It has real names, so it stays out of
this repo. Where it differs, this document holds.

### The number
Agreed
- Players and decks are ranked by their **win rate at a table of 4**, always with the real record beside it: `40%, 7 of 16`.
  Three-player games are easier to win, so 50% there counts like 40% at a table of 4.
- **Only Free-for-all counts, 3 to 6 players together** (Norman, 2026-12-25; it changes the rule of 2026-12-15). `ranked` in the list of modes
  (`src/core/game-types.ts`) says so, `rankedOf` in `src/core/ranking.ts` picks them. Duel, Two-Headed Giant and later modes stand as plain records
  under **Other games** on the player's and the deck's page (`otherGames`, `src/ui/OtherGames.svelte`; mockups/archenemy.html); Archenemy has two lines,
  "As archenemy" and "Against the archenemy". They stay in Games, the nights and "Wins tonight". Everything else that shows a record counts
  Free-for-all: table sizes, decks, Against, Atlas. A deck played only in other games has a dash for its record, not "No games".
- With one table size chosen, it is the plain win rate at that size. With several chosen (fb-9), the plain win rate over the games at those
  sizes, wins ÷ games: the table-of-4 maths would need a reference size, and Norman picked the plain rate (2026-12-18). The "?" says so.
- A place and a percentage need **5 games**. Players and decks with fewer stand below the others with only their record, `1 of 3`.
  The same holds on the pages: a table size or a deck with fewer than 5 games shows only its record.
- **Order and places** (Norman, 2026-12-16): the higher percentage as shown first. At the same percentage, **fewer games** first (the same
  wins in fewer games is the better result). Only the same percentage and the same number of games share a place, and the next one is skipped,
  as in sports: 1, 1, 3.
- A deck's number counts **only the games its owner played with it**. Games others played with it are on the deck's page in its
  "Last games" and under "All games" (fb-9; "Played by others" went). A win always counts for whoever played. There is no switch and no "doesn't count" mark.
- With 16 games, luck alone often makes gaps as big as the real ones. The line under the list that said so ("Few games: one evening can
  swap places.") went on 2026-12-18 (et-42); the "?" by the ranking explains the number in three sentences.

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
| Decks | Which deck does best in its owner's hands? | the second part of the switch; your own decks have their owner in blue |
| Games | What happened on a night? | the third part of the switch, see "List of games" |
| Player page | With which of my decks, at which table sizes, and against whom? | tap a player; this is "only my decks" |
| Deck page | How is this deck doing, and who else played it? | Atlas; tap a deck anywhere |

Chronicle's first screen has **one switch: Players | Decks | Games** (2026-12-16). Players is open first.

**Filters and sorting,** in the filter window beside the switch (et-45, as Atlas's; fb-9). Pages don't follow the chips. Players and Decks
have Table size, Year and Sort; Games has its own Player, Deck, Table size and Year (see "Filters and sorting (fb-9, built)").
- **Table size:** circles "3", "4" and so on under the heading "Table size", for the sizes that occurred (in the ranking those of
  Free-for-all; in Games the number of players, so 4 in Two-Headed Giant); chosen, the page shows "Table of 3".
  Nothing chosen is every size; a second tap on the chosen chip unchooses it (et-44: "All tables" and "All years" went).
- **Year:** appears once there are games from two years, newest first.

**The player page** shows the total with the place, then a row per table size, other games, their own decks, the decks they borrowed, and **Against**:
for every opponent the games both played and how many each of them won. A teammate in Two-Headed Giant isn't an opponent.

```
 [ Players ][ Decks ][ Games ]          Ada
 (Table of 3) (Table of 4)               40%                         1st
 Win rate at a table of 4        (?)    at a table of 4 · 7 of 16    place
 1  Ada     you     40%     7 of 16     Table size
 2  Brik            27%     3 of 11       Table of 3      50%     3 of 6
 3  Cleo            15%     2 of 14       Table of 4      40%    4 of 10
 Fewer than 5 games                     Own decks ...
    Dora                     1 of 3     Borrowed decks ...
 After few games, one evening           Against       games     Ada    they
 can swap places.                         Brik           9        4       3
```

Left out: sortable columns, filters for owner, archetype, format, night, "with player" and minimum games, streaks, trends, a
head-to-head matrix. One evening is answered by the list of games.

**How games are won** stays in the plan: what knocked players out, from live games. What exactly it shows is still open.

### Rules for special cases

| Case | Rule | State |
|---|---|---|
| Duel, Two-Headed Giant, Archenemy, Emperor, Star | not in the ranking; a line under "Other games", where everyone on the winning side gets a whole win, in Star also both of two winners | Norman, 2026-12-25 |
| Draw | stays in the list of games, the ranking leaves it out for everyone at the table | agreed |
| Nobody knows who won | can't be saved: a game has a winner or a draw (Norman, 2026-12-16). An old game like that stops the moving script, which names it; Norman fixes it on the old page | built in step 7a |
| Same percentage as shown | fewer games first; the same games too share a place: 1, 1, 3 | built in step 7a |
| Guest | an ordinary player, below the line until 5 games. Their games count for the others | agreed with the number |
| Seat without a player or deck | can't be saved | agreed |
| Merged player or deck | counts as the one it was merged into, also as the owner of a deck; two records of one player in the same game count once (stats-10) | as built; merging in the app since et-30 |
| Deleted game | doesn't count | as built |
| Deleted player or deck | still counts | as built |

### How it is built
Built in step 3b, in `src/core/ranking.ts`; order, places and games without a winner as above since step 7a. Plain functions in `core`, no browser, Svelte or database. Games become one flat list with a result per seat; every view is
**choose results, then count**. Nothing is stored or cached: 3,000 games took 17 ms on a computer (not measured on a phone).

```ts
interface Result {                  // one seat of one game
  game: string; playedAt: number
  sides: number; side: number       // 4 sides in a four-player game, 2 in Two-Headed Giant
  player: string; deck: string; owner: string | null
  won: boolean
}
interface Filter { sides?: number[]; year?: number }   // any of the sizes (fb-9)
interface Row { id: string; games: number; wins: number; rate: number; place: number | null }

resultsOf(games, players, decks): Result[]   // the only place that knows deleted, merged and draws
pick(results, filter): Result[]              // the only place that filters
winRate(results, table = 4): number          // the only place with the formula; table null: the plain rate
ranking(results, keyOf, table = 4): Row[]    // group, count, place
```

| View | Call |
|---|---|
| Players | `ranking(results, r => r.player)` |
| Decks | results where `owner === player`, by deck |
| One player's decks | the same, for one owner |
| Decks someone borrowed | their results where `owner !== player`, by deck |
| Table size 3 chosen | `pick(results, { sides: [3] })`, then `table = 3`, which gives the plain win rate |
| Table sizes 3 and 4 chosen | `pick(results, { sides: [3, 4] })`, then `table = null`, the plain win rate over both |

- `winRate`: try the middle between 0 and 1, count the expected wins, keep the half that fits, about 30 times. It never falls after a win.
- **A filter only says which games count, never how.** Screens hand over a `Filter` and draw rows. A new filter is one field, one
  line in `pick` and one row of chips; it has to answer a real question.
- Tests: the table and the example above; one table size gives wins ÷ games; a win never lowers the number; correcting a game never
  moves anyone who wasn't a winner before or after; a borrowed game changes the player and not the deck; every special case.

### Built in step 7b

The ranking, on 2026-12-17. Tried in Chromium with made-up groups, also the switch, the chips and deck rows pressed with several fingers at
once (`e2e/chronicle.spec.ts`).
- **Where:** `src/core/standings.ts` reads the games once (`gamesOf`: the count, the nights, the chips' table sizes and years, whose phone it
  is) and makes the rows for a view and a choice of chips (`standings`), with `ranking` and `deckRanking` from `src/core/ranking.ts`. The
  screen is `src/features/chronicle/Chronicle.svelte` with `RankRow.svelte`; it reads `readGames` from `src/db/standings.ts`.
- **The evening a game belongs to** is `eveningOf` in `src/core/evening.ts`: the day its night began, by the phone's clock; before 6 in the
  morning it is the day before. `pick` takes the year from it, so a game at 00:20 on 1 January counts for the old year (Norman, 2026-12-16).
  The list of nights (7d) uses the same function; the "N games on M nights" under the heading already does.
- **Chips:** the table sizes and years come from games that count (not deleted, not drawn), so no chip finds nothing; the year row appears
  with a second year, newest first. The view and chips are kept while the app runs, so back from a deck's page finds them as they were; a
  chip that no longer occurs (another group) counts as not chosen.
- **Rows** as in the mockup: place, name, percentage, record. Your own row has a blue frame and "you"; your decks have their owner in blue.
  Below "Fewer than 5 games" only the record, most games first. When nobody has 5 games: "Nobody has 5 games yet." (or "with this choice").
  A deck row has its commander art (the lookup of 6f).
- **A deck** opens its page in Atlas, through `src/App.svelte` (`openDeckFrom`). Back, the page's own or Android's, returns to Chronicle;
  so does deleting the deck there. A player's row opens the player page (7c).
- Left out: Games in the switch (7d) and the "?" beside the heading (its backlog task).
- **Checked against the old page** until moving day: a test moved a made-up backup over with the script and compared every player's and
  own deck's games and wins with the old page's standings (less the one draw, which the old page counted and the app leaves out). Script and
  test went with step 8 (in git at 0f55a28).

### Built in step 7c

The player page, on 2026-12-17. Tried in Chromium with a made-up group, also player rows and Against pressed with several fingers at once
(`e2e/player-page.spec.ts`).
- **Where:** `playerPage` and `against` in `src/core/player-page.ts`, with tests (Two-Headed Giant, draws, a merged player); the screen is
  `src/features/chronicle/PlayerPage.svelte`, which reads `readPlayerPage` from `src/db/standings.ts`. Its rows are `RankRow.svelte` without
  the place column.
- **As in the mockup:** the total with the place in the ranking of all Free-for-all games ("52%, at a table of 4 · 5 of 8 games, 1st place"; below 5 games
  "1 of 3, won · a place needs 5 games"; without games "No games yet."), a row per table size with the plain win rate there, own decks
  most games first, also those without games ("No games"), borrowed decks with "Tobin's" under the name, and Against with the columns games,
  the player's name and "they". Pages count all Free-for-all games; the chips stay as they were for the ranking.
- **Decided while building** (easy to change): Against leaves draws out, as the ranking does and as the mockup counted. An opponent seen in
  one game twice, as two records merged later, counts once; a player is never their own opponent. A deleted own deck is listed only if it
  has games. Ties in the lists go by name.
- **The way back:** Chronicle's pages lie above the ranking, which keeps its place underneath. A tap on a player in the ranking opens their
  page; a tap on an opponent in Against opens theirs on top, as in the mockup. Back, the page's own or Android's, closes the newest page, the
  last one to the ranking with its chips. A deck opens its page in Atlas, and back from there returns to the player's page. Leaving
  Chronicle another way (the way back, a tab) closes its pages. App.svelte keeps this in `src/chronicle-screens.svelte.ts`; step 7d's
  game page can be one more kind of page there.

### Built in step 7d

Games, on 2026-12-17. Tried in Chromium with a made-up group, also nights, games and names pressed with several fingers at once, and with
two simulated phones over the Wi-Fi (`e2e/games.spec.ts`).
- **Where:** the nights are `nightsOf` in `src/core/nights.ts`, a game's page `gamePage` in `src/core/game-page.ts`, both with tests
  (midnight, 05:59, 06:00, both changes of the clocks; places, a draw, Two-Headed Giant, a game from the old page, merged and borrowed).
  The screens are `GameList.svelte` and `GamePage.svelte` (with `GameNotes.svelte` for the two cards that can change) in `src/features/chronicle/`, which read `readNights` and `readGamePage` from
  `src/db/standings.ts`. Chronicle's pages share their frame (Back, title, headings, cards) in `Page.svelte`. The words a game's page shares
  with Battlefield's end screen (how a player went out, the types of winning move, "Anna, Ben and Cy") moved to `src/ui/game-words.ts`.
- **The list** as in the mockup: newest night first, a year heading once the nights span two years, a night's games in the order they were
  played. A tap opens a night's games below it, one night at a time, and a second tap closes it; the open night is kept while the app runs,
  like the chips. A night's wins count each teammate in Two-Headed Giant once, and a player who sat there twice as two records merged later
  once. Deleted games are left out.
- **A game's page** as in the mockup. Places come from replaying the timeline (`placesOf`, as on the end screen), so a live game shows them;
  one from the old page has no timeline and so no places. Those who drew have "=" for their place. A player who went out before anyone was
  chosen to go first shows "out" without a turn (turn 0). The times are by the phone's clock, the title is the night's date.
- **Changing:** "Add" or "Change" opens the card's field, focused; Save writes only what changed (the winning move, its type, the note) with
  `edit`, so it is shared like any edit and the newest wins per field; Cancel keeps what was there. Anyone may, also someone who wasn't at
  the table. The note's field grows with its text, also one opened with a long note, as on the end screen (2026-12-19). "Saved" shows for a moment, as in Atlas. Back, Android's or Safari's, closes an open card as Cancel does, and the page stays (et-5).
- **The way back:** a game's page is one more kind of Chronicle page (`ChroniclePage` in `Chronicle.svelte`). A player's name opens their
  page on top, a deck its page in Atlas; back, the page's own or Android's, goes one screen at a time, to the list with its night still open.
- **Decided while building** (easy to change): the deck names of a Two-Headed Giant's winners in a list line are joined with "+", as in the
  mockup; the type chips are offered for a draw too; a note keeps its line breaks.
- **The art line** (Norman, 2026-12-17): the deck standings show small art without the artist, so "Art from Scryfall. ™ & © Wizards of the
  Coast" stands once at their foot, under the line about luck (`src/ui/ArtCredit.svelte`, as in Atlas). Decided while building: only with
  Decks, since the players' rows have no art. Artist names are on the deck's page.

### Merging players (et-30)
Norman, 2026-12-17, from `mockups/merge.html`; the rules are "Merging duplicates" in [data-and-sync.md](data-and-sync.md#merging-duplicates).
- **"Merge with another player"** at the end of every player's page, with "If Tobin was added twice." under it. It opens a page
  (`src/ui/MergeFlow.svelte`) with every other player, those with the same name first; one who played in the same game is greyed with "Played
  together · 3 Nov", and one that neither of the two may merge on this phone says so. A tap shows the two side by side, "Which one stays?"
  (the one that can't be merged away, then the one that uses the app, then more games), and "Merge these two players?" with what happens,
  "This can’t be undone, on any phone.", the red "Merge for good" and "Keep both". Back goes one step back.
- **The notice** in Chronicle: "Two players are called Tobin." when two players have exactly the same name and never played together, once
  per pair and phone, with Check (the two side by side) and Close, "Every player and deck has merge options on its page.", and the switch
  "Mention possible duplicates", the same as in Settings → Display (et-34; it was two buttons, Keep mentioning / Don't mention again).

### Polish, first round (et-34)
From the polish audit (et-23, P4, P7, P8), with Norman's "use good default decisions" (2026-12-18).
- **No games yet** is Atlas's empty card (`src/ui/EmptyCard.svelte`): "Games show up here once they’re finished at the table." and **Start
  a game**, which opens Battlefield's start table, as the way back's Battlefield does.
- **No group yet:** the card that Battlefield and Atlas show too (`src/ui/NoGroup.svelte`), see "Polish (et-34)" in
  [groups-design.md](groups-design.md#10-built-several-groups-et-28-2026-12-17).
- **The decks' small squares** without a picture show the deck's style colours and its first letter, as in Atlas (see "Polish, first round
  (et-34)" in [atlas-design.md](atlas-design.md)).

### Polish extras (et-39)
From the polish audit (et-23, P10, P11), Norman's picks of 2026-12-18.
- **The chips for table size and year** fade out at the edge where the row goes on, as Atlas's (see "Polish extras (et-39)" in
  [atlas-design.md](atlas-design.md)).
- **Long names in the ranking** (P11): a deck's or player's name takes a second line before it is cut with "…" ("Thrasios + Tymna"); the
  owner's line stays under it. Below 300 px wide (Chrome's zoom) a deck's name wraps without a limit, as before (et-17).

### Norman's test, 2026-12-18 (et-42, built)

- **The count beside the title:** "Chronicle  42 games · 9 nights", smaller and grey on the title's line, as Atlas's "18 decks".
- **"Few games: one evening can swap places." goes.**
- **"Win rate at a table of 4" / "Win rate at tables of 4" goes** (the chip says the size). Instead a small "?" by the ranking explains it
  in two or three sentences, not a page: the win rate is how often a deck (player) wins, worked out for a table of 4 so that games at other
  sizes count fairly; with a table size chosen it is the plain win rate there; below 5 games there is no place yet. This settles BACKLOG's
  "Explaining the number in Chronicle" (Norman: brief, not a full page).
- **Below 5 games:** the group under the ranking is folded, **"Other · 7"**, as Atlas's "Other"; opened, a small grey line "Fewer than 5
  games, no place yet" and the rows. Decks and Players alike.
- **Players:** your own row stays blue; the "you" line under your name goes.
- **Table of 4: the decks' pictures are indented.** Norman saw the art moved in from the left with a table size chosen; find why and line
  them up with the other rows.
- **Games, a night opened and closed:** a chevron (› closed, ⌄ open) shows that it opens. The games under an open night are indented, each
  joined to the night by a faint "L" line (a thin vertical line from the night down, a short branch to each game; barely visible, `--line`).
  The open night's box is made clean: no heavy box round the games, the night's row and its games read as one quiet group.
- **Filters:** the same new filter UI as Atlas (mockup first, `mockups/filters.html`). Not built yet: the chips are as they were.
- **No swipe** between Games, Decks and Players for now (BACKLOG); the app's tabs never switch by swipe. (Since et-48 there is one, see "Swipe".)

**Built** on 2026-12-18, all but the filters. Tried in Chromium at 412x915, 390x844, 360x640 and Chrome's 150 and 200 %, also "Other", the
"?" and the chips pressed with several fingers at once (`e2e/chronicle.spec.ts`, `e2e/games.spec.ts`, `e2e/zoom.spec.ts`).
- **The count** "42 games · 9 nights" is on the title's line (`.head` in `Chronicle.svelte`, baseline-aligned, 14 px grey); where the two
  don't fit (Chrome's zoom) the count goes under the title.
- **The "?"** (`Help`, "About the win rate") stands at the right above the ranking, over the percentages, where the heading was. Since
  fb-7 (Norman) it ends a narrow soft line (12 px) over Players and Decks: "Win rate" over the percentages, "Won" over the records ("7 of
  16"), the "?" just past the rows' edge with its 48 px tap area; no row holds the "?" alone. Games has no such line. Its three
  sentences: "The win rate is how often a player (deck) wins, worked out for a table of 4 so that games at other table sizes count fairly.",
  "With a table size chosen, it is the plain win rate there.", "Below 5 games there is no place yet."
- **The ranking under the chips** moved to `src/features/chronicle/RankList.svelte` (the "?", the rows, "Other", the art line), which keeps
  `Chronicle.svelte` under 300 lines.
- **"Other"** is a `<details>` with Atlas's look ("Other" and the number in a grey pill, no marker, as Atlas's), folded; opened, "Fewer than
  5 games, no place yet" and the rows. Since fb-7 (Norman) the line is gone: each row has a small soft dot centred where the place stands,
  and the "?" says "A dot instead of a place means fewer than 5 games, no place yet."  Decided while building: it opens by itself when nobody has a place (the screen would show nothing
  else), and an "Other" opened by hand stays open while the app runs, like the chips, so back from a deck's page finds it open.
- **"you"** is gone; your own row keeps its blue frame, your decks their owner in blue.
- **Why the pictures were indented:** a row without a place kept an empty place column (24 px and a gap), so its picture started 34 px in
  from the row's left. With a table size chosen most decks have fewer than 5 games there, so most rows had the gap. Rows without a place now
  have no place column (`RankRow.svelte`): in "Other" a picture starts at the row's left, as in Atlas's list and on a player's page; ranked
  rows keep the place, and their pictures line up with each other with or without a chip.
- **Nights** (`GameList.svelte`): only the night's line is a tile, with a chevron at its right (› closed, turned a quarter to ⌄ open). An
  open night's games lie on the page without a box, indented 22 px; a 1 px line in `--line` runs down from the night's tile, below the
  date, with a short branch (rounded corner) to each game and ends at the last one. A pressed game lights up as before. At Chrome's 200 %
  the chevron stays at the night's right.

### Swipe (et-48, built)

Norman, 2026-12-18: a sideways swipe moves between Players, Decks and Games, in the switch's order; never between the app's areas, and not
on a player's or a game's page.
- **Follows the finger,** like a photo gallery: what lies under the switch (chips and list, or the nights) moves with the finger; lifted
  after a quarter of the screen's width, or a quick flick (30 px in under a quarter second), it slides out, the next view slides in and the
  switch's pressed part changes; otherwise it snaps back. The finger going left goes on to the next view (Players → Decks → Games). Past
  Players or Games it moves a quarter as far as the finger and snaps back. With Reduce motion nothing moves; the view only changes.
  The next view isn't drawn during the drag, only once it slides in (one list at a time, light on older phones); Norman keeps it so
  (2026-12-18), seeing it during the drag would be about 1 to 1½ hours more.
- **Vertical scrolling wins:** the direction is decided after 10 px, sideways only when more across than down. The list has
  `touch-action: pan-y`, so the browser scrolls a vertical move itself and the swipe never starts. A row of chips that scrolls sideways
  (it fades at its edge) keeps its own sideways scroll; one that fits passes the swipe on.
- **Each view keeps its own scroll position** while the app runs, whether reached by a swipe or the switch. Decided while building: the
  switch too, so the two ways land the same.
- **Nothing else changes:** a second finger cancels a swipe (it snaps back), so two fingers never switch, nor open a page; a swipe opens
  nothing under the finger; a tap on rows, chips, the switch, "?", "Other" and a night does what it did. A swipe that starts in the "?"
  panel is the panel's. Not with a mouse.
- **Decided while building:** only the shown view moves, not the next one beside it, so the neighbour appears as it slides in (keeps
  `Chronicle.svelte` simple; the switch's markup unchanged). A swipe while the last one still slides in (about 0.3 s) is ignored.
- **How:** `src/ui/swipe.ts` (the `swipe` action, with `directionOf` and `stepOf` tested in `swipe.test.ts`; Atlas uses it too); in
  `Chronicle.svelte` the list's wrapper is what moves. Tested in `e2e/chronicle-swipe.spec.ts` (Chromium only: WebKit can't move a finger in
  Playwright).

### Design kit (et-44, built)

Norman's picks of 2026-12-18 (`docs/ui-kit.md`). Tried in Chromium at 412x915, 412x840, 390x844, 360x640 and Chrome's 200 %, with a group
of 5 and one of 6 players with 60 games (`e2e/chronicle.spec.ts`, `e2e/scroll-leftovers.spec.ts`, `e2e/kit.spec.ts`).
- **The head stays:** the title with its count and the switch Players | Decks | Games stay at the top while the ranking or the nights
  scroll under them (S8, a big group); not on a window lower than 440 px, as the top bar. The chips scroll with the list (et-45's filter
  button will join the head).
- **Chips** are the kit's: 40 px, round, grey, blue when chosen. "All tables" and "All years" are gone: nothing chosen is all, and a second
  tap on the chosen chip unchooses it. They still say "Table of 3", not "3": et-45's filter window gives them a label.
- **"Other" rows keep an empty place column** (Norman, after et-42), so every picture, ranked or not, starts at the same place: this takes
  back et-42's "rows without a place have no place column", which had put the pictures at the row's left in "Other".
- **Folds:** "Other" is `Fold.svelte` (› closed, ⌄ open, at the end of the line), as Atlas's; the nights already were.
- **A game's and a player's page** have the shared top bar ("‹ Back", the title); on a game's page the winning move and the note are written
  in the kit's fields with "Cancel" quiet and "Save" blue, "Add" and "Change" blue links.

### Filter window (et-45, built)

Norman picked design A of `mockups/filters.html` on 2026-12-18; the same window as Atlas's (see "Filter window (et-45, built)" in
[atlas-design.md](atlas-design.md)). Tried in Chromium with a made-up group, also the switch and the filter button, and two table sizes,
pressed with several fingers at once (`e2e/filters.spec.ts`, `e2e/chronicle.spec.ts`, `e2e/chronicle-swipe.spec.ts`).
- **The filter button** stands right of Players | Decks | Games, in the head that stays at the top. Since fb-9 also on Games, with
  its own kinds (until then only on Players and Decks).
- **The window:** Table size as circles (read out as "Table of 3"), Year once there are two; the main button counts what the view
  ranks, **"Show 3 players"** or **"Show 5 decks"**, ranked and "Other" together.
- **On the page,** under the switch and scrolling with the ranking: the chosen ones as blue chips with × ("Table of 3", "2026"), then
  "3 of 5" (of everyone the view ranks without a filter) and the undo arrow. They wrap and never scroll sideways, so a swipe on them moves
  between the views. The choice is kept while the app runs, as before.

### Filters and sorting (fb-9, built)

Norman's decisions from his phone test, 2026-12-18. Tried in Chromium at 393x727 with a made-up group (`e2e/filters.spec.ts`,
`e2e/chronicle.spec.ts`, `e2e/games.spec.ts`, `e2e/deck-games.spec.ts`).
- **Sort** is a section of the filter window on Players and Decks, after the filters: **Win rate** (the default, the order of the places) and
  **Games played**. Sorted by games, the rows with a place come most games first (on a tie by place) and keep their places, the win rate's;
  "Other" is most games first anyway. A chosen sort shows on the page as a blue chip, "Most games first", and the undo arrow resets it too.
- **Table size picks several** (the circles stay): the ranking counts games at any of them, with the plain win rate over them; each chosen
  size is its own chip on the page ("Table of 3", "Table of 4").
- **Games has the filter button** (it had none): Player, Deck, Table size (several) and Year, the players and decks that played, by name. A
  game shows if it matches every kind chosen, any of the chosen sizes; a night lists only those games, its wins count only them, and a night
  without one is hidden. The window's button says "Show 3 games", the page "3 of 18" of all games. Games keeps its own choice, apart from the
  ranking's; both are kept while the app runs (`chronicle-filters.ts`).
- **From a deck's page:** its record and "All games" open Games with only that deck chosen (a blue chip), and a last game opens its page.
  Back (Android's, the browser's, or a game page's "‹ Back") returns to the deck's page, and from there to what was below it
  (`chronicle-screens.svelte.ts`). Chronicle's first screen has no "‹ Back" of its own, so on an iPhone the way back there is the way back
  to the atlas, or Atlas › the deck again.

## List of games

Agreed
- In Chronicle, not in Battlefield. Grouped by night; a night runs until 6 in the morning, so a game at 00:20 belongs to the evening before.
- **Each night is a tile** (Games A of `mockups/games-tab.js`, Norman's pick, 2026-12-18; fb-10): the day, "4 games · 5 players" and the
  chevron, then "Wins tonight" with a chip per winner ("Wren 2") and the draws ("Draw 1"). A tap opens the night's games inside its tile, one
  night at a time, a line between the games. Years head the nights once there are two.
- **Each game:** the winner's commander art (two halves for a team, faded for a draw), "Wren won" / "with" the deck (a draw: "Wren and Fenn
  were left, nobody won"), "Game 2" and when it started; everyone at the table as a chip with their deck's art, the winners' chips in the one
  blue with a trophy, who drew with "="; Two-Headed Giant as "Wren Tobin vs Isolde Caspian". Last line: the table size ("2 vs 2 ·
  Two-Headed Giant"), and turns and minutes only where the game kept them (a game from the old page has neither). A tap opens its page.
  "Art from Scryfall" stands under the list. Built in `EveningHead`, `EveningGames` and `GameRow`; `GameList` keeps the nights and the fold.
- Every game was played in Battlefield, or comes from the old page. Two games recorded on two phones are two records and reach every phone.
- In a finished game only the winning move and the description can be changed (Norman, 2026-12-15), and, by the admin's device, the decks
  (Norman, 2026-12-24: the pen on the game's page, a field for each player, `GameDecks.svelte`; not one deck for two players). Everything else has to be right before it is
  saved. Two phones recorded the same game, or the winner is wrong: see "Who may change what" in [data-and-sync.md](data-and-sync.md).

**A game's page** shows who won (with which decks) or the draw, the type, the number of players and turns, and when it started and ended. Then the
seats: in a live game by place, with the turn and the way each player went out; in a game from the old page just the players and decks, winners first.
Player and deck names open their pages. Then the winning move with its type, and the note, each with "Add" or "Change" (until tx-1 also the line "Players, decks
and the winner can't be changed once a game is saved."). For a draw the winning move is asked as "How did it end?".

```
 < Back   Fri 11 Dec 2026
 Caspian won
 with Prosper
 Free-for-all · 4 players · 10 turns · 20:00 to 21:41
 Places
 1st  Caspian   Prosper                       won
 2nd  Fenn      Yuriko           out on turn 10, Poison
 Winning move                              Change
 Note                                         Add
```

## Less text (tx-1)

Norman, 2026-12-17: less text; what needs explaining goes behind the one "?" (`src/ui/Help.svelte`, see "Less text" in
battlefield-design.md).
- **No help panel yet:** the "?" beside "Win rate at a table of 4" waits for its backlog task ("Explaining the number in Chronicle"), so the
  line under the list stays, shorter: "Few games: one evening can swap places." (Since et-42 the heading and the line are gone and the "?" is
  there.)
- **Ranking:** no "The games of your group" without games, and "No games yet" lost "Games played in Battlefield show up here, with the
  ranking."
- **Player page:** "1 of 3, won · a place needs 5 games"; "None" without own decks.
- **Game's page:** the line "Players, decks and the winner can't be changed once a game is saved." is gone; "None" for a winning move not
  written down; "Not saved. Try again." as elsewhere.

## Adding a game afterwards (built 2026-12-24)

Norman's pick A of `mockups/add-game.html`: **"+"** at the end of the title's line in Games, on the admin's device only, opens one page (`AddGame.svelte`,
`src/core/add-game.ts`): the evening (today unless changed) and the time (**20:00** unless changed), up to 6 players, each with their deck (the one they played last is filled in, others' decks
can be picked too, but not one that is at another seat), **Won** (several are a draw), and an optional note. Lines left empty don't count. The type isn't asked: two players are a Duel, more a Free-for-all.
The time was added the same day (Norman): it is when the game began, and before 6:00 it is the night after that evening, so it stands in that evening's list.
A day or time still to come, or an empty one, can't be saved; so for tonight, before 20:00, the time filled in is the time it is.
It is saved without turns, an end or places, as a game from the old page. Its page opens afterwards: the winning move can be added there,
the decks put right, or the game deleted.
