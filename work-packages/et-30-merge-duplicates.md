# et-30: Merging duplicates (players and decks added twice)

**Norman, 2026-12-17:** do it now; friends join tomorrow and someone will add a player or deck twice ("Tobin" and "tobin"). BACKLOG
"From the architecture pass", **Merging duplicates** (Norman, 2026-12-16): the data can hold a merge (`mergedInto`), but nothing in the app
offers one. Notes there: a player who uses the app merged into one who doesn't must not unlock their decks (`data-6`); the page of a merged
deck must change the kept deck, not the merged-away one (`screens-2`); two merged players seated in the same game count once (`stats-10`).
Merges stay final (docs/data-and-sync.md: games and players can't be deleted, merges stay final). Read docs/data-and-sync.md (who may
change what, which version wins, `mergedInto`) and the architecture pass's reports for those ids in
`../deck-atlas-app-architecture-pass/reports/` first.

## Phase 1: mockup, then stop

`mockups/merge.html` in the app's real look, ids M1, M2: where a merge is offered (a player's page in Chronicle or Atlas's player chips;
a deck's page), how the two are picked (which one stays: its name, its owner), a clear confirmation that says it can't be undone and what
happens (games, decks, records move to the kept one), who may do it (the rules from data-and-sync.md: e.g. a deck's owner, players
not using the app by anyone), and maybe a gentle hint when a new name looks like an existing one ("Tobin is already here") so
duplicates don't happen. Your recommendation, questions for Norman. Commit by name, report, **stop**.

## Norman's design (2026-12-17, 23:40, after `mockups/merge.html`)

Not M2's permanent card ("auto messages assume stuff; the group knows its duplicates, the problem is knowing that merging exists"):
- **Merge options on every player's and deck's page** (M1's quiet buttons: a player's page in Chronicle; a deck's in "Change the deck"
  beside Delete). The flow as in the mockup: pick the other one, choose which stays, the red "Merge for good" question.
- **One notice at the first possible duplicate** (exact same name for players; the same owner and commander for decks; never played
  together): e.g. "Two players are called Tobin." with **Check** (not "Merge them"): Check opens the two side by side, from where merging
  is one step, or close. The notice also teaches: "Every player and deck has merge options on its page." And it asks whether to mention
  possible duplicates again: **Keep mentioning** / **Don't mention again** (per phone; changeable in Settings, e.g. under Battlefield
  or the group's page: say where). Never more than one notice at a time; dismissed duplicates aren't mentioned again on this phone.
- **No near-name guesses** ("Looks like Tobin…" is out); the existing exact-name block on one phone ("Already in the list") stays, and
  may offer to take the existing one if that is simple.
- Rules as recommended: anyone may merge a guest (not using the app) into another player; only the person themselves can merge their own
  player away or two of their own decks; two who played in the same game are refused (stats-10); decks only with the same commander; the
  kept deck stays as it is, nothing copied.

## Phase 2: the app

Build the pick on the existing `mergedInto`, with the three notes above as tests (data-6, screens-2, stats-10), sync to other phones
(a merge made on one phone reaches the others and a file), Chronicle and Atlas counting the merged pair as one. Docs: data-and-sync.md,
atlas/chronicle design docs, BACKLOG (remove the item). Done: npm test, check, build, mobile-chromium e2e; one commit; README row marked;
this file deleted; a phone check line.
