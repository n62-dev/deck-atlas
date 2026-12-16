# 5g-2. OLED question and AMOLED mode

Plan: 5g, part 2. Touches the table, tiles, Settings (Display), preferences, a measuring script in `tools/`.

Do part 2 of step 5g: the first-start OLED question and AMOLED mode. Part 1 is committed; part 3
(commander art) is another package.

Read: docs/battlefield-design.md "Look" with "New look, atlas as home, AMOLED mode" and "Built in step 5g",
then mockups/looks.css, looks.js, table-looks.js, check-looks.mjs and measure-burn-in.mjs.
Norman dropped the "Spotlight" idea (mockups/spotlight.*) on 2026-12-16: build only the agreed mode below.

What to build (all agreed; details in the doc):
- At first start the app asks once whether the phone has an OLED screen, with "Yes, or not sure" as the
  first answer. Never during a game, and never in the way of a QR join link. Settings, Display: "OLED
  screen" yes or no. Per phone, in src/core/preferences.ts, never shared.
- AMOLED mode: full black (#000 tiles). Zeros, plus, minus, borders, the other middle buttons and the names
  of waiting players are hidden and come back for 5 seconds after a touch. Three dots stand for an empty
  small field. Only the words are left of "End turn", and it always works on the first tap. Warnings light
  the border for 5 seconds, then the life total keeps the colour.
- It never dims. Numbers wander 1 pixel every 2 seconds, never while a finger is down, and the areas to tap
  don't move. The floating "+1" lies beside the number and must not catch taps.
- AMOLED mode off: everything stays in its place.
- 2 to 6 players, Duel, Two-Headed Giant, the slim device, gravestones, the player window and the end
  screen all work in it.

Tests:
- e2e, in CI: nothing overlaps while it wanders (as check-looks.mjs checks), tap areas keep their place, no
  wandering while a finger is down, the "+1" doesn't catch taps, at the phone sizes of table-fit.spec.ts.
  Several fingers at once in AMOLED mode.
- Measure burn-in in the real app the same way as mockups/measure-burn-in.mjs, with a script under tools/
  that CI doesn't run. Put the numbers (busy pixels, hardest 1%) for 4 and 6 players, AMOLED mode on and
  off, into the table in the doc and into your report.
