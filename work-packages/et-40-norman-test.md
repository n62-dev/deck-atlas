# et-40: Norman's test, 2026-12-18

Norman goes through the app part by part. Each block is agreed with him and written into the docs first; this package builds them
together. Read `every-agent.md` first. Made-up names only.

## Blocks

1. **New deck and Change the deck** (`docs/atlas-design.md`, "Norman's test, 2026-12-18"): the owner's name and a square switch button
   right of the title with a small list (players, "+ Someone new"), on both pages, replacing "Someone else’s?" and the chips; "Deck name"
   for "Short name"; bracket circles; "Link". Tests: picking an owner through the list (also "+ Someone new" and "Already in the list"),
   the circles' width equals their height, the existing deck-form tests with the new words.

## Done when

Every block is built with its tests, docs say "Built" where they said "to build", npm test, check, build and the full mobile-chromium run
pass, and the phone check is in `phone-checks.md`.
