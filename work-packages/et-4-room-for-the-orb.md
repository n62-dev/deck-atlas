# et-4: nothing under the way-back orb

From the emulator test (2026-12-17, Android 16, Chrome 133, Pixel 7 size 412x915 CSS px with gesture navigation). Norman: fix all three.
Findings with steps and screenshots: `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/atlas.md` (atlas-1, atlas-2) and
`findings/tally.md` (tally-1); read them, don't change that folder.

1. **tally-1 (worst, data lost):** when the Atlas deck form fits without scrolling, "Add the deck" is half under the way-back orb; a tap
   on its lower half goes home and the typed deck is gone. The form keeps `max(32px, var(--way-room))` below its content, yet the
   orb's disc and halo start about where the button's middle is.
2. **atlas-1:** "Change the deck", scroll to the end, "Delete this deck": the question opens below the visible screen; its Delete and
   "Keep it" sit behind the orb until you scroll again.
3. **atlas-2:** the messages "Added …" and "Saved" in Atlas sit behind the orb (`src/ui/Message.svelte` without `fixed` is 24 px from the
   bottom of the area; the `fixed` variant already keeps `--way-room`).

- Find why `--way-room` (app.css) doesn't cover the orb as painted on this phone (its halo, the safe-area or gesture inset, the 84 px)
  and fix it at that one place if that is the cause, so every area gets it; then the question scrolls into view when it opens, and the
  message sits above the orb. Check the other areas (Chronicle, Settings, the deck page, the style screen, a game's page) for the same
  thing while you are there, and say what you found.
- A tap anywhere on a button must never reach the orb. Also look at `WayBack.svelte`: does its hit area reach beyond the painted disc
  (the map saw the hit box start just under "To the table")? If so, make it match the disc.
- e2e test at a phone size like the one above: the last button of the fitting deck form and the open delete question are fully clear
  of the orb's box; the Atlas message is above it. Keep `e2e/touch.spec.ts` and the way-back tests passing.
- One line in `docs/atlas-design.md` (or where the orb's room is described). Done: npm test, check, build, Chromium e2e; one commit;
  row 28 marked done in `README.md`.
- Phone check for Norman: Atlas, "+ Deck", a short form: "Add the deck" fully above the orb; change a deck, scroll down, "Delete this
  deck": the question shows with both buttons; "Saved" readable above the orb.
