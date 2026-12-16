# Cleanup from the architecture pass (Norman 2026-12-16)

From the architecture pass of 2026-12-16: the S5 cleanup list and a few S4 findings that need no decision. Findings are outside the
repo, next to it: `../deck-atlas-app-architecture-pass/reports/<area>.md` (find one with
`grep -n '^### build-3' ../deck-atlas-app-architecture-pass/reports/build.md`). Line numbers there are those of commit 4c874a0: find
the code by name and check each one against today's code first; skip what a-1 to a-3 or fb-4 have fixed already. Don't copy the reports
into the repo. Keep it a cleanup: small, one commit per theme, no new layers.

- **Build:** `build-3` (Tailwind scans the whole repo, so a docs or mockup commit changes the CSS and phones are asked to update: limit
  it to `src/` and `index.html`); `build-14` (`.gitignore` as a safety net for group data: backups, `*.deck-atlas*` files, keys);
  `build-17` (type-check `offline/service-worker.js` and the `.mjs` tools, if cheap); `build-6` (deploy only when the run's commit is
  the tip of `main`; manual runs only from `main`).
- **Dead code and rules twice:** `screens-5` (unused Scryfall functions, the picture address check copied in `card-art.ts`);
  `battlefield-4` and `battlefield-7` (the start-life sheet and `Table.svelte` repeat rules of `core`: move them there, with tests);
  `battlefield-6` (a test for which way side tiles face).
- **Rules, small:** `rules-2` (the cause of an out that also emptied life, and the move type prefilled), `rules-6` (turns capped at 999
  when the game ends), `rules-7` (the screen-reader text says what changed), `rules-9` (Undo right after a start with the first player
  chosen), `rules-10` (an own starting life kept when switching type and back), `stats-5` (`percent` rounding, with tests).
- **Names:** `stats-4`, one normaliser for names, used by search and the duplicate check (apostrophes, accents, case).
- **Sharing:** `data-10`, send per phone and catch per phone, so one phone dropping out doesn't stop a send for the others
  (`src/sync/connection.ts`), unless fb-4 already did it.
- **The moving script** (`tools/move-old-data/`), before moving day: `stats-3` (a test for the "standings differ, write no file" gate),
  `stats-6` (the stop message names the game), `stats-7` (names trimmed), `stats-12` (the script prints the key to the terminal on
  purpose, for Norman to join: say so in `docs/data-and-sync.md`, and make sure it never writes the key into a file in the repo).
- **Tests and docs:** `tests-12` (the folder test covers files directly in `src/`, and `features`/`ui` never use `db.` directly),
  `tests-6` (the clock-change test crosses the short day), `build-15` (Node version in `README.md`).

- **Left over from a-3** (its files were busy): the old "Fynn" slow-clock story in `src/db/receive.test.ts` can go, now that
  `src/db/edit.test.ts` covers `data-9`; one sentence in `docs/data-and-sync.md` that Trystero is pinned and Dependabot ignores it
  (`build-9`).
- **Partner kinds:** Scryfall now writes kinds such as "Partner—Character select", "Partner—Survivors" and "Partner—Father & son". The
  app takes them for plain Partner, so the second-commander search offers every partner card. By the game's rule a "Partner—X" card
  partners only with another "Partner—X" card, as the app already does for "Friends forever": make that general for any
  "Partner—X", with tests (`src/ui/scryfall.ts`).

Not part of this: `data-5`, `data-6`, `screens-2`, `stats-10` (notes for a merge feature that doesn't exist yet), `build-4`, `build-5`,
`build-7`, `build-8`, `build-10`, `build-12`, `tests-9`, `tests-14`, `tests-15`, `screens-7`, `screens-9`, `stats-11`, and from fb-4: a
new, empty phone freezes 0.8 s (1000 games) to 1.7 s (2000) while data arrives, because home re-reads all games after each message: list them in
`BACKLOG.md` under one heading "From the architecture pass", one line each, unless already there.

Keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing. Report what Norman should try on the phones, if anything.
