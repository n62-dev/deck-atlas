# 5g-3. Commander art on the tiles

Plan: 5g, part 3, and 5g done. Touches the tiles, Settings (Display), preferences, a picture lookup in `src/ui`, maybe `offline/`.

Do part 3 of step 5g: commander art on the tiles. Then 5g is done.

Read: docs/battlefield-design.md "Look" and "Built in step 5g", the Decks section of docs/atlas-design.md
(pictures come from Scryfall), and PLAN.md steps 6c and 6f, which will use what you build.
Norman decided (2026-12-16): no art while AMOLED mode is on, even with the art switch on (Settings says
so beside the switch). Two partner commanders share the tile side by side, half each.

What to build:
- Settings, Display: "Commander art", off by default. Per phone, never shared.
- When on, a tile shows its deck's commander art from Scryfall. Every phone looks it up for itself and
  keeps it there; nothing about the picture is stored with the deck or shared. Offline the tile simply
  stays plain, with no error and no waiting. Life and name stay readable on any picture.
- Show the artist's name somewhere sensible (Scryfall's image guidelines ask for it).
- The lookup goes in src/ui, where step 6c moves the Scryfall search, so that 6f only uses it. Build
  nothing else for step 6.
- Few requests (one for all of a table's commanders if Scryfall allows it). The security policy in
  index.html already allows cards.scryfall.io. Decide whether the service worker in offline/ keeps the
  pictures, and keep it simple.

Tests: unit tests for the lookup without network; e2e with Scryfall faked: art on and off, offline.
Keep table-fit.spec.ts passing.

When it works: update battlefield-design.md "Look" (and atlas-design.md if the lookup changes what it
says), tick 5g in PLAN.md and update "Start here". In your report, list what Norman should try on the
Fairphone (OLED) and the iPhone: home and areas, press and slide, the first-start question, AMOLED mode
in a long game, art on and off, airplane mode, the back button.
