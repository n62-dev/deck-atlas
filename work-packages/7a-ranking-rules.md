# 7a. Ranking rules

Part 7a of PLAN.md. Read [steps-6-and-7.md](steps-6-and-7.md) first.

No screens. Read "To change in step 7" and "Rules for special cases" in docs/chronicle-design.md.
Norman decided (2026-12-16): the moving script stops on an old game that is neither a draw nor has a
winner, and names it; Norman fixes it on the old page and runs the script again.
- ranking in src/core/ranking.ts: the higher percentage as shown first; at the same shown percentage fewer
  games first; only the same percentage and the same games share a place, and the next is skipped (1, 1, 3).
  Rows below 5 games keep having no place. Tests for each, including ties of three.
- A saved game has one winning side or a draw: saving refuses empty winners (src/db/finish-game.ts), with a
  test. Battlefield's end of game already always has one; check it still passes.
- Old games without a winner: tools/move-old-data/move.ts stops on them with a Stop that names the game,
  as it does for several winners; add a case to its tests. compare.ts then no longer needs to leave them
  out, and resultsOf no longer needs "undecided".
- docs/data-and-sync.md: the winners line ("none if nobody knows") and the "Added afterwards" column, which
  describes something that moved to Later. Then delete "To change in step 7" from chronicle-design.md.
- tools/move-old-data's comparison with the old standings must still pass with the made-up backup.
