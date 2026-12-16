# Table fixes from Norman's feedback (2026-12-16)

Three fixes Norman found on the phone. Decided with him; build them, test them, write the decisions into
`docs/battlefield-design.md`. Check `git status` before editing that doc (a design session may have it open).

1. **The orb in the middle of the table is not centred.** Find out where and why (which player counts, layouts, screen sizes, with and
   without the home indicator), centre it, and add a check to the table-fit tests so it can't drift again.
2. **The window for poison, commander damage and the other counters covers the whole table.** It becomes a **centred card with room
   around it**. A tap on that room closes it, and that tap does nothing else (no life change underneath). The X stays. The back
   button still closes it (`src/ui/close-on-back.ts`). It must fit 2–6 players and Two-Headed Giant at every size the table-fit tests
   use.
3. **Holding − or + goes far too fast.** Holding now changes life by **5 per step**, and the steps come **clearly slower**, so people
   at the table can react and let go in time. A tap still changes by 1. Pick the delay before the first step and the time between
   steps (Norman judges it on the phone; say what you chose), in one place so it's easy to change. Touch has broken before: keep
   `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing, and test with several fingers at once, including a finger held on one tile
   while others tap.

Report what Norman should try on the Fairphone and the iPhone.
4. **From the scaling review** (`docs/scaling-review.md`, finding 1): the home screen's last-game query (`live(readLastGame)` in
   `src/App.svelte`, `src/db/last-game.ts`) reads every game with its whole timeline and stays open during a game, running again after
   every Wi-Fi message. Open it only while home is shown. No change to stored data (the `playedAt` index comes with g-1).
