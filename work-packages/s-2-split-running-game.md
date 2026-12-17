# Split running-game (Norman, 2026-12-17)

`src/features/battlefield/running-game.svelte.ts` is exactly 300 lines, the limit `tests/folders.test.ts` checks; the next change to the
table would fail it. Split it by what belongs together (one part that does one thing), not by line count alone. Keep the folder rules
(`core` without Svelte or the database, `features` don't import each other, `ui` shared).

- **No change in behaviour**, no renaming beyond what the split needs. Read `src/core/table.ts` (299 lines): if the split moves anything
  into `core`, don't make that file longer.
- Touch input has broken before: keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing, and run `e2e/` for the table in full.

Done when the file is well under 300 lines (aim at about 250 or less), and `npm test`, `npm run check`, `npm run build` and the whole Chromium
e2e suite pass. One commit, which marks row 21 done in `README.md` and deletes this file.
