# Table rules from the architecture pass (Norman 2026-12-16)

From the architecture pass of 2026-12-16. Its findings are outside the repo, next to it:
`../deck-atlas-app-architecture-pass/reports/rules.md` and `battlefield.md` (find one with `grep -n '^### rules-1'`), the verifiers'
steps in `../deck-atlas-app-architecture-pass/verified/`. Line numbers there are those of commit 4c874a0, before the turn order
balance work (fb-2) changed `src/core/table.ts`, `ending.ts`, `src/db/running-game.ts` and `finish-game.ts`: find the code by name and
check each finding against today's code first. Don't copy the reports into the repo.

Norman's decisions:

1. **The recorded number of turns is the turn in which the game ended** (`rules-1`). A knock-out passes the turn only while more than
   one side is left. Tests: a duel, 4 players, Two-Headed Giant.
2. **Life below 0** (`rules-3`): at 3 life, 5 commander damage, +1 by hand, the 5 corrected away gives **4**, as if the damage never
   happened. Write the rule into `docs/battlefield-design.md` and test the orders.
3. **Out on their own turn, then a draw in the next turn** (`rules-8`): keep the code; correct the doc's sentence ("whoever went out
   before did not draw") to what the code does, with the reason (a board wipe tapped one player at a time is a draw of all).
4. **The app open twice on one phone** (`rules-4`): a small listener (for example the `storage` event, or BroadcastChannel) so that a
   window whose running game another window changed reloads it, or drops it once it was saved. A game is saved once. A browser test
   with two pages of the same context.

No decision needed: `battlefield-5` (the wake lock depends only on "a game is running") and `tests-5` (the two life-counter rules
without a test).

Keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing. Report what Norman should try on the phones.
