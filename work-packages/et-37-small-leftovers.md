# et-37: Small leftovers of the night (tester round 1, et-32, et-33)

No design questions here (those wait for Norman); each is a plain fix, smallest change, a test for each.

1. **E2-1 (tester, `~/Documents/source99/deck-atlas-tests/2026-12-18/findings/E2.md`):** after "Merge for good" the app lands on Atlas.
   It should land on the page of the one that stays (a player's page in Chronicle, a deck's page in Atlas), where the merge started.
2. **E1-3 (findings/E1.md):** the group page sideways needs scrolling to be usable: check what "nearly unusable" means in the finding;
   make it fit or scroll as the other Settings pages do sideways (et-14's sideways rules), without changing the upright look.
3. **et-33's open note:** a three-digit life total (e.g. 120, 100+) can cover − or +: keep the signs clear of a three-digit total at
   every size (or let the total shrink a step), 2-6 players and a duel.
4. **et-32's leftovers** (docs/battlefield-design.md, "The re-check's leftovers (et-32)", "Not done"): at 200 % the tiles at the short
   ends with 2, 3 and 5 players (a pill or the small field touches the life total); the start screen's arrow over the "40 life" button
   at 200 %; the duel's player window's Close squeezed to an oval at 200 %.
At 100 % everything stays as it is (before/after screenshots). Done: npm test, check, build, mobile-chromium e2e; one commit; README
row marked; this file deleted; a phone check line.
