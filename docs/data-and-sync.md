# Data, sharing and moving over

> **On the `members` branch (from M6a) this describes the old format, which the app no longer uses.** The current rules are in [members-design.md](members-design.md): one database per group named `deck-atlas-members-<group id>`, signed edits, the admin's member list, the group secret. This file stays as the description of what `main` runs and of the format the moving script (M7) reads.

Simplified with Norman on 2026-12-15: no change history, no signatures, no conflict reports. What is built and what is next is in step 4
of [the plan](../PLAN.md). These rules are hard to change once phones hold data.

## One database per group

IndexedDB (through Dexie), because it is the database built into every phone's browser and works offline. One database per group
with the tables `players`, `decks` and `games`; not one per topic, since games refer to decks and players.
A small table, `own`, holds what belongs to this phone alone: the group key and who its owner is. It is never shared.
Another, `group` (Dexie version 2, 2026-12-17), holds one shared record, `group/this`, with the group's `name`: 1 to 40 characters, not only
spaces, any letters, as a player's name. Several groups on one phone have a database each (et-28, section 10 of
[groups-design.md](groups-design.md)): the first group's is `deck-atlas`, as it always was, another's `deck-atlas-<group id>`. Which one is
open is kept in `localStorage` (`deck-atlas-open-group`); switching starts the app anew. Inside a group it stays one database.

Every phone keeps everything. A record has its fields, and `edits`: for each field, when it was last edited and whether its owner did it, and on a
deck that got a new owner also since when it has them (`since`).
Ids are random and start with their kind, `decks/…`.

Values that change as one unit, because merging their parts would give nonsense: a deck's style (four shares that add up to 100) and a
game's result.

## Who may change what

| | Who | When |
|---|---|---|
| Deck | its owner. If the owner doesn't use the app, for example a guest: everyone; "Delete for good" only the owner (et-49) | always |
| Player | the same: the person, or everyone if they don't use the app | always |
| Game | everyone, but only the winning move, its type and the description | after **Done** |
| The group's name | everyone, and never as its owner, so the newest name wins: there is no admin, and whoever started the group may leave | always |
| A game's decks | the admin's device (Norman, 2026-12-24; `src/core/game-decks.ts`): an edit of `result` in which nothing but the decks differs. The timeline goes by seat, so nothing else moves. A phone with an older version stores the edit and counts it after its update, as the records are worked out again at each start | after **Done** |
| Everything else in a game | nobody | it has to be right before **Done** |

- Anyone can add a deck for a player who doesn't use the app, for example while seating the table. From then on it is that person's deck. Who uses the app adds
  their own (`create` in `src/db/edit.ts`).
- A person "uses the app" while a phone's answer to "Who are you?" with them stands (Norman, 2026-12-16). Each answer is an entry in the player's
  `phones`, a random id with true, or false once that phone said "That's not me"; so every phone knows, and a phone can take back only its own
  answer. Picking the name again later is a new entry. A player merged into another counts for both: if either uses the app, so do the two.
  A phone that leaves the group keeps its answer's id (`localStorage` `deck-atlas-left-answers`, ids only): after joining again it isn't
  "another phone", and the next alias it picks takes those old answers back, whoever they were for (et-35, section 10 of
  docs/groups-design.md); that is the one edit of a player a phone may make without being them, as it only takes back its own.
- The app doesn't offer what isn't allowed, and `edit` in `src/db/` refuses it (`NotOwner`). A deck's form or a deleted deck's page that was
  open when the deck became someone else's says "Only Sorrel can change this deck now." instead of "Try again" (et-16).
- A wrong game can't be deleted in the app either (Norman, 2026-12-15). In an emergency it is repaired in a saved file, by raising the
  time of the repaired field; `deletedAt` is there for that. Opening the file brings it to every phone. Raise it to the time of the repair
  (milliseconds since 1970), not to a made-up large number: phones refuse a time above 2^53 − 1, and an edit on top of that largest time
  stays at it (data-5, `later` in `src/db/edit.ts`), so later edits of that field tie and the value decides.

This is about order, not protection: whoever has the group key is trusted. [members-design.md](members-design.md) is the plan to change that.

## Which version wins

Two phones compare a record field by field:

1. **An edit by the owner beats everyone else's,** even a newer one. Norman's rule: nobody has the authority to override Anna's deck.
2. Otherwise **the newest edit wins.**

- The time is the phone's clock, but at least 1 more than that of the value it replaces. So an edit always beats what its author saw, even
  when their clock is slow.
- **A deck that gets a new owner starts anew** (Norman, 2026-12-16). The edit that changes its owner edits every field of the deck at once,
  as the owner's only if whoever made it is the new owner, and marks them with `since`, its time. An edit made under a later owner beats every
  edit from before, whoever made it and however new: the earlier owner's edits as owner don't count any more, and from then on the new owner's
  edits win. An edit from a phone that hadn't heard of the new owner yet is lost too, even a newer one. (Otherwise the earlier owner's edits,
  still on other phones, would take the deck back, and no order of the rules would come out the same on every phone.) Only decks change owner.
- `phones` of a player is joined entry by entry instead: each phone's answers from both versions, and one taken back stays taken back.
- For the same reason an edit that was allowed never ranks below the value it replaces. That matters once someone stops using the app and others
  look after their decks.
- **Known gap, accepted for now** (Norman, 2026-12-16): a phone acting on old data can still beat the owner. Either it hasn't heard yet that the
  owner uses the app, or the owner took their answer back and gave it again. Its edit was allowed by what it knew, so it takes over the owner's
  rank and wins; it can even give the deck away. It can't delete it for good any more: only the owner can (Norman, 2026-12-18, et-49), so the
  one loss that couldn't be put right by hand is closed. The rest needs a design of its own; it is in [BACKLOG.md](../BACKLOG.md) and
  [owner-gap.md](owner-gap.md).
- Same rank and same millisecond: every phone picks the same one of the two.
- The older value is gone, without a message.
- Deleting sets `deletedAt`, so a phone that was away for long can't bring the record back.
- **A deck deleted for good** (`goneAt`) wins whole over a version that isn't, whatever the times and whoever made the edits; see "Restoring and
  deleting for good" below.

**The same player or deck added twice** stays twice until someone merges them: `mergedInto` is set on one, which is then hidden and counts
as the other. It is followed to its end. If two phones merged in opposite directions it forms a circle, and the smallest id in it stays.
The app merges since et-30 (2026-12-17); see "Merging duplicates" below. Adding a deck still warns about one with the same owner and commander
(step 6c), and a new player's name that is in the list already can't be added (it offers that one instead).

