# Work packages

For a coordinator that gives one package at a time to an agent, in the order below. [PLAN.md](../PLAN.md) stays the place where a step is
ticked; a package file only holds what its agent needs to start, and is deleted when its part is ticked. Written 2026-12-16; Norman's
answers to the open questions are already in the packages.

## How to start an agent

The prompt is one line, so neither the coordinator nor the agent loads the other packages:

```text
Read work-packages/every-agent.md, then do the work package in work-packages/<file>.
```

To look for bugs on an Android emulator instead of building a package, follow [docs/emulator-test.md](../docs/emulator-test.md).

## Rules for the coordinator

- **One package at a time, in order.** Before starting one, check that what it needs is ticked in `PLAN.md`, and run `git status`: if
  another session has uncommitted changes in files the package touches, wait or ask Norman.
- **Norman is not in the agent's conversation.** An agent that meets a decision that is his stops and reports it. Ask him, write the answer
  into the package file (and the design doc), and start the agent again.
- **After each package:** read the report and `git show --stat` of its commits, check that it committed only its own files, and run
  `npm test` once more. Ask Norman before pushing. Before a push run `git fetch` and look at what else would go along; after it, check CI with
  `gh run list -R n62-dev/deck-atlas` (the iPhone tests only run there).
- **Phone checks** can't be done by agents. Collect what Norman should try from each report and give it to him as one list.

## Order

| # | File | Needs |
|---|---|---|
| 1 to 68, 70, 71 | done, from a-back-button.md to et-48 (also fb-, g-1, 8a, s-, v-1, ci-1, tx-1): each is ticked in PLAN.md and described in its design doc; the long rows are in git (before 2026-12-18's cleanup). What Norman still tries on a phone is in phone-checks.md. Open for Norman: is the turn mark still easy to see on the lighter ring (et-43)? | — |
| 69 | et-45-filters.md: done; the filter window, design A of `mockups/filters.html`: a filter button (the kit's square) beside Atlas's search and Chronicle's switch opens a window from the bottom with every kind (Player, Style, the new Bracket; Table size as circles, Year), "Show 3 decks" on its main button, the undo arrow at its top, a second tap lets go; on the page only the chosen filters as blue chips with ×, "3 of 18" and the undo arrow; the chip rows and "3 of 18 decks · Clear" gone; Atlas's search says "Search" and its head stays at the top of a long list (S1); one component for both (`src/ui/FilterButton.svelte`, `FilterChips.svelte`, `filters.ts`); `e2e/filters.spec.ts`; left: Norman tries it on a phone | 68 |
| 72 | et-49-delete-for-good.md: done; "Delete for good" only on your own decks, so a phone that is behind can't wipe someone's deck (owner gap, story 2, closed): `deleteDeckForGood` refuses others' decks, the page shows "Only Isolde can delete it for good." under Restore on a guest's deck; no change to stored data or merge; see "Restoring and deleting for good" in docs/data-and-sync.md | 64 |
| 73 | et-50-seat-lights.md: done; seat lights J on home's device: a 6-point star with six sockets on its tips, the lights riding in them in balanced patterns and only fading, the inner section glowing and the inner ring turning the other way 3× as fast while choosing; the sockets 5 px inside the edge so the chosen orb clears them; home's spins keep their angle (they jumped back); `AROUND`/`seatLights` deleted; see "Seat lights J (et-50)" in docs/battlefield-design.md; left: Norman tries it on a phone | - |

## Not ready for an agent yet

- **7e. How games are won:** Norman decides what it shows once there are live games (BACKLOG.md). Then a package like 7d.
- **Step 8. Moving in.** The QR code is done. **Restoring deleted things** is done (package 16). **The "unofficial fan content" notice** is done (package 17). **Moving day** is
  Norman's: last backup on the old page, publish, join with the key, close the old page (agreed, no code); after it an agent deletes
  `tools/move-old-data/` and its tests.
