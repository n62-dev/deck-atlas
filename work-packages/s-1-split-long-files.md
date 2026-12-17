# Split the long files (Norman, 2026-12-17)

PLAN.md's folder rules say a file stays at about 300 lines. Four are over: `src/ui/Home.svelte` (343), `src/App.svelte` (311),
`src/features/atlas/Atlas.svelte` (308) and `src/core/table.ts` (321). Check the numbers again first: fb-5 ran just before.

- Split each into parts that each do one thing, by what belongs together, not by line count alone. For `core/table.ts` the earlier note
  was that `bonusOf` and `bonusesLeft` could move out. Keep the folder rules (`core` without Svelte or the database, `features` don't
  import each other, `ui` shared).
- **No change in behaviour**, no new features, no renaming beyond what the split needs. One commit per file, so each can be reviewed.
- `tests/folders.test.ts` keeps passing. If it's cheap, let it also warn about files over 300 lines in `src/` (a test that lists them,
  with today's exceptions none).

Done when the four files are each at or under about 300 lines, and `npm test`, `npm run check`, `npm run build` and the whole Chromium
e2e suite pass. Mark row 18 done in `README.md` and delete this file in the last commit.
