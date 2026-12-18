# et-49: "Delete for good" only on your own decks

Norman, 2026-12-18, from docs/owner-gap.md: close story 2, the one case that can't be put right by hand. The first half of way 1 only.

- "Delete for good" is offered only on decks whose owner is you (the player this phone answered "Who are you?" with). On someone else's
  deleted deck it doesn't show; `deleteDeckForGood` refuses someone else's deck, as `edit` refuses what isn't allowed.
- Guests' and others' deleted decks stay in "Deleted decks" until their owner uses the app. Say that in one short line where the button
  would be, only if needed to avoid a puzzle (keep text short).
- Owner changes stay as they are (Norman didn't pick the "also limit owner changes" part). No change to stored data or merge.

Tests: `src/db/deleted-decks.test.ts` (Tobin can't delete Isolde's deck for good, also while she doesn't use the app; his own he can), the
screen in e2e. Docs: docs/owner-gap.md section 4 gets Norman's answers; "Which version wins" in docs/data-and-sync.md; the BACKLOG line
says story 2 is closed; README row; a phone check.
