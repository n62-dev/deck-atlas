# 6d. Entering the style

Part 6d of PLAN.md. Read [steps-6-and-7.md](steps-6-and-7.md) first.

Mockups: mockups/deck-style.js (from the form), and the small map on the deck page.
- A row per archetype (aggro, control, combo, midrange) with − and + in steps of 5, "20 left to give", and
  a dot on a small map, hollow until all 100 are given. Save when nothing is left, or "Leave the style
  empty" when all four are empty.
- Holding: one step when the finger goes down, then about six a second after half a second; stops at 0 and
  100, when the finger lifts or slides off; only one finger counts at a time. Battlefield has
  HoldButton.svelte and press.ts for this: move what both need to src/ui instead of copying it, and keep
  press.test.ts and touch.spec.ts passing. Test several fingers at once on the style rows.
- The geometry in src/core with tests ("Geometry, taken over from the old page" in atlas-design.md):
  corners, midrange pulling m/3 on each corner, the zones (midrange hexagon max <= 0.55, tempo band). The
  old page's code is in ../deck-atlas: read it to check that a dot lands where it did, and copy no real
  names or decks from there.
- The deck page (6b) and the form (6c) get the small map.
