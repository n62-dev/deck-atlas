# 6a. Deck list

Part 6a of PLAN.md. Read [steps-6-and-7.md](steps-6-and-7.md) first.

Mockups: mockups/3-atlas.html → Atlas portal, decks.js and decks.css (List view).
- Atlas's first screen (src/features/atlas/Atlas.svelte is empty so far): a row per deck with a grey square
  where the art will go (6f), short name, "Owner · main style · B4", the record and the style as a thin bar.
- The record is the owner's games with the deck ("2 of 5", wins of games), the same rows as the deck
  ranking in ranking.ts; don't count it a second way.
- "No style yet": decks without a style in one folded group at the end; it opens by itself when a search
  finds only such decks.
- Search and chips as "Search and filters" in atlas-design.md: every word must match short name, both
  commanders, owner or main style; one row of player chips, one of style chips, at most one of each; a style
  chip finds decks whose largest share is that style (both on an exact tie); "3 of 18 decks · Clear".
- The matching and the main style are plain functions in src/core with tests (ties, no style, partners,
  words in any order). The map in 6e uses the same result.
- An empty group and a group of 60 decks both work (example-group.js has both).
Report: how Norman finds a deck by player and by style in the data the script moved over.