### Merging duplicates
Designed by Norman on 2026-12-17 from `mockups/merge.html` (M1, with one notice instead of M2's card), built the same day (et-30). The rules are
`mergeProblem`, `mergePair` and `candidates` in `src/core/merging.ts`; `mergeInto` in `src/db/merging.ts` checks them again and sets the field.

- **Only `mergedInto` of the one that goes** is edited, like any field: it reaches the other phones over the Wi-Fi and in every file, and no other
  record changes. So the rules of "Who may change what" decide: you may merge a player or deck **away** if you may change it, the one that stays
  can be anyone's. Anyone may merge a guest into another player; only the person can merge their own player away, or two of their own decks
  (`NotOwner` otherwise).
- **Never two who played together:** two players seated in the same game, or two decks in the same game, deleted games too, are refused
  (stats-10). Should two such records still come together (two phones, an old file), a game counts the player once there: `resultsOf` keeps the
  first seat.
- **Decks only with the same commander** (compared as names are), since a commander comes from the card search and a deck added twice has the
  same one. The kept deck stays as it is; nothing is copied from the other. Only its description (et-40) shows the other's while it has
  none of its own (`descriptionOf` in `src/core/deck-page.ts`, on its page and in its form); saving the form makes it the kept deck's own.
- **What follows:** the one that goes leaves every list and its page shows the one that stays; its games, a player's decks and borrowed decks,
  records and Against count for the kept one, in Chronicle and in Atlas. A deck's form opened from a merged deck changes the kept one
  (screens-2). A player merged either way keeps "uses the app" (`usesApp` follows every merged record, data-6), and a phone whose "Who are you?"
  was the merged-away player is now the kept one.
- **After "Merge for good"** the app stays where the merge started: on the page of the one that stays (a player's page in Chronicle, a deck's
  page in Atlas), or on the first screen when the notice's Check started it. The merge screen stays 0.6 s with "Merge for good" off, so
  that a second tap or a finger that stays does nothing on the page that comes next (E2-1, et-37: it opened a deck in Atlas). A tap by touch
  only (no mouse) merges as a click does (R2-8, et-38: the night tester's DevTools taps had not; `e2e/merge.spec.ts` taps that way and it
  merges, so it was the test's taps).
- **Whose phone can:** where this phone can merge neither way, the pick list names the phone that can, "Only on Tobin’s phone" (the one who
  uses the app and can't go here: `only`, as on the page for the two), else "Can’t be merged on this phone" (R2-9, et-38).
- **The pick's heading** names a deck by its short name, "Merge Yuriko" (P14, et-39), up to the comma for a deck that has none.
- **Final:** there is no unmerge, as players and games can't be deleted.
- **The notice** (per phone, never shared): the first possible duplicate, two players with exactly the same name or two decks with the same
  owner and commander, never played together (`possibleTwins`), is mentioned once in Atlas (decks) or Chronicle (players), at most one notice
  per visit. Check opens the two side by side; Close or Check, the pair is kept in the preferences (`mentioned`) and not mentioned again on this
  phone. The notice has the switch "Mention possible duplicates" (`mentionDuplicates`), the same as in Settings → Display (et-34: Check in
  the app's blue, Close outlined, as the app's other dialogs).

### Restoring and deleting for good
Decided by Norman on 2026-12-16, built on 2026-12-17 (8a). **Only decks:** players and games can't be deleted in the app, and a merge stays
final. Restore is for whoever may change the deck (`mayEdit`): its owner, or everyone if the owner doesn't use the app. "Delete for good" is
only for its owner (`isOwner`; Norman, 2026-12-18, et-49), also when the owner doesn't use the app, so that a phone that hasn't heard yet that
they do can't wipe their deck (story 2 in [owner-gap.md](owner-gap.md)). A guest's deleted deck stays in "Deleted decks" until the guest uses the
app. The functions are `restoreDeck` and `deleteDeckForGood` in `src/db/deck-form.ts`; the screens are in [atlas-design.md](atlas-design.md#built-in-8a).

- **Restoring** is an ordinary edit that sets `deletedAt` back to null. Like every edit it is newer than what it replaces, and keeps the owner's
  rank if the delete had it, so it beats the delete on every phone it reaches. The deck is back in the list and the duplicate check with its
  games, as if it had never been deleted. A phone that deletes it again later wins again, by the same rule.
- **Deleting for good** sets `goneAt` (Dexie version 3 gave every deck the field, empty) and is offered only on a deleted deck. From then on
  a version with `goneAt` **wins whole** over any version without it, whatever the times: `merge` in `src/core/merge.ts` takes it as it is,
  without looking at the fields. So a phone that was away and restored the deck meanwhile, or changed it, loses all of that, in either order
  (tested in `src/db/deleted-decks.test.ts`). Two versions that are both deleted for good merge field by field as always. `edit` refuses any
  change to such a deck, so nothing can set `goneAt` back.
- **With games** the deck keeps its name, commanders and the rest, which the games show; they still count. It leaves "Deleted decks" and has
  no buttons any more; its page can still be reached from its games.
- **Without games** it is wiped: commander, second commander, short name, bracket, style, link and description are emptied in the same edit. What is left
  is what sync needs: the id, the owner (every deck must have one, so a file can be read), `deletedAt`, `goneAt`, `mergedInto` and the edits.
  For that the commander may be empty (`fields.ts`); the forms still ask for one. "Without games" means no game on this phone has a seat with
  it, also a deleted game.
- **Nothing brings it back:** an old backup opened later, a file or the Wi-Fi from a phone that was away, all carry versions without `goneAt`,
  which lose whole. A game that a phone recorded with the deck while away still arrives and counts; the deck stays wiped and the game calls it
  "Deleted deck" (`deckName`).
- **Files and the Wi-Fi** carry `goneAt` like any field, so a phone that never saw the deck gets it deleted for good.
- **Older phones** (before 2026-12-17) don't know `goneAt` and leave it out. They have no Restore either. A wiped deck, whose commander is
  empty, is unreadable for them: they keep their old version and say "update". When they pass their version on, it lacks `goneAt` and loses
  whole on every newer phone. Once updated they get it deleted for good with the next exchange.

### An evening, as an example
Ben, Anna and Gorge each have a new deck. All of this is tested, in `src/db/evening.test.ts`.

| What happens | Result |
|---|---|
| Anna has an old version of Ben's deck | Ben's version, also when it reaches her through Gorge |
| Ben changed Anna's deck before her phone told his that she uses the app | Anna's version, although Ben's edit is newer |
| Anna's new deck is missing on Ben's phone | he adds it with her as owner; she fills in the rest |
| She had already added it as well | two decks until they are merged; the game counts for the one that stays |
| A guest without the app | Ben adds them and their deck; everyone can edit these |
| The guest installs the app later and picks their name | from then on their own edits win |
| Anna gives her deck to Finn, a guest, who installs the app later; Ben, who hadn't heard yet that Finn uses it, edits it after him | Finn's version: the deck started anew with him |
| Ben added a deck under Finn's name, but it is Anna's; she moves it to herself, while Gorge's phone hadn't heard and changes it | Anna's version, as if she had added it; Gorge's change is lost |
| Ben records the game and taps Done | a game on every phone that shares with his |
| Anna writes the winning move, Gorge the description | both are kept |
| Gorge wasn't there for months | one exchange with anyone brings everything |

## Games

Settled on 2026-12-15. It is saved and shared on **Done**; until then it belongs to the running game on the phone at the table, so "Back to game" can't
leave half a game on other phones. A live game and one from the old page are **the same kind of record**. The second just has less in it;
nothing marks it, and no statistic needs to ask. A game added afterwards by the admin is like the second (see [chronicle-design.md](chronicle-design.md)).

| Field | Live game | From the old page |
|---|---|---|
| Result, one unit: `type` | the mode it was started as, a name from `MODES` in `src/core/game-types.ts`: Free-for-all, Duel, Two-Headed Giant (4 seats, teammates share a `side`) | Free-for-all, or Duel with 2 players |
| – seats: `player`, `deck`, `side` | in clockwise order | in the old page's order |
| – `winners`, as sides | one; several for a draw. Never none: saving refuses a game without a winner, and so does every phone it arrives on | the same; an old game without either stops the moving script |
| – `firstSeat`, `direction` | yes | empty |
| `playedAt` | when it started | its `startedAt` |
| `note` | optional | optional |
| `winningMove`, `winningMoveType` | optional; the types are in `src/core/records.ts` | the winning move if it had one; no type |
| `endedAt`, `turns` | yes | turns if it had them; no `endedAt` |
| `startingLife`, `planechase`, `turnOrderBalance` | yes | empty |
| `bonuses` | what turn order balance gave each place in the turn order, the first player at 0 (`malus`, `scry-1`, `scry-2`, `mana` or nothing); empty if it was off | empty |
| `commanderDamage` | `player` or `team` (Two-Headed Giant's setting): how it counted | empty |
| `timeline` | yes | empty |
| `deletedAt` | | |

- **A seat is a player and a deck;** both are needed. A missing player or deck is added before the game starts. Teammates have the same `side`, otherwise every seat has its own. Not
  stored: whether a deck is borrowed (its owner is another player), and names, since every player and deck is a record.
- **Final places** are worked out from the winners and the knock-outs in the timeline, so the two can't disagree.
  Without a timeline there are none.
- **After Done** only `winningMove`, `winningMoveType` and `note` can change; see "Who may change what".
- **The timeline** is a list of entries, each with the time `at` and a `kind`. The table's numbers are worked out from them by replaying
  (`src/core/table.ts`), so nothing is stored twice and undo is taking the last entry away. Seats are indexes in `seats`. An entry's `delta` is
  what really changed: nothing goes below 0, so a request for more gives an entry with less. Only life goes below 0, and only for someone who
  can't lose or is still in at 0 (since 2026-12-24).

  | Kind | Fields besides `at` | Meaning |
  |---|---|---|
  | `life` | `seat`, `delta` | life changed by hand |
  | `poison` | `seat`, `delta` | |
  | `commander-damage` | `seat`, `from`, `commander` (0 or 1), `delta` | taken from that commander of the player in seat `from`; also lowers life by the same amount |
  | `commander-tax` | `seat`, `commander`, `delta` | in mana |
  | `first` | `seat`, `direction` | who goes first and which way the turn goes; turn 1 |
  | `next-turn` | | to the next seat in the direction that is still in; one turn more when it passes the first seat |
  | `knock-out` | `seat`, `how` | `how`: `life`, `commander-damage`, `poison`, `empty-library`, `gave-up`, `card-says-lose` (read and shown since 2026-12-24, not offered yet), `card-effect`, `other`; the turn comes from the replay. If it was their turn, it passes as with `next-turn` |
  | `scry` | `seat` | turn order balance: that player's scry is done; how much comes from the game's `bonuses` |
  | `bonus-mana` | `seat` | turn order balance: that player used their one mana |
  | `back-in` | `seat` | an out player is in again |
  | `still-in` | `seat` | the answer to "Out?"; running game only, left out when the game is saved (`recorded` in `src/core/timeline.ts`) |
  | `cant-lose` | `seat`, `on` | "Can't lose", for the player and their team; since 2026-12-24, running game only |
  | `counter` | `seat`, `counter` (`energy`, `experience`, `treasure`, `rad`; since 2026-12-26 `speed` and `ring`, at most 4), `delta` | running game only, as `still-in`; an older version doesn't open a running game with the two new ones |
  | `marker` | `marker` (`monarch`, `initiative`), `seat` or null | who has it from now on, null for nobody; running game only |
  | `ascend` | `seat`, `on` | running game only |
  | `day-night` | `to` (`day`, `night` or null) | for the whole table; running game only |

  The last six rows are **aids** (`AIDS` in `src/core/timeline.ts`): they survive a reload and undo takes them back, but a finished game doesn't keep
  them (`recorded`). Quick taps on the same number, within 1.8 seconds and the same way, are one entry (`change` in `src/core/running.ts`), for life as well as
  poison, commander damage, tax and counters.

  What commander damage takes beyond 0 is kept, so correcting that damage gives back the right amount. A **finished game** has neither `cant-lose` nor
  `still-in`, so a replay doesn't know who counted on below 0: there, and in every older version, life in between stops at 0 and a gain by hand
  counts up from 0. The places, the winner, the turns and the ways out are the same (`src/core/cant-lose.test.ts`); a chart of life would differ. A finished game
  holds only kinds and amounts that versions before 2026-12-24 accept (`src/db/finish-game.test.ts`). A **running** game with "Can't lose" in it isn't opened
  by an older version, which shows the start screen; it stays on the phone until a new game overwrites it.

  Scry and bonus mana
  (turn order balance) came with 5f and are kept with a finished game. The running game's setup also keeps, for Two-Headed Giant, `sides` (a side for each seat), and since 2026-12-16 the rules it started with (`bonuses`, `poisonLimit`, `commanderDamage`; see "A game keeps its rules"). (The end of the game is no entry: it is an `Ending` kept beside the timeline until Done.) A received game's timeline must be made of
  valid entries (`isEntry`).

  To replay a finished game, use `setupOf` in `src/core/game-types.ts`: it takes the number of commanders from the timeline, because the deck may have changed since,
  and the rules from what the game saved, never from today's list of modes.
- **A game keeps its rules** (2026-12-16). The rules are code, the same on every phone of one version, so there is nothing to share or merge about them; but a
  game stores what it was played with, so a later change of the rules never rewrites it: `type`, `bonuses`, `commanderDamage`, `startingLife`. Games saved
  before then have neither `bonuses` nor `commanderDamage`: they counted commander damage per player, and if `turnOrderBalance` is true they played the old
  rule, the 3rd player scrying 1 and the last one, from 4 players, having the mana (`OLD_BALANCE` in `src/core/turn-order.ts`). The poison limit comes from
  the mode (15 for Two-Headed Giant).
- **New things go in new top-level fields** (`docs/scaling-review.md`, finding 5). Never add a field to `result`, to a seat or to an existing kind of timeline
  entry: those are checked field by field, and an older phone would leave out the whole game. Add a top-level field, or a new kind of entry, and write down
  what an older phone sees. A game an older phone can't read is left out with "update", as for any record.
- **While the game runs** it is only on that phone: its mode, the setup with the rules it started with, who sits where with which deck (the ids of a player and a
  deck per seat, no names) and the timeline in `localStorage` (`src/db/running-game.ts`, version 4), so a reload loses nothing. A game kept by version 3, before
  games kept their mode and rules, is upgraded when it is read, not thrown away: its mode from its seats (teams are Two-Headed Giant, 2 seats a Duel), its
  mode's poison limit, commander damage per player, and if turn order balance was on, the old rule it started with. So an update that lands mid-game keeps the
  game and its rule. The names on the table are looked up in the database (`readNames` in `src/db/seating.ts`). The same
  file keeps the table of the latest game that started, for "Last table" on the start screen. With Planechase it also keeps the planar deck
  (`planes`: the order of card ids, the current plane's counters and the rolls of this turn; et-29), optional, so a game kept before it
  loads with none; it never goes into the finished game.
- **The running game's second copy** (`src/db/table-copy.ts`, 2026-12-25): Chrome writes `localStorage` to the disk late, so a force stop took the latest changes
  with it, or the whole game (killed browser on the laptop, 0 and 12 s after the last change: 3 of 3 games gone; with the copy 3 of 3 complete). Each change also goes to
  IndexedDB, into a database of its own, `deck-atlas-table`, with the time of the change (`at`, also in the `localStorage` text). At the app's start the newer one counts, and
  nothing is saved before that is decided. A game that is over leaves a row without a game, so it can't come back; leaving the group deletes the row.
- **Planechase's cards** are Scryfall's, kept on the phone that asked for them (`localStorage` `deck-atlas-planes`, their pictures in the
  Cache Storage `deck-atlas-planes`; `src/ui/plane-cards.ts`, `plane-pictures.ts`). Neither shared nor in the file nor in the repository.
- **Preferences** are the choices in Settings (starting life and commander damage per mode, number of players, warnings, timer and so on). They are kept on this phone only, in `localStorage` (`src/db/preferences.ts`), and are neither shared nor in the file.
  The installed app and a browser tab share them: a change is saved on top of what is stored, so one window never overwrites what the other
  saved, and each shows the other's changes at once (stats-11, `src/preferences.svelte.ts`). A save that fails (storage full or blocked) leaves
  `saved` false and the change holds until the app is closed; nothing shows that yet, since Settings' pages are being changed by et-28 and et-29.
  Once the game is over, the same place keeps its `Ending` (`src/core/ending.ts`: winners, winning move and its type, description, number of turns) and `startedAt`, which becomes `playedAt`, so a reload on the end screen loses nothing. **Done** saves the game with `saveGame` (`src/db/finish-game.ts`, which uses `create`) and then clears the running game. A game that is saved already (the same start and players: a force stop right after Done can bring it back) isn't saved twice. If saving fails the game stays and the screen says so.
- Life, knock-out turns and charts come from the timeline. Its entries name the commander, not only the opponent: 21 damage counts
  per commander.
- How the ranking counts games is in [chronicle-design.md](chronicle-design.md).

## Sharing

Two phones give each other **what the other lacks**, and each keeps the winning version of every field. Doing it twice changes nothing, the order
doesn't matter, and any phone can pass on the news of others. A file is always whole; over the Wi-Fi, phones first exchange a list of what they
have (since 2026-12-16, below), because sending everything to every phone at every connect grows with the years of games.

- An import, which is a file or one message, is one database transaction: all of it or nothing.
- Every record is checked when it arrives. One with a value this version doesn't allow is left out, and the app says how many and suggests
  updating. Fields it doesn't know are ignored. Both come back with the next exchange after an update.
- A game without a winning side or a draw is refused that way too (`isResult` in `src/core/fields.ts`, Norman 2026-12-16), whether it comes from
  another phone or from a file. Only that game is left out; the rest of the exchange is taken in, and sharing goes on as before. The app then says
  that something couldn't be read and suggests updating, although an update won't bring that game: it can only be repaired in a saved file.
- `FORMAT` is raised only when an older app would misunderstand the data. It then refuses the file and asks for the update.
- **The group's name** (2026-12-17) came that way, with `FORMAT` still 1: an app from before doesn't know the kind `group`, leaves the record
  out and says "1 entry couldn’t be read: update the app …" after a file, or shows the update hint over Wi-Fi. It only misses the name, which comes
  with the next exchange after the update. Opening a file that brings the name says so: "New: …, the group's name."
- **`phones` instead of `usesApp`** (2026-12-16), without an upgrade and with `FORMAT` still 1, since no phone held real data yet (Norman). A phone
  from before reads every player as not using the app, and this version reads the players of older data the same way, also those stored on the
  phone and in the files the moving script made before then, until someone picks their name again.
- **Rules kept with a game, and older phones** (2026-12-16). A phone from before then ignores `bonuses` and `commanderDamage` and reads the rest; the
  `scry` and `bonus-mana` entries kept their shape, so it reads those games whole, and nothing it shows replays a finished game yet. If a newer phone gets
  such a game only through an older one, it arrives without those two fields and reads as an old game (the old rule, damage per player) until a phone that
  has them shares again; they win then, being newer than nothing. A game of a mode this version doesn't have (Archenemy on a phone from before 2026-12-26, Emperor or Star on one from before 2026-12-27),
  or with a bonus it doesn't know, is left out with "update", as before.
- **A deck's description** (et-40, 2026-12-18) came the same way, with `FORMAT` still 1 (Norman: safe before the trial, only his phone
  has data). `description` is an ordinary field of a deck: text up to 300 characters, trimmed when saved, empty when there is none (also
  for a deck stored or sent before then, which reads as having none). It is edited, shared, kept in the file and merged like the bracket or
  the link. An older phone ignores it and keeps the rest of the deck; a deck it passes on arrives without it, which loses to the
  description a newer phone has (that edit is newer than none), so at worst a phone that only ever hears of the deck through older phones
  shows none until it meets a newer one. Tested in `src/db/deck-form.test.ts` and `src/db/merging.test.ts`.
- **Scryfall data isn't shared.** Every phone looks up the picture and the artist by the commander's name. Otherwise a phone that still has the
  old commander could fill in the wrong picture for everyone.

### By file (works everywhere)
- **The file is also the backup.** Settings has one button to send it and one to open it.
- It is encrypted with the group key, because it travels through a messenger. The group's id is readable, so the app can say "from another
  group" instead of "damaged".
- It ends in `.txt`, because browsers only let a few kinds through the share menu, and `.json` isn't one of them. Without a share menu it is
  downloaded.
- Importing uses a file picker; an installed web app on an iPhone can't be picked as the target. The picker asks for `.txt` and `text/plain`
  (`accept` in `ShareFile.svelte`, et-16): without `accept`, Chrome on Android first offered the camera. Both the app and the moving script save
  `.txt` files as `text/plain`, so the app's own files still show.

### Over Wi-Fi
Built on 2026-12-15, in `src/sync/connection.ts` and `src/nearby.svelte.ts`.
- On connecting, both phones send only what the other lacks or has in another version (see "What a connect sends"); after that, each edit and
  each finished game as it is saved. The phone at the table has its app open all evening, so the others can catch up whenever they open theirs.
- What a phone receives and didn't know, also from a file, it passes on to the others, but not back to the phone it came from. If nothing is new
  it stays quiet, so this ends.
- A message is packed like a file. It holds at most 50 records, because sharing must never disturb a running game. Measured on a processor slowed
  down six times (2026-12-15): the longest pause is 0.1 s with 100 long games and 0.4 s with 600. In one message it was 0.9 s.
- Trystero's `makeAction` carries the messages. Its shared state isn't used: at most 64 KiB, last writer wins.
- Trystero is pinned to 0.27.0, on which everything here was measured, and Dependabot leaves it out (`.github/dependabot.yml`): phones update one
  at a time, and a release that greets differently would keep updated phones from reaching the others without a word. An upgrade is its own
  change, tried with an old phone against a new one.
- Both phones must have the app open and be on Wi-Fi, the same or another (2026-12-20, below). The "?" beside **People** on the
  group's page says so (2026-12-21; it was a Wi-Fi row, "Local network" before 2026-12-20).
- **Older browsers** (2026-12-17): the oldest it is built for are Chrome 111 and Safari 16.4 (Vite and Tailwind 4 go no lower). Trystero calls `Promise.withResolvers` (Chrome 119, Safari 17.4) on every message, so `src/polyfills.ts`, imported first, adds it where missing: without it Chrome 113 failed on every save. Nothing else newer is called on the way: Trystero's `Set.difference` only for video and sound, `AbortSignal.any` only with a signal of our own, `Uint8Array.toBase64` only when it exists.
- Trystero reconnects when the app becomes visible again. If that fails, "Search again" in Settings reloads the page: leaving and joining again
  on an open page failed every second time with Trystero 0.27.0 (2026-12-15), a fresh page 10 times out of 10. The app
  doesn't reload by itself, because online it can't tell a failure from nobody being there, and a half-filled setup would be lost.
  The reload opens on the group's page again (`startAnew`), not at home (Norman, trial of 2026-12-18).
- **Offline** (et-16, Norman, 2026-12-17): while the phone says it has no connection (`navigator.onLine`, the `online` and `offline`
  events), the group's page says "No internet" (a quiet line under People, since 2026-12-21) instead of "Nobody else online" and offers no "Search again", which couldn't help; the usual
  line comes back by itself. A Wi-Fi without internet still counts as online, and then looks like nobody being there.
- The phones need internet to find each other, since a web app can't search the local network. This goes through public
  relays, which see IP addresses but no group data. Use several: they limit how much one address may send.
- The relays are a fixed list of six in `connection.ts`, also allowed in the security policy; a test compares the two. Of Trystero's 30,
  20 delivered every message on 2026-12-15.
- One STUN server, Cloudflare's (decided with Norman on 2026-12-15). It sees IP addresses, but no group data. Without one, the Fairphone (Brave)
  only offered a hidden `.local` address that the Jelly Star couldn't look up. PairDrop and Snapdrop use a STUN server too (Google's).
- At home the phones connect through their IPv6 addresses, directly in the Wi-Fi. On a Wi-Fi without IPv6 it is not tested, and depends on the
  router: some don't let two phones reach each other by their shared outside address. Then send the file.
- Settings counts phones, not tabs. Trystero gives each browser an identity for this, kept in a small database of its own
  (`identity: 'local'`). It holds no group data.
- No connection without internet, on a guest Wi-Fi that keeps phones apart, or with one phone on mobile data. Then send the file.
- **Two different Wi-Fis work** (2026-12-20, next section): each phone's router keeps one outside port for it, so the address STUN
  reports is the one the other phone can reach. Mobile data doesn't, because the carrier's shared address gives a new port for every
  destination (2026-12-15). That is how the carrier's NAT works, not the carrier blocking the traffic.

#### What a connect sends
Decided by Norman on 2026-12-16 ([scaling-review.md](scaling-review.md), finding 8): a group plays about 150 games a year, and sending everything to
every phone at every connect grows with them. Built the same day (fb-4). Only what is sent changed; merging is exactly as above.
- **Lists first.** On connecting, each phone sends the other a list: every record's id and a fingerprint of its version (`src/sync/list.ts`), packed
  like a message. The fingerprint is a 32-bit hash of each edited field's edit time, whether its owner made it, and its value. The newest edit time
  alone isn't enough: one phone may have a newer edit of one field and the other of another. The value counts for the rare tie that merging settles by
  value (two phones whose clocks were behind edit the same field). The timeline doesn't count: it is long, and never changes after Done.
- **Then what is missing.** Each phone sends what the other's list doesn't have, or has with another fingerprint. If both changed the same record,
  both send it, and merging decides as always; the merged one goes once more, since neither knows that the other merged the same.
- **Nothing back.** For as long as they are connected, a phone remembers what the other has: its list, what it sent and what it got from it.
  Edits and passed-on news go only to phones that don't have them, so nothing is sent back to where it came from (before, a new phone sent everything
  it had just got back to the sender).
- **Read in pieces.** Records are read 50 at a time (`inPieces` in `src/db/receive.ts`), each piece on its own, so reading years of games doesn't
  hold up the table. A record that changes meanwhile is passed on when it is saved anyway.
- **Older phones** (before 2026-12-16) send everything on connecting, send no list, and expect everything. They don't have the `list` action,
  and Trystero drops a message for an action the app doesn't have, without disconnecting. A newer phone that has no list from the other after 15 s
  (`WAIT_FOR_LIST` in `src/sync/connection.ts`) takes it for an older one and sends it everything, except what it got from it. So an older phone
  gets its news 15 s later than before, and nothing is lost. A slow newer phone that needs longer for its list gets everything as well: more than
  needed, never less.
- A list this version can't read (from a newer version) counts as "update", like a record.
- Between phones of different versions, a record with a field only one of them knows always differs, and is sent at every connect until both are
  updated.
- **Files and backups stay whole:** the file holds everything (`everything` in `src/db/receive.ts`).

**Measured** with `tools/measure-sharing/run.mjs` (made-up games of 3 to 5 players with about 120 entries each, both phones' processors slowed
down six times, the first phone at a running table, on a computer that other sessions were using too, so the pauses vary by about 0.1 s from
run to run). "Same group" is a usual evening, both phones have everything; "new phone" has nothing yet.

| Games | Second phone | Sent, before | Sent, after | Longest pause at the table, before | after | Until the last message, before | after |
|---|---|---|---|---|---|---|---|
| 1000 | same group | 1290 KB each way | 20 KB each way | 0.34 s | 0.00 s | 6.8 s | 3.9 s |
| 1000 | new phone | 1290 KB each way | 1310 KB to it, 1 KB back | 0.27 s | 0.08 s | 12.6 s | 5.3 s |
| 2000 | same group | 2573 KB each way | 39 KB each way | 0.73 s | 0.06 s | 10.6 s | 4.9 s |
| 2000 | new phone | 2573 KB each way | 2611 KB to it, 1 KB back | 0.74 s | 0.10 s | 28.6 s | 9.2 s |

0.00 s means no task over 50 ms. The time includes finding each other, about 2 s. The new phone itself, which opens on the atlas device, still pauses
for up to 0.8 s (1000 games) and 1.7 s (2000), before and after: that is its own screens catching up with each message, not what is sent.

With an older and a newer phone (`SECOND=` in the tool, 1000 games), everything arrived both ways. A newer phone at the table and an older new phone:
the older one got all games after the 15 s wait, about 20 s after connecting. The other way round, the older phone sends everything at once as before,
and the newer one sends nothing back after the wait, since it got it all from the older one.

#### Protocol version (2026-12-21)
Every `hello` (the group's room, the one-time joining room, and what the door reads) carries `protocol`, the version of what the devices say to each other (`src/sync/protocol.ts`, now 1;
missing counts as 1). Same version: as before. Another version: that phone is not sent anything and not read, the connection log says `protocol mismatch <theirs> <ours>`, and the older
phone is told to update. Bump it only for a change that an older build would misread. Details: [members-design.md](members-design.md), "Protocol version".

### Size limits (2026-12-20)
Asked for by Norman on 2026-12-20: someone with the group key could otherwise make a phone, or the Pi that is always on, run out of memory
with one huge message, or with a small one that unpacks to gigabytes (a gzip bomb). Each field is still checked as before ("Sharing",
above); this only caps the size, before anything is read.

| | Packed, as it arrives | Unpacked |
|---|---|---|
| A message of records (`RECORDS` in `src/sync/connection.ts`) | 16 MiB | 64 MiB |
| A list (`LIST`) | 4 MiB | 16 MiB |
| A file (`FILE` in `src/sync/file.ts`) | 128 MiB | 256 MiB |

- The text is measured before it is read or decrypted (`unpack`). Unpacking stops as soon as it passes its limit (`gunzip` in
  `src/sync/bytes.ts`), so a bomb is never in memory whole: 1 GiB of spaces, 1 MB packed, was stopped at 64 MiB after 0.3 s.
- Over a limit is unreadable. Over Wi-Fi, like any message the app can't read (`onProblem`: the update hint). A file too large as it is says
  "This file is too large to be a Deck Atlas file."; one that unpacks to too much, "This file is damaged or incomplete. Ask for it again."
- **The numbers**, measured on 2026-12-20 by packing made-up records as `pack` does:
  - Records: at most 50 per message (`PIECE`). The timeline has no length limit in `fields.ts`, so the largest real game was taken as 1000
    entries (a long one has about 120), 8 seats, ids as long as `readStored` allows (100), every text full. 50 of them are at most 5.4 MiB unpacked
    (every character one that JSON writes as `\u0001`, 6 bytes) and 0.4 MiB packed (text that doesn't compress). The largest packed message was 50 players with 200
    answers to "Who are you?" each, in text that doesn't compress: 1.0 MiB. So the limits are 15 and 12 times those. A usual message of 50
    long games is 65 KiB packed, 366 KiB unpacked.
  - Lists: 50 years at 150 games, with 1500 players and decks, are 9000 entries: 0.3 MiB packed, 0.5 MiB unpacked, 1.0 MiB with ids of 100
    characters. 12 and 16 times.
  - Files: 50 years of `madeUpGroup` (7500 games of about 120 entries) are 9.1 MiB packed, 51.7 MiB unpacked: 14 and 5 times, and 256 MiB
    unpacked is about 240 years of games. More would not help: a browser can't hold text much longer than 512 MiB (V8's longest string), so
    neither `pack` nor `unpack` could handle such a file anyway.
- Tested in `src/sync/file.test.ts` and `src/sync/connection.test.ts` (too large, a bomb, the largest real message of records is taken in),
  and `tools/measure-sharing/made-up-group.test.ts` (a file of 10 years opens, and is small enough that 50 would).
- **Over Wi-Fi, Trystero stops it first.** The room is joined with `maxReceiveBytes` (`RECEIVE_LIMIT` in `src/sync/connection.ts`: the 16 MiB
  of the largest packed message and 1 MiB for what Trystero adds). Trystero 0.27.0 receives a message in pieces, and drops it as soon as it
  passes the limit, before it is put together, so a phone can't make another hold a huge message. The limit is the same for records and lists,
  as Trystero has no limit per action here; the app's own checks above still hold a list to 4 MiB. **Not covered:** a file is read whole
  (`file.text()`) before it is measured, but only when the person on that phone opens it.

### Connection test, 2026-12-15
Fairphone 6 (Brave, Android 16) and Jelly Star (Firefox, Android 13), Trystero 0.27.0, no VPN (in the two tries with the app,
Tailscale was on on the Fairphone only).

| Connection | Result |
|---|---|
| Both on the same home Wi-Fi | connected in 1.5 s (one try) |
| The app on the same home Wi-Fi, with Cloudflare's STUN server | connected in about 1 s, names arrived both ways (one try) |
| The app on an Android phone and an iPhone | connected, data arrived both ways (reported by Norman; models and network not noted) |
| The app on the same home Wi-Fi, without STUN | not connected after 45 s (one try) |
| Fairphone on mobile data, Jelly Star on home Wi-Fi | 0 of 10 |
| Fairphone on mobile data, a test program on a computer at home | failed (one try) |
| Fairphone provides the hotspot, Jelly Star is its guest | 0 of 10, but only when Brave was already open when the hotspot started (next section) |

In every failure of the test page the phones found each other through the relays, and then the direct connection failed. On mobile data the
Fairphone got a different outside port for each STUN server, in both Brave and Firefox, so others can't predict where to
reach it. Only a relay gets around that, and Norman doesn't want one. The hotspot failure is explained in the next section.

### Two Wi-Fis, 2026-12-20
Norman at home, Simon on another Wi-Fi in the morning: Simon's bracket and mix for three decks and his name pick arrived on Norman's phone
(his phone's backups of 2026-12-19 and 2026-12-20 differ in exactly those 4 records). From his phone's connection log:

| Time | Pair | Same public v4 | Result |
|---|---|---|---|
| 10:12, and three more until 10:22 | srflx/srflx (both outside IPv4 addresses) | no | connected in under 0.1 s, 4 records received |
| 10:43 | host/host (both global IPv6 addresses) | no | connected, 4 records each way |
| 2026-12-19 11:58 and 12:07 | none | no | `peer-connect-failed`, 81 and 88 checks, 0 answers (where the other phone was is not noted) |

So two phones on different Wi-Fis connect without a relay: through their outside IPv4 addresses, or directly over IPv6 where both have it.
Only one router is known to work so far (Simon's); a router that gives a new port per destination, like mobile data, would fail the
same way. Then send the file.

### Hotspot test, 2026-12-16
Same phones (Fairphone 6 with Brave provides the hotspot "FP6", Jelly Star with Firefox is its guest), Trystero 0.27.0, no VPN. The
test page joins through the app's own relays and STUN list and reloads itself 10 times: one phone "repeats", the other stays joined.
Each condition used a new origin (port) and a new test word, so no camera grant or old room was carried over. Both phones were kept
awake on USB and nobody touched them during a run. "Fresh" means force-stopped first; "open" means the same browser process as before.

| Condition (no camera unless said) | Result |
|---|---|
| Hotspot on for hours, browsers open, old tabs still joined to other rooms (2 runs) | 10/10, 10/10 |
| Both browsers force-stopped first (2 runs) | 10/10, 10/10 |
| **Hotspot switched off and on again while both browsers were open** (2 runs, 11:00 and 11:08) | **0/10, 0/10**: every attempt "nobody after 30 s", `peer-connect-failed` on both phones |
| Same state, then only Brave force-stopped (Firefox left open) | 10/10, median 0.7 s |
| Same state, Brave swiped away from the recent apps (process kept) | failed (one try) |
| Same state, Brave allowed the camera for the page (one try) | connected after 1.0 s |
| Both on the home Wi-Fi, browsers still the ones from before, hotspot gone (2 runs) | 10/10, 10/10 (median 0.7 s, 0.9 s) |
| Home Wi-Fi, Wi-Fi switched off and on on the Fairphone only, browsers open | 10/10, but slower: median 4.4 s, slowest 5.8 s |
| Home Wi-Fi, Wi-Fi switched off and on on both phones, browsers open | 10/10, median 5.6 s, slowest 7.8 s |

Earlier the same day (before the numbers above, from an earlier session's notes): the app's STUN list, no camera, browsers open for hours
and started before the hotspot: 0/10 (`peer-connect-failed` on both). With the camera allowed on the Fairphone: 10/10, 10/10, 9/10 (one
attempt took 22 s). After a force-stop and with a new origin, no camera: 10/10 with the old list (Google x3 + Cloudflare) and 10/10 with
the app's Cloudflare-only list. Its raw log no longer exists.

What this says:
- **The cause is a Brave that was already open when the hotspot started.** Switching the hotspot off and on with both browsers open gave 0 of 10
  twice; stopping Brave alone made it 10 of 10, so Firefox on the guest is not the problem. STUN is not the cause, and neither are old
  tabs, a long-open browser or the hotspot simply being on.
- **Reloading the page does not help.** All 20 failed attempts were page reloads inside one Brave process. "Search again" therefore can't fix this.
- **Fixes that work:** closing Brave completely (force-stop), and allowing the camera for the page. The camera has been tried four times
  (10/10, 10/10, 9/10, and one attempt in the failing state), always with Brave offering its real hotspot address. The QR scanner needs the
  camera anyway (step 8).
- **Does not fix it:** swiping the app away from the recent apps (the process stays alive).
- **Wi-Fi changes are not the problem.** After moving from the hotspot to the home Wi-Fi, and after switching Wi-Fi off and on on one or both
  phones, everything connected 10 of 10. It was slower after the off/on (4–8 s instead of about 1 s), and the Jelly Star's counter
  ran up to 55 s only because it stays joined while the other page reloads.
- **Not proven:** why. The likely story is that Brave's list of network interfaces doesn't learn about the hotspot's interface
  (`wlan1`) while it runs. In the failing state Brave offers only a hidden `.local` address and its mobile data address. Without the camera
  it still connects when it starts after the hotspot, because the other phone's address is reachable and Brave's own checks then reveal
  its own (the "prflx" paths).
- **Why only the provider is affected:** the guest uses an ordinary Wi-Fi network, which the browser follows.

Not tested: the Jelly Star (Firefox) as the provider, an iPhone at either end, two guests of one hotspot, the camera on the guest only versus the
provider only, the app installed on the home screen and open all evening, and the failure with the real app instead of the test page; see
[BACKLOG.md](../BACKLOG.md).

What the app does (Norman, et-26): a hint, no camera step. The "?" beside "People" (a "Wi-Fi" row until 2026-12-21, "Local network" until 2026-12-20) on the group's page says, for the phone with the
hotspot: turn on the hotspot and mobile data first, then open the app; if it was already open, close the app or browser completely and open
it again.

**After the trial of 2026-12-18** (the same failure in the real app: the hotspot went off and on while the browsers ran, and the phones
found each other through the relays but never connected again, ICE stuck checking for 15 s, even after closing the app and Search again).
The likely cause: without the camera allowed, Chrome and Safari hide the phone's address in the Wi-Fi behind an mDNS `.local` name, and
Chromium's mDNS responder binds its sockets once, when the browser starts, and doesn't follow a network change. The phone then can't answer
for its own names, and only the outside (`srflx`) addresses are left, which fail on one hotspot (the phones share the carrier's IPv4).
Closing an installed web app doesn't end Chrome's process; only Force stop does (Android: Settings → Apps → Chrome → Force stop; iPhone:
swipe away the app and Safari). Allowing the camera makes the browser offer its real address instead. So the "?" now says (Norman,
2026-12-19), under "Found but not connecting?": on the hotspot phone Settings → + Group → Scan a QR code, allow the camera and close it,
then Search again; if still not, force quit the app and the browser (Android: Settings → Apps → Chrome → Force stop). Not proven yet: the
log below now tells the cases apart.

**Proven on an S8+ on 2026-12-24** (Android 9, Brave 1.80 with Chromium 138, Wi-Fi off for about 20 s and on again): without the camera allowed every new attempt failed
(`requests 81, responses 0`, only `mdns` and `srflx v4-public` sent), however often the phone went back into the room; with it allowed, before or after the drop, the next attempt
connected. So the group's page says "Found a phone, but couldn't connect" with "Allow the camera" (Norman, 2026-12-24) when Trystero reports `peer-connect-failed` and nobody is on
the line (`NearbyNote.svelte`, `camera-address.ts`); allowing it starts the app anew. If it is allowed already or refused, it is the usual "Search again".

### Connection log (et-18)
Built on 2026-12-17 for the hotspot tests and the trial move (Norman): each phone keeps a log of what happened between it and the others, so
the coordinator can see it. One per phone, never shared, kept across reloads and browser restarts (localStorage, the newest 2000 lines). Each
line is `HH:MM:SS.mmm event details`. It kept 500 lines until 2026-12-19, 2000 since.
- **What it records:** the app's start (date, build: the commit's first 7 characters, `local` for a build on a computer; installed or in a tab;
  online or offline; `navigator.connection.type` where the browser has it, else `-`; the user agent), `online` / `offline`, the page `hidden` /
  `shown`, `join` and `leave`, each relay's socket (`relay <host> connecting|open|failed|closed <code>`, looked at every 0.25 s), each WebRTC
  connection's ICE state (`ice #n checking|connected|disconnected|failed`; when connected, failed or still checking after 5 s, the candidate
  pair in use and the candidate types each side offered, such as `pair host/prflx, offered host 4 srflx 2 / prflx 2`; `mdns` is a hidden
  `.local` host address; when failed or still checking, also the number of candidate pairs and the checks sent and answered on them, such as
  `pairs 4, requests 20, responses 0`), at the same moments one line with the shape of each candidate sent and got (the other's come by
  themselves and in its description; repeats counted once): type, kind of address (`mdns`, `v4-private`, `v4-cgnat` for 100.64/10,
  `v4-link-local`, `v4-public`, `v6-global`, `v6-link-local`, `v6-ula`, else `v4-other`, `v6-other` or `other`) and `udp`/`tcp`, whether
  both phones' public IPv4 from STUN are the same (`yes`, `no` or `unknown`; compared in memory, only the word logged), and the
  `icecandidateerror` codes and failed `addIceCandidate` calls by their name, such as `ice #2 sent host mdns udp ×2, srflx v4-public udp; got
  srflx v4-public udp; same public v4 yes; errors 701` (`src/sync/candidates.ts`). This tells apart "the other sent no address in the Wi-Fi",
  "it sent a `.local` name that didn't resolve" (sent, but no pair for it) and "it is on another network". At the start, the camera
  permission (`camera granted|prompt|denied|unknown`), since without it the browser hides its address. Then a phone joining and leaving
  (its peer id cut to 4 characters), the number of phones, the lists sent and received (number of ids), the records sent and received per message, the total sent on connecting, `no list in time` (`WAIT_FOR_LIST`), unreadable
  lists or records, a send that failed (its kind) and every error Trystero reports (its code, such as `peer-connect-failed`).
- **What it never records:** the key, the room name or anything made from it, names, decks, games or any record's content, error messages
  (they can hold the room), IP addresses, ports or `.local` names. Only counts, states, codes and candidate types and shapes. A unit test in
  `connection.test.ts` syncs a made-up group and checks the log holds none of them; `log.test.ts` feeds a stand-in connection made-up
  candidates and checks the lines; `e2e/connection-log.spec.ts` checks the same on two simulated phones.
- **Passing it on:** Settings → the group → Share, the row "Connection log" with its line count (updated every second) and one button, **Send**:
  the share menu with `connection-log-<date>.txt`; a phone without a share menu copies the log instead and says so (et-26). No Copy and no
  Clear since et-26: every start of the app writes a line with the time, so a test is found by its time.
- **How to remove it:** delete `src/sync/log.ts`, `src/sync/log.test.ts`, `src/sync/candidates.ts`, `src/sync/candidates.test.ts`,
  `src/features/settings/ConnectionLog.svelte`, `e2e/connection-log.spec.ts` and the test "logs the join…" in `connection.test.ts` (with `getRelaySockets` and `onError` in its mock);
  then the `note(…)` calls and `rtcPolyfill` in `connection.ts`, `logStart()` in `main.ts`, `<ConnectionLog />` in `Group.svelte`, and
  `define` in `vite.config.ts`. `sendFile`'s `name` may stay. Phones keep a `connection-log` item in localStorage; it is small and harmless.

Why not a library such as Yjs, Automerge or Evolu: the merge rule is a few lines, and none of them knows that owners win.

Why not [iroh](https://github.com/n0-computer/iroh) (checked 2026-12-15): it is strong for native apps, but in a browser
[all its traffic goes through a relay server](https://docs.iroh.computer/deployment/wasm-browser-support), there is no official
browser package, and using it means writing a Rust/WebAssembly wrapper. Its free public relays aren't meant for production.
The connection test failed on mobile data, but iroh would also need a relay there. Look again if the app ever becomes a
native one; `sync` is separate so it can be swapped.

## Group

- **The key** is 128 random bits, shown as 36 characters in groups of four. The last four are a check, so a typo is noticed instead of
  opening an empty group. Entering it as text is the basic way to join; the QR code is only faster. In a link it goes after `#`, so it isn't
  sent to the host.
- **The QR code** (built on 2026-12-16) is under "Show the key" in Settings → the group → Invite: black on white, a quiet zone of four squares, error correction M.
  It holds a link to the app, `https://atlas.n62.dev/#join=` and the key without spaces (`src/sync/key-link.ts`). Settings' "+" → "Scan a QR code", or "Scan QR code" beside the
  key field, reads it with the camera inside the app and joins the same way as typing. Another code says "That isn't a Deck Atlas key" and it
  keeps looking. The camera stops when the scanner closes, when it has read a key and when the app goes to the background. Without a camera
  the button isn't there; a camera that isn't allowed says to type the key.
- **A link** with the key, from the phone's own camera or pasted into the key field, only fills in the field of "Join a group". The
  key leaves the address and the history at once, and the person taps Join. A link of a group the phone has opens that group (et-28). In an iPhone's browser tab it
  adds "iPhone: add the app to the Home Screen first, and join there". In a tab where the app is already open the link only changes the
  address after `#`; the app notices that too and does the same.
- The group's id, the encryption key and the room where phones meet are worked out from the key, so nothing else has to be entered.
- **Starting a group** (2026-12-17) asks for the group's name, then for your own, and then offers "Add your decks" and "Invite the others".
  Every group has a name from its start; there is no code for one without (Norman, 2026-12-16). **Joining** asks for the key, then for the
  group's data, and only then "Who are you?" with the names in it. Otherwise everyone who joins would add themselves a second time. The name
  comes with the data, and until then Settings and home show none. Rename is at the top of the group in Settings.
- Picking someone who already uses the app asks first: it is right for a new phone.
- "That's not me" takes back only this phone's answer. The player is given back to everyone once no other phone's answer stands: a wrong
  tap on Anna's name must not unlock Anna's decks, also when her own answer hadn't reached that phone yet. Tested in `src/db/uses-the-app.test.ts`.
- Leaving the group deletes its database from this phone (et-28), for whoever started one instead of joining, with the running game and
  "Last table", which point at its players and decks, and opens the next group, or none. Settings doesn't offer it while a game runs. Saving a player, deck or game on a phone in no group fails, so
  nothing goes to the next group. If the phone holds decks or games, the dialog says that those no other phone has yet are lost, and to send a
  file first.
- A lost phone: install, enter the key, get the data from anyone, pick your name.
- iPhones keep an installed app's storage separate from Safari's, so joining happens inside the app. That is why the app scans by itself:
  the iPhone's Camera app would open the link in Safari, in the wrong storage. Safari and Firefox have no `BarcodeDetector`, so the app
  brings its own decoder.
- **Library:** `qr` by Paul Miller (MIT or Apache-2.0, no dependencies, updated in 2026) makes and reads the codes, so both are sure to agree.
  jsQR reads codes too, but its file alone is 257 KB (57 KB compressed) and it hasn't changed since 2021; lean-qr and qrcode-generator only
  make them. Both halves load only when needed, the maker (6 KB compressed) with "Show the key" and the reader (17 KB) with the scanner, and
  the service worker keeps them for offline use. Its notice is in `LICENSE`.
- Later: removing someone means a new key that everyone else has to enter. They keep what they already have.

## Moving over from the old page

Done (Norman, 2026-12-18). Once, for this group only: a script turned the old page's last backup into an ordinary Deck Atlas file for
the new group, Norman joined with the key it made, opened the file and shared it. The script (`tools/move-old-data/`) and the test that
ran it on a made-up backup are gone, in git at 0f55a28; the old folder is archived privately. `.gitignore` still keeps `deck-atlas-*.txt`
and backups out of git as a safety net.

## Keeping the app and its data on the phone (et-31)

- **Storage protection** (build-7). Without it a browser may delete the database, the preferences and the offline copy when the phone runs
  low on space. The app asks for it after joining or starting a group, after opening a file and after a game is saved with Done
  (`keepData` in `src/db/keep-data.ts`): at most once while the app runs, and not at all once the browser keeps the data. Chrome and Safari
  decide by themselves (an installed app usually gets it), Firefox asks the person. Settings › About says "This phone keeps the data." or
  "The browser may delete the data when the phone runs low on space. Install the app to keep it."; nothing else mentions it, so it never
  nags. The other phones hold a copy anyway, except of games only this phone recorded.
- **"Update" with two windows** (build-4). On Android the installed app and a browser tab share one service worker. "Update" in one
  switches both to the new version, whose cache no longer holds the old version's files. The other window then offers "Update" too
  (when no game runs), which reloads it. If the QR code's file is gone before that, the group's page says "Couldn't show the QR code.
  Close the app and open it again."
- **The offline copy is checked** (build-8). `dist/sw.js` lists every file with its SHA-256 (`offline/vite-plugin.ts`), and the worker
  downloads each with it as `integrity`. A file from another version, as a deploy landing between two requests could give, fails the
  download like a missing one, and the old version stays. On 2026-12-18 GitHub Pages served the files byte for byte (the static files
  matched a local build, no service in between).

## Checked, and not checked

Checked on 2026-12-15: Trystero 0.27 limits, relay settings and Node support (its docs); Scryfall's `/cards/collection`
accepts browser requests and returns types, mana values and colours; Moxfield blocks automated access (developer reports);
Archidekt's API answers only its own site. Trystero's docs put connections that need a TURN relay at about 10–15%.

Not checked: a Wi-Fi without IPv6, recovery after a phone was locked, two guests of one hotspot (see the hotspot test), two different Wi-Fi
networks, Scryfall's documented request limits (its page refused automated access).
