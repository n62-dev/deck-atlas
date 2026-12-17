# et-22: Home's new look (Norman's picks from the et-21 mockup)

**Norman, 2026-12-17 (evening).** The mockup is `mockups/home-look.html` (frames `home-frame.html/.css/.js`); its section 8 lists the
pitfalls (z-order, translucent orbs, shared places, sideways, seat lights' dark rim, background layer, fit-map.ts, Reduce motion,
burn-in protection, tap areas, the turning SVG, `--spring`, fonts). Read it first and follow it. Picks and decisions:

1. **Sockets, S2, everywhere an orb sits on a ring.** The beam runs from the core to the centre of each orb's place and ends in a
   filled 20 px socket in the beam's grey (#5b6069), so an orb that leaves (flies home, fades while choosing, goes in the way back's
   fan) leaves a socket behind, and an orb coming back sits in it. Every place an orb rests on home's device: the three portals, the
   type orbs while choosing, sideways home, the way back on an area. Beams stay while choosing (they no longer fade); they never turn
   through the seat lights (fade instead, pitfall 3). Nothing collides with other animations; sockets take no taps.
2. **Background, B3 slower, with a vignette (Norman, after B5 and B6 in `mockups/home-look.html`, sections 2b and 2c):** B3's three
   large dashed orbits round the device (`mockups/home-frame.css`, `.b3`; `home-frame.js`, `bg === 'B3'`), turning noticeably slower
   than in the mockup: once in about 10, 14 and 18 minutes instead of 5, 7 and 9, the middle one the other way. Plus a soft dark
   vignette in the screen's corners, quiet enough that the orbits and the corners' buttons stay clear. Home only. With Reduce motion
   they stand still (and look right standing); with burn-in protection paused and dimmer, as in the mockup. Only transform and opacity
   animate, so it costs next to nothing (measure like `mockups/measure-flows.mjs` and put the number in the report).
3. **Title font, F4 Philosopher Bold**, only for "Deck Atlas" on home (other mentions stay as they are). Self-hosted woff2 under
   `public/fonts/` with its OFL text, credited in Settings › About; no outside requests; `font-display: swap` with a fallback that
   keeps the title's size (no jump).
4. **Ring detail, R4 + R1:** the whitish groove of R4 (about 84.5 % of the radius; move it in so it stays clear of the seat lights at
   360 px and at 150/200 % zoom too: the lights reach in to 100 % − 3000/d), plus R1's rim ticks but only a few (e.g. 8 or 12) and
   slightly thicker. Ticks must not be cut by seat lights: put them at angles where no seat light sits for 2-6 players and Two-Headed
   Giant; if no such set exists, draw the lights over them cleanly and say so. Both inside the device's turning SVG.
5. **Two-Headed Giant's seat lights all blue** (decided earlier; today two grey `.seat-light.other`).
6. **Layout L2:** Settings on top, Chronicle left, Atlas right (upright and sideways); the way back's fan in the same order.
7. **Easing: E3's shape everywhere, with a different settle per motion** (Norman's final word, after `mockups/easing-where.html`:
   "E3 everywhere but we apply different bounce to different parts, so it feels more organic"). E3 is a raised cosine that runs past the
   end by a little (102 % at t = 0.8) and settles back on half a cosine. Make it a family with one parameter, the overshoot (2 % is E3 as
   in the mockup), generated as CSS `linear(...)` (a small helper or a few named custom properties, e.g. `--settle-1`, `--settle-2`,
   `--settle-4`; never hand-typed points), with an `@supports` fallback `cubic-bezier(0.37, 0, 0.63, 1)`. Then **work out a rule** for
   how much each motion overshoots, and apply it to every use of `--spring` (Home, TypeOrbs, ring-orb.css, HomeCore, WayBack's peek and
   fan, NewGame's rise and its translate, Orb.svelte's inset) and to the curves set in script (flight.ts, `sendIn`, `spin`). Think it
   through physically and say why: e.g. overshoot grows with the distance travelled and with how light the thing is (a small orb flying
   far settles more than a whole window rising a few px; a big panel or the whole device barely overshoots; a press feedback (scale on
   tap) a little and quickly; things that fade in from nothing need less since the fade hides it), and staggered groups (a fan, the type
   orbs) may vary slightly per item so they don't move as one block. Pick 3 or 4 steps, not a continuum, **all between 2 % and 8 % overshoot** (Norman: never less than 2 %, never more than 8 %;
   so nothing is a plain raised cosine and nothing springs more than today's 8 %). Put the rule and a table of
   every animation with its step in the docs (home section of `docs/battlefield-design.md`), and extend `mockups/easing-where.html` with
   a column "D: the rule" showing the moves with their steps, so Norman can compare it with A to C on the computer. Durations unchanged
   unless the rule needs a small change; say so if it does.
8. **Credits roll:** ten taps on "Deck Atlas" on home (within a few seconds of each other) opens a window with the credits rolling up
   slowly, film-style: only the credits (forty-life by slicedearth, Scryfall, qr by Paul Miller, the fonts), not the notice or the
   licence. Back, a tap or the end closes it. With Reduce motion it doesn't roll: a still list. The taps must not do anything else.

## Tests and done

- e2e: sockets present where portals rest and stay while choosing; Two-Headed Giant's lights all blue; L2's order; ten taps open the
  credits and Back closes them; nothing new takes taps (tap-targets); zoom and sideways home still fit (zoom.spec, sideways); with Reduce
  motion and burn-in protection the background doesn't move. Update specs that check `--spring` or positions.
- Keep `e2e/touch.spec.ts`, `src/ui/press.test.ts`, home and table specs, and the full Chromium run passing.
- Docs: the home section of `docs/battlefield-design.md` (or wherever home's look is described), fonts in `docs/fan-content.md`'s credits.
- Done: npm test, check, build, Chromium e2e; one commit; row added/marked in `README.md`; this file deleted.
- Screenshots at 412 x 915 and sideways (at rest, choosing, an area's way back) in the report (scratchpad, not the repo).
- Phone check for Norman: home at rest and choosing (sockets), the background moving slowly, Philosopher title, the ring's groove and
  ticks with 4, 6 players and Two-Headed Giant, Settings on top with Chronicle left and Atlas right, the motion of portals and of the
  table, ten taps on the title.
