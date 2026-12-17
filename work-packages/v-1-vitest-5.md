# Vitest 5 (Norman, 2026-12-17)

Dependabot's pull request #3 moves `vitest` from 4.1.12 to 5.1.2, a major version. CLAUDE.md says a major version is its own change.
Make it here, on local `main`: don't merge, check out or close the pull request, and don't push. Once the update is on `main`, Dependabot
closes #3 by itself.

- Install it with `npx npm@11 install -D vitest@^5.1.2` (npm 10 crashes here). Only `package.json` and `package-lock.json` change from the
  install. Other packages stay where they are unless vitest 5 needs them to move.
- Read vitest 5's migration guide (vitest.dev) and check what applies to us: the `test` part of `vite.config.ts`, `fake-indexeddb`,
  `environment`, globals, and the test files' imports. Change only what vitest 5 needs.
- The tests must not drop out without a sound: `npm test` runs the same 71 files and 818 tests as before, or say why the number changed.
- `tools/move-old-data/` has its own tests; they run too.

Done when `npm test`, `npm run check`, `npm run build` and the whole Chromium e2e suite pass. One commit, which marks row 19 done in
`README.md` and deletes this file.
