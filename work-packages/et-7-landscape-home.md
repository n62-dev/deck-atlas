# et-7: home and the new-game window in landscape

From the emulator test (2026-12-17), findings home-1 and home-2 in `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/home.md`
(read them; don't change that folder). Norman: **fix home and the New game window in landscape** (a phone on the table often lies
sideways). The table already handles landscape; leave it alone.

- **home-2:** in landscape (page about 863x304 CSS px with Chrome's bar) the Atlas portal sits on the "Deck Atlas" title, Chronicle and
  Settings are half below the edge, the group line is hidden. Lay home out so the title, the device and all three portals with their
  labels fit and nothing overlaps, at short landscape heights down to about 300 px (for example the device beside the title, or the
  portals round a smaller device: pick the simplest that keeps the design's look).
- **home-1:** the New game window shrinks the device to a speck; the type orbs are 1–2 px and can't be picked. In landscape the window
  needs room for the device with its three type orbs at a usable size (tap targets at least 48 px) beside the players, the switch and
  "To the table". The tester's guess: `windowRoom` (App.svelte / Home.svelte) is computed from the portrait height.
- Keep portrait exactly as it is. Reduce motion, the fade of the type orbs (et-6) and the fan of the way back keep working.
- e2e at a landscape phone size (for example 863x304 and 915x412): nothing overlaps or is cut off on home, every portal is clickable;
  the new-game window's type orbs are at least 48 px and each can be chosen. Use the helpers in `e2e/fit.ts` if they fit.
- A short "Landscape (et-7)" note in `docs/battlefield-design.md` (check `git status` first). Done: npm test, check, build, Chromium
  e2e; one commit; row 31 marked done in `README.md`.
- Phone check for Norman: turn the phone sideways on home: title, device, the three portals and their labels all visible; tap the
  Battlefield core: the type orbs are big enough to pick, Duel and Two-Headed Giant can be chosen; back to portrait: as before.
