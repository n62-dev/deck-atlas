# Working in this repository

Norman's Commander group app (Atlas, Battlefield, Chronicle; name not decided), the successor of the claude.ai page in
`../deck-atlas`. Read `PLAN.md` first, from "Start here": it says what is next and what Norman has to provide. Read `docs/data-and-sync.md` before touching stored data or sharing.

- Work one step at a time and tick it in `PLAN.md` when its "done" is met. Ask Norman before changing the plan's decisions.
- Keep it simple (KISS) and maintainable: the smallest thing that meets the step's "done", no layers for later needs, no file
  that does everything. This matters to Norman more than speed.
- Settled: TypeScript, plain Svelte 5, Vite; no React, SvelteKit or Rust; no server that holds or passes on group data, no Pi; sharing by file
  and over the same Wi-Fi; one database; tabs Atlas,
  Battlefield, Chronicle, Settings; simple tracking only.
- Tasks in `BACKLOG.md` start only when Norman says so. Task 1 (conflict rules) blocks the `changes` table and the merge code.
- `docs/battlefield-design.md` and `mockups/` may be open in a separate design session. Check `git status` before editing them.
- Keep the folder rules in `PLAN.md`. The old page mixed everything in one file, which is what this project avoids.
- Before committing: `npm test`, `npm run check`, `npm run build`. After pushing, check the CI run with
  `gh run list -R buerlino/deck-atlas-app`. Without `-R`, `gh` uses the original forty-life repo, also for pull requests.
- The iPhone (WebKit) browser tests can't start on Norman's computer (missing system libraries); CI runs them.
- Touch input has broken before: overlapping fingers made life run away. Keep `src/features/battlefield/press.test.ts` and `e2e/touch.spec.ts` passing, and test
  changes to the life counter with several fingers at once.
- Never commit the group's data (names, games, backups). This repo is private now but meant to become public.
- Keep forty-life's notice in `LICENSE`. The life counter is our own design, built from what Norman
  describes. Don't inspect or copy Lifetap, and don't use LifeTrinket's code (AGPL).
- npm 10 crashes on `npm audit fix` and `npm update` here ("edgesOut"); `npx npm@11 …` works.
- Dependabot opens update requests. Major versions (vitest 5) are for a separate change.
