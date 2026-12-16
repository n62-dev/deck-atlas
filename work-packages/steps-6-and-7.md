# Steps 6 and 7: for every part

Read this before your package if it is a part of step 6 or 7. The parts were split with Norman in PLAN.md: do your part as its text there
says, and nothing of the next part.

Read: the design doc the step names (docs/atlas-design.md or docs/chronicle-design.md) with its "How to
use the mockups", the mockups your package names (open them and follow them), and docs/data-and-sync.md
before touching stored data.

Good to know:
- Rules and statistics go in src/core with tests; screens call core and db and calculate nothing.
  src/core/ranking.ts (resultsOf, pick, winRate, ranking) is the only place for records and the ranking.
  Who may change what is mayEdit in src/core/permission.ts; who "you" are is `me` from src/db/group.ts.
- A change to stored data comes with an upgrade step and a test that opens old data.
- An inner screen (deck page, player page, a game's page) is a screen above the area's first one: back
  goes up one screen through the back module in src/ui. Features don't import each other: a link from
  Chronicle to a deck page goes through src/App.svelte.
- The mockups' check script (mockups/check-areas.mjs for Atlas, check-chronicle.mjs for Chronicle) shows
  what was checked at phone and computer size; do the same in e2e for the real screens.
- Tests use made-up names only (like mockups/example-group.js). The group's real data never goes into the
  repo. Where a "done" needs the real data, test with made-up data and say in your report how Norman
  checks it on the phone.
