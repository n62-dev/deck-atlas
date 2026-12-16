# 7c. Player page

Part 7c of PLAN.md. Read [steps-6-and-7.md](steps-6-and-7.md) first.

Mockups: mockups/chronicle-pages.js (tap a player).
- The total with the place, a row per table size (fewer than 5 games: only the record), their own decks,
  the decks they borrowed, and Against: for every opponent the games both played and how many each won. A
  teammate in Two-Headed Giant is no opponent.
- Pages always show all games; the chips don't apply.
- Against is a plain function in src/core with tests (2HG, draws, a merged player).
- An inner screen: back goes to the ranking with its chips. Decks open their page in Atlas.
