# Build the device family from the approved mockup (Norman, 2026-12-16)

Build what `mockups/device-family.html` shows, as approved: read the section "Device family mockup" in `docs/battlefield-design.md`
first (decided options, the changes after the approval, the placement rule for the type orbs). Open the mockup in Chromium and compare
as you build; `mockups/check-family.mjs` measures what must stay clear. Check `git status` before editing that doc.

Decided:
1. **Home:** portals lower, 22 px clear of the device; home and the new-game screen use the same places.
2. **Portal → way back:** the portal's orb itself flies to the bottom middle and becomes the way-back orb, and flies back on the way
   back. Portals look like today's way-back orb. The way back's halo shows only while the orb rests there.
3. **Table:** no turning ring or dots behind End turn. The blue turn mark stays, as in the mockup (v7, approved by Norman): a 4 px blue line snug on the
   button's edge, no dot, 1 px past a 3 px grey ring, the same on the round orb and the slim bar of 5 and 6 players. On the round orb
   it is an arc (56°) that turns to whoever's turn it is; on the slim bar it jumps to the seat: the end, the side, or for the corner
   seats (5: top two; 6: top two and bottom two) the corner. Names beside the slim bar don't move (Norman). Details in
   `docs/battlefield-design.md`; the drawing is in `mockups/family-table.js`. Today's `arc(91, …)` in `Table.svelte` lies 7 px into
   the bottom player's life with 3 players (more numbers in the doc); it can only move in together with the orbs. Add the mark to the
   checks in `e2e/fit.ts`: it covers no name, life, − or + at any player count and turn. Menu, Planechase,
   dice and mana are small orbs **joined to the End turn orb by short dark grey bars, with a dark grey ring round the big orb**, along the
   lines between tiles, for 2–6 players and Two-Headed Giant. They cover nothing.
4. **Way back without the black bar:** clear, with a soft halo; lists scroll under it with room at the end; on the iPhone the orb sits
   above the home indicator.
5. **Battlefield orb on home:** soft inner glow, light blue in the middle fading to grey at the rim, nothing outside.
6. **Choosing the battle:** each game type is an orb round the device, placed by the mockup's rule from the registry's length (at most 6,
   then a "More" orb); the chosen one grows and shows its icon; "To the table" (or a second tap on it) sends it into the device and the
   start screen opens out of it. Back is the way-back orb. "Tap to change" is gone from the start screen.
7. **Small orbs' three dots turn** slowly, neighbours in opposite directions, on one shared clock; nothing turns with Reduce motion.

The type orbs read everything from the game-type registry built in fb-2 (label, icon, line under the orb, counts, order). Adding a type
must stay adding data. Keep the back button (`src/ui/back-button.ts`), touch (`src/ui/press.test.ts`, `e2e/touch.spec.ts`), table fit
and AMOLED tests passing; extend `e2e/table-fit.spec.ts` and `e2e/home.spec.ts` for the new parts. Tick nothing in PLAN.md unless a step
says so; report what Norman should try on both phones.
