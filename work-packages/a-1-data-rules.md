# Who uses the app, a deck's new owner, leaving a group (architecture pass, Norman 2026-12-16)

From the architecture pass of 2026-12-16. Its findings are outside the repo, next to it:
`../deck-atlas-app-architecture-pass/reports/data.md` and `tests.md` (find a finding with `grep -n '^### data-1'`), the verifiers'
steps in `../deck-atlas-app-architecture-pass/verified/`. Line numbers there are those of commit 4c874a0: find the code by the names
they give, and check each finding against today's code first. Don't copy the reports into the repo.

Norman's decisions:

1. **"Uses the app" per phone** (`data-1`, `data-2`, and `data-6` with it): a player keeps one entry per phone. Each phone adds and
   removes only its own, merged per entry; "uses the app" means the list is not empty. "That's not me" removes only this phone's
   entry. No migration: no phone holds real data yet. Check `data-6` (merging a player who uses the app into one who doesn't) under
   the new rule, and `tests-4`.
2. **A deck's new owner** (`data-4`): an edit that changes a deck's owner stamps every field of the deck anew, owner-marked only if
   the editor is the new owner; from then on the new owner's edits win. Add the two rows of "Which version wins" in
   `docs/data-and-sync.md` as tests.
3. **Leaving a group** (`data-3`, `tests-1`, `screens-6`), no decision needed: no "Leave" while a game runs; leaving clears the running
   game and the last table; `create` in `src/db/edit.ts` refuses when the phone has no group. The leave test's phone holds a deck and
   a game first and checks every table is empty after. The leave dialog suggests sending a file first when this phone may hold the
   only copy. Update `docs/groups-design.md` where it calls the running game after leaving harmless.

Also: `data-7` (the doc says the app suggests merging; nothing merges yet): correct the doc.

Tests in the style of `src/db/evening.test.ts` for every case the reports describe (case A and case E of `data-1`). Update
`docs/data-and-sync.md`. Report what Norman should try on two phones.
