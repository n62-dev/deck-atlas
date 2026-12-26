# Working in this repository

Deck Atlas, Norman's Commander group app (Atlas, Battlefield, Chronicle), at `atlas.n62.dev`; the successor of an earlier claude.ai page (archived since
2026-12-18). Read `PLAN.md` first, from "Start here": it says what is next and what Norman has to provide. Read `docs/data-and-sync.md` before touching stored data or sharing.

- Work one step at a time and tick it in `PLAN.md` when its "done" is met. Ask Norman before changing the plan's decisions.
- Keep it simple (KISS) and maintainable: the smallest thing that meets the step's "done", no layers for later needs, no file
  that does everything. This matters to Norman more than speed.
- Settled: TypeScript, plain Svelte 5, Vite; no React, SvelteKit or Rust; no server that holds or passes on group data; Norman's Pi 5 at home only as one more member, always on (step 9, 2026-12-20), never a relay; sharing by file
  and over Wi-Fi (the same or another, not mobile data); one database per group, several groups on a phone (et-28: the first group stays in `deck-atlas`, others are `deck-atlas-<id>`; never copy or move a group's database); tabs Atlas,
  Battlefield, Chronicle, Settings; simple tracking only.
- Tasks in `BACKLOG.md` start only when Norman says so.
- `docs/battlefield-design.md` and `mockups/` may be open in a separate design session. Check `git status` before editing them.
- Several sessions work in this folder at the same time. Commit only the files you changed, by name (`git commit -- <files>`), never `git add -A` or
  `git commit -a`. Leave other changes alone: no stash, reset or checkout of them. Before pushing, run `git fetch` and look at what else would go along.
- Follow `docs/ui-kit.md` for buttons, chips, top bars and fields.
- Keep the folder rules in `PLAN.md`. The old page mixed everything in one file, which is what this project avoids.
- Before committing: `npm test`, `npm run check`, `npm run build`. After pushing, check the CI run with
  `gh run list -R n62-dev/deck-atlas`. Without `-R`, `gh` uses the original forty-life repo, also for pull requests.
- The iPhone (WebKit) browser tests can't start on Norman's computer (missing system libraries); CI runs them.
- Touch input has broken before: overlapping fingers made life run away. Keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing, and test
  changes to the life counter with several fingers at once.
- Never commit the group's data (names, games, backups) or a group key. This repo is public, and every push to `main` that passes CI goes live.
- Keep forty-life's notice in `LICENSE`. The life counter is our own design, built from what Norman
  describes. Don't inspect or copy Lifetap, and don't use LifeTrinket's code (AGPL).
- CI audits only `dependencies` (`npm audit --omit=dev`); everything, the tools and Svelte too, is audited every Monday (`.github/workflows/audit.yml`), which stops no release.
- npm 10 crashes on `npm audit fix` and `npm update` here ("edgesOut"); `npx npm@11 …` works.
- Dependabot opens update requests. Major versions are for a separate change, as vitest 5 was (package v-1).
