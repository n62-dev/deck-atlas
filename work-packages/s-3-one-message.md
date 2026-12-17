# One message part (Norman, 2026-12-17)

The short message after saving ("Saved." and the like, `role="status"`) exists twice: `src/features/atlas/Message.svelte` (made by s-1,
shown for 2.6 s) and its own copy inside `src/features/chronicle/GameNotes.svelte` (fixed, above the way back). Make one shared part in
`src/ui/` (features don't import each other) that both use, and delete the copies.

- **No visible change:** each place keeps where and how long its message shows today; if they differ, the shared part takes that as a
  prop, not two copies of CSS. The e2e tests look for `.message`; keep that working.
- Look for any other copy of the same thing (grep `role="status"`); fold it in only if it really is the same.

Done when `npm test`, `npm run check`, `npm run build` and the whole Chromium e2e suite pass. One commit, which marks row 22 done in
`README.md` and deletes this file.
