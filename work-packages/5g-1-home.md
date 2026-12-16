# 5g-1. Atlas device as home, and the window for a new game

Plan: 5g, part 1. Touches `src/App.svelte`, `src/ui` (device, way back), Battlefield's start, Settings (Display), preferences, many e2e helpers.

Do part 1 of step 5g: the atlas device as home screen and the window for a new game. Parts 2 (OLED,
AMOLED mode) and 3 (commander art) are other packages; don't start them.

Read first: docs/battlefield-design.md ("Look", with "New look, atlas as home, AMOLED mode", and "Built in
step 5f"), then mockups/3-atlas.html with atlas.js, device.js, device.css, choose-game.js, middle-menu.js
and looks.css. Commit f1e147d changed the mockup after the doc was written: the device turns faintly
behind the big round button, an arc points at whoever's turn it is, and the device's core has one size on
home and at the table. Read its diff. 5 and 6 players already have the slim device (SlimDevice.svelte,
"Built in step 5f"); keep it as it is.

What to build:
- The app opens on the atlas device: Battlefield at its core, Atlas, Chronicle and Settings as portals
  around it. Inside an area the whole screen belongs to that area. Moving between areas is a quick plain
  fade, none with reduce motion.
- The way back: the device waits half visible at the bottom edge. A tap goes home; press and slide goes
  straight to another area. Hidden during a game.
- Battlefield opens the new-game window on top of the atlas first (type of game, number of players, a light
  per seat, the turn order balance switch), then the start table. The first button on the table screen
  opens it again. Use what 5f built (Sheets.svelte, typeFor, the preferences); don't build it twice.
- For 2 to 4 players and Two-Headed Giant: the device behind the round button, with the arc, as in f1e147d.
- The device is drawn once, in src/ui (a shared part, see the folder rules); features don't import each other.
- Settings, Display: "Home screen: atlas or bar with 4 tabs", atlas by default. Per phone, in
  src/core/preferences.ts like the other settings, never shared.
- The back module's "am I at home?" now means the atlas device. Back from the start table goes to the
  new-game window, then home.
- A QR join link still opens Settings with the key filled in.

Tests: e2e for opening each area and coming back by tap and by press and slide (also with a second finger
down), the new-game window, the tab-bar setting, back at each level. Many e2e tests reach areas through
the tab bar: give them a helper, but don't run the whole suite with the tab bar on, because the device must
be covered. Keep table-fit.spec.ts passing.

Write a "Built in step 5g" section in docs/battlefield-design.md, like 5f's.
