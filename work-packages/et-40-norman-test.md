# et-40: Norman's test of Atlas, 2026-12-18

Build "Norman's test, 2026-12-18 (et-40, to build)" in `docs/atlas-design.md`, blocks 1 to 5 below, all but the filter UI (its mockup
comes first; leave the chip rows and "3 of 18 decks · Clear" as they are). Chronicle is et-42, built at the same time in another worktree:
touch only Atlas's files and shared ones you need (say which in the report). Read `every-agent.md` first. Made-up names only.

## Blocks

1. **New deck and Change the deck** (`docs/atlas-design.md`, "Norman's test, 2026-12-18"): the owner's name and a square switch button
   right of the title with a small list (players, "+ Someone new"), on both pages, replacing "Someone else’s?" and the chips; "Deck name"
   for "Short name"; bracket circles; "Link". Tests: picking an owner through the list (also "+ Someone new" and "Already in the list"),
   the circles' width equals their height, the existing deck-form tests with the new words.
2. **The style page and pages that barely scroll** (`docs/atlas-design.md`, same section): one button, grey with "35 left", blue "Set"
   at 0; Clear as an undo arrow beside "?", applied at once, Back returns with no style; pages that nearly fit don't scroll, others keep
   Back, title and the main button in place. Tests: the button's words and state through a share-out, Clear then Back leaves the deck
   without a style, no page in the list scrolls at 412 x 915 / 390 x 844 / 360 x 640 unless it must, and where it must, Back and the main
   button stay in view after scrolling (WebKit too; no mouse wheel there).
3. **The map tab** (same section): no "not on the map" line; a greyed-out example card for "Tap a dot"; "Select" for "Which one?"; "18
   decks" right of the title. Tests: the example card and its words, "Select", the count beside the title (also at 200 %). The filter
   rework is not in this package: its mockup comes first.
4. **The deck page and a description** (same section): a pen beside the name for Change the deck; "Deck list ↗" a blue link ending the
   owner line; an optional description (deck field `description`, up to 300 characters, trimmed, empty stored as none) on both forms and
   on the deck page. Data: the field in the deck's type, saving, sharing and backups, merge (the kept deck keeps its own, or the other's
   when it has none), `docs/data-and-sync.md`; a deck without it as before. Tests: unit for saving, sharing and merge; e2e for adding a
   deck with a description, seeing it, changing it, and the pen only for whoever may.
5. **The Atlas page** (same section): "Other" for "No style yet"; "No decks match" with no button. "3 of 18 decks · Clear" goes only
   with the new filter UI (not in this package). Tests: the words. The consistency audit's results become their own package.

## Done when

Every block is built with its tests, docs say "Built" where they said "to build", npm test, check, build and the full mobile-chromium run
pass, and the phone check is in `phone-checks.md`. Keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing. WebKit runs in CI: no mouse
wheel there, wider fonts. Update the docs ("Built"), the README row, delete this file.
