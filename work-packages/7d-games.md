# 7d. Games

Part 7d of PLAN.md. Read [steps-6-and-7.md](steps-6-and-7.md) first.

Mockups: mockups/chronicle.js (Games) and chronicle-pages.js (tap a game); chronicle-games.js shows what
a live game has.
- The list by night: a night runs until 6 in the morning (00:20 belongs to the evening before), in the
  phone's own time zone. One line per night with date, number of games, wins per player and "1 draw"; a tap
  opens its games (who won with which deck, against whom, table size); a tap on a game opens its page.
  Grouping by night is a plain function in src/core with tests (midnight, 05:59, 06:00, a change to
  summer time).
- A game's page as in "A game's page" in chronicle-design.md: live games by place with the turn and the
  way out; old-page games just players and decks, winners first. "How did it end?" for a draw.
- Only the winning move and the note can be changed, by whoever "Who may change what" in data-and-sync.md
  allows, and they reach the other phones (test with the simulated phones).
- Names open their pages. Back goes up one screen at a time.
Then tick 7d. Step 7 stays open until 7e.
