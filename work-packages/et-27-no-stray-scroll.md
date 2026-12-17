# et-27: Home doesn't scroll when it fits, and no screen opens scrolled

**Norman, 2026-12-17 (late evening), on his Android (Fairphone, Brave, b4995d1):** home can be scrolled although everything fits, with no
benefit; when home is scrolled down and he taps an orb, the next screen opens scrolled down too, its top out of view. On the iPhone home
doesn't scroll past its content (right). Battlefield "does the scrolling properly, it stops me from going past and feels good".
Settings' first page scrolling is et-26's, not this.

## What to do

1. Find what scrolls. `main` in `src/App.svelte` is `h-dvh overflow-hidden`, so it is likely the document itself (something taller than
   the dynamic viewport, e.g. dvh vs. Brave's/Chrome's toolbar, safe-area padding, an element outside `main` such as ExitHint, a
   hidden area that still takes room) or one inner container. Reproduce in Chromium with a mobile viewport and a toolbar-like
   difference between `100vh` and `100dvh` (Playwright can't move a real toolbar: compare `document.scrollingElement.scrollHeight` with
   `innerHeight`, and each scroll container's `scrollHeight > clientHeight`), and say in the report what it was.
2. Home: no scroll when it fits. Where it doesn't fit (zoom 200 %, very small phones, sideways) it may scroll as far as the content
   goes and no further, as on the iPhone; zoom.spec and the sideways specs say what must stay reachable.
3. A screen opened from another starts at its top (unless it is one that keeps its place on purpose, e.g. Chronicle's lists when
   coming back by Back: keep what et-17 built).
4. Battlefield stays as it is.

## Tests and done

- e2e: at 412 x 915 the document and home don't scroll (scrollHeight equals the visible height); scrolled home (zoom 200 %) → tap an
  orb → the area's top is in view; back keeps what et-17's specs expect. Keep `e2e/touch.spec.ts`, `src/ui/press.test.ts`,
  tap-targets, zoom, sideways, back-steps and the full Chromium run passing.
- Done: npm test, check, build, Chromium e2e; one commit; row 51 in `README.md` marked; this file deleted; a phone check line
  (Android: home doesn't scroll; scroll at zoom and open an orb).
