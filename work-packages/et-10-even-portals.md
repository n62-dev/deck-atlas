# et-10: the portals evenly spaced on home

Norman, 2026-12-17: on home (portrait) Chronicle and Settings stand at 140° from Atlas (`--a1` in `src/ui/Home.svelte`, `LOWEST` in
`src/ui/orbs.ts`), so the two bottom ones are closer together than to Atlas. Evenly spaced is 120°. **Norman: try 120°, keep it if it
fits.**

- Set 120° in portrait (landscape keeps its 100° from et-7). Everything that follows from the angle (the group's height and centring,
  `margin-top`, the beams, the way back's fan if it uses LOWEST, the seat lights) must still line up.
- Check with the fit tests at every phone size in `e2e/fit.ts` down to 360x640, and with CI's wide font: no portal, label or the group
  name cut off or overlapping, tap targets at least 48 px. If 120° doesn't fit somewhere, use the closest angle that fits everywhere
  (for example 125° or 130°) and say which and why. One angle for all portrait sizes; no per-size angles.
- **Norman: make it robust, so it fits every phone by construction.** The device already scales (`--d: min(60vw, 33vh, 280px)` in
  `src/app.css`), but the 60vw and 33vh don't know the portals: the whole group (device, portals at --a1, their labels, 22 px gaps) must
  fit. Derive the device's size from the room the whole group needs at the chosen angle, in width and height (CSS `min()`/`calc()` with
  `sin()`/`cos()` of --a1, like `margin-top` already does), with a sensible smallest and largest size, so 120° fits narrow phones by
  shrinking the device a little rather than by changing the angle. Keep the portal orbs at 72 px (tap targets). If the device would get
  too small for "Battlefield" in its core on the smallest size, say at what width, and then fall back to the closest angle that fits.
- The table's End turn orb (Battlefield, `table.css`) is not touched: it is sized on its own. Only home's atlas device scales.
- Update tests that measure the portal positions; a doc line where the home layout is described in `docs/battlefield-design.md` (check
  `git status` first). Done: npm test, check, build, Chromium e2e; one commit; row 34 marked done in `README.md`.
- Phone check for Norman: home in portrait: Atlas, Chronicle and Settings evenly round the device; nothing cut off on the smaller phone.
