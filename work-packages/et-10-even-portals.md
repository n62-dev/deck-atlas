# et-10: the portals evenly spaced on home

Norman, 2026-12-17: on home (portrait) Chronicle and Settings stand at 140° from Atlas (`--a1` in `src/ui/Home.svelte`, `LOWEST` in
`src/ui/orbs.ts`), so the two bottom ones are closer together than to Atlas. Evenly spaced is 120°. **Norman: try 120°, keep it if it
fits.**

- Set 120° in portrait (landscape keeps its 100° from et-7). Everything that follows from the angle (the group's height and centring,
  `margin-top`, the beams, the way back's fan if it uses LOWEST, the seat lights) must still line up.
- Check with the fit tests at every phone size in `e2e/fit.ts` down to 360x640, and with CI's wide font: no portal, label or the group
  name cut off or overlapping, tap targets at least 48 px. If 120° doesn't fit somewhere, use the closest angle that fits everywhere
  (for example 125° or 130°) and say which and why. One angle for all portrait sizes; no per-size angles.
- **Norman: leave the Battlefield device (its size, `--d`, and its core) exactly as it is.** Only the angle changes.
- Update tests that measure the portal positions; a doc line where the home layout is described in `docs/battlefield-design.md` (check
  `git status` first). Done: npm test, check, build, Chromium e2e; one commit; row 34 marked done in `README.md`.
- Phone check for Norman: home in portrait: Atlas, Chronicle and Settings evenly round the device; nothing cut off on the smaller phone.
