# et-2: sharing works on older browsers

From the emulator test (finding play-life-1, 2026-12-17). On Chrome 113 (Android emulator, 2023) every save throws an unhandled
`TypeError: Promise.withResolvers is not a function`, from the Wi-Fi sharing library (`@trystero-p2p/core`, many files in its `dist/`).
Chrome has it from 119, Safari from 17.4, so a friend's older phone may not share at all. Norman: make it work there.

- Add the smallest polyfill for `Promise.withResolvers`, loaded before anything that may call it (for example `src/polyfills.ts`, imported
  first in `src/main.ts`). Look through `@trystero-p2p` (and the rest of what the build bundles) for other recent built-ins that older
  browsers lack (`Array.fromAsync`, `Object.groupBy`, the new `Set` methods, `Array.prototype.toSorted` and the like): list what you
  find; polyfill only what is actually called, each in a few lines, no polyfill package.
- A unit test for the polyfill (it works when the built-in is missing, and leaves a real one alone).
- One line in `docs/data-and-sync.md` (the sharing section): the oldest browsers it works on, and why the polyfill exists.
- Done: npm test, check, build, Chromium e2e; one commit; row 26 marked done in `README.md`. The coordinator then checks it on the
  emulator with Chrome 113 (no error on save).
- Phone check: none on new phones; if a friend has an older phone, sharing with it.
