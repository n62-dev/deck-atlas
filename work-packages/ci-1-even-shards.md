# Even out CI (Norman, 2026-12-17)

`.github/workflows/ci.yml` runs the browser tests in four jobs: Chromium and WebKit, each in two halves (`--shard=1/2`, `2/2`), one worker
each. The WebKit halves are uneven (lately about 8 and 11 minutes), so every push waits for the slow one. Make CI finish sooner without
running fewer tests or changing any test.

- First measure: which spec files take the time in WebKit and Chromium (the run's Playwright reports are artifacts; `gh run view` /
  `gh run download` with `-R n62-dev/deck-atlas`; never without `-R`). Write the numbers into your report.
- Then pick the simplest fix, for example Playwright's `fullyParallel` so shards split by test, not by file, or three WebKit halves, or
  sharding that balances by time. Keep the workflow readable; keep the comment above the matrix true. The deploy still waits for all of CI.
- You can't run WebKit here and you don't push. Say in your report what the coordinator should look at in the first CI run after the push.

Done when the change is made, `npm test`, `npm run check`, `npm run build` and the Chromium e2e suite still pass locally, and the report
says what you expect the WebKit times to become. One commit, which marks row 23 done in `README.md` and deletes this file.
