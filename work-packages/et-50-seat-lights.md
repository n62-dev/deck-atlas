# et-50: seat lights J in the app

Norman picked option J of `mockups/seat-lights.html` (2026-12-18) and said go. Build it on home's device, as the mockup draws it.
`mockups/seat-lights.js` is the source of truth for the numbers (sizes, speeds, fills, the glow); read J's code there, not options A to I.
Design doc: `docs/battlefield-design.md` (the seat lights and home's device); write there what changed, short.

What J is (Norman's words, settled; don't change any of it):
- The device's star becomes a **6-point star**, with **6 sockets on its 6 tips**, drawn as in the mockup (C's socket look). The sockets
  are always there, also on home, empty.
- The **seat lights ride in the sockets** and turn with them. They don't slide; a light only fades in or out. Which sockets light per
  player count (J's table in the mockup): 2 opposite, 3 a triangle, 4 a wide rectangle (top and bottom open), 5 all but the bottom, 6 all.
  This replaces the table angles: `seatLights`/`AROUND` in table-layout.ts are no longer used for the lights. Keep AROUND if the table
  still needs it; delete only what becomes dead.
- **Home:** inner and outer ring turn as one, at the outer ring's pace. **While choosing** (the window open): the inner ring turns the other
  way, 3× as fast as the outer, eased in and out with the window's 0.7 s switch, as the mockup does.
- **While choosing, the whole inner section** (everything inside the inner groove, core included) gets the glow home's core shows when
  pressed (`HomeCore.svelte`, `.core::before`), slightly stronger (the mockup's 0.65 / 0.28 at the same stops), fading with the switch.
  **No ring line changes colour.**
- Home's taps that spin the rings (`spin()` in Home.svelte) keep working. Check whether a ring jumps back when a spin ends (suspected);
  fix it if so.
- The chosen type orb overlapped a passing light by about 4 px in the mockup: make sure it doesn't in the app.

Constraints: files under 300 lines (Home.svelte is at 274: split, don't squeeze); `prefers-reduced-motion` as home already handles it;
the three type orbs, the window and the battlefield are untouched. Update or replace the e2e/unit tests that checked the old lights
(table-layout.test.ts, any home/seat-light spec). Check at 360×640, the default phone and sideways, and in AMOLED.

Done: J on home and while choosing, as in the mockup; tests green; left: Norman tries it on a phone.
