# et-25: Mockup: home's background as flowing strands (no app code)

**Norman, 2026-12-17 (evening).** From the et-21 mockup he picked S2, F4, R4 + R1 (few, thicker ticks), L2, E3 (home only), and for
the background B3 "but improved: slower, more flowy and touching the orbs". Then he made a picture with an image generator to show the
feel: `mockups/Gemini_Generated_Image_988fecf84ec5b120.jpeg` (look at it first; his file, untracked: show it in the page for comparison
but **don't commit it**). In it: bundles of thin cyan strands weave from orb to orb around the core in undulating loops, several strands
per bundle slightly apart like fibres, a soft glow, a few tiny specks; dimmer and still with Reduce motion, very dim with burn-in
protection; while choosing a game they wrap the type orbs and the core. Norman: "i want it to be rigorous lines (HTML i guess) not just
an image!!! and they must move but very slowly."

## What to make

Add a section to `mockups/home-look.html` (in the et-21 frame system: `home-frame.html/.css/.js`, `home-look.js`), "B5 Flows", drawn
with real geometry (SVG paths or canvas), no images:

- **Strands:** bundles of 3 to 6 thin strokes (about 0.6 to 1.5 px), each bundle a smooth curve (cubic Béziers / Catmull-Rom) from orb
  to orb and around the device, the strands of a bundle offset a little from each other and drifting apart and together. They touch the
  orbs: a bundle begins and ends at an orb's rim (or wraps round it), never just near it. A few looser loops round the outside.
- **Glow without blur filters if possible:** a wide faint stroke under a thin bright one (or a canvas with `shadowBlur` drawn rarely);
  SVG blur filters on moving paths are slow on phones. Colour from the app's accent blue/cyan at low alpha on the grey background.
- **Movement, very slow:** control points drift on slow sines (periods of 20 to 60 s, different per point), so the shapes breathe and
  flow without ever visibly "animating"; optionally a faint dash or speck travelling along a strand. Speed buttons (real, ×10) as the
  page has.
- **Variants side by side** (ids B5a, B5b, B5c …): e.g. a calm one (few bundles, low alpha), one close to Norman's picture (dense,
  glowing), one in between; maybe one where strands only run orb to orb and none round the outside. Each shown: moving, Reduce motion
  (still, looks right), burn-in protection (very dim, paused), while choosing (strands to the type orbs and the core), sideways, and on
  the L2 layout with S2 sockets, F4 title and R4 + R1 ring (Norman's picks), so it's judged in place.
- **Cost:** measure in Chromium with CPU throttling ×4 (Playwright CDP `Emulation.setCPUThrottlingRate`): frame time of each variant;
  aim for a low update rate (e.g. 20-30 fps or less, since it moves slowly) and say what each costs. Pause when the page is hidden.
- Say in the page how each variant would go into the app (one SVG or canvas layer behind `.map`, `pointer-events: none`, home only,
  fit-map.ts must not measure it; pitfalls from section 8).

## Done

- Mockup files committed by name (not the Gemini picture), row 48 marked in `README.md`, this file deleted. No app code; no npm test
  needed unless you touch anything outside mockups/ (you shouldn't).
- No outside requests; no page errors; check with Playwright screenshots (file://, no port).
- Report: the variants with ids, their cost, the path to open, and any question for Norman.
