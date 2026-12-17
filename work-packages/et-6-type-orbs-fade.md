# et-6: the type orbs fade where they are

Norman, 2026-12-17: when the window for a new game closes and home stays, the three type orbs fly back into the device (0.5 s, `flyBack`
in `src/ui/TypeOrbs.svelte`, fb-5) while the Atlas, Chronicle and Settings orbs come out to nearly the same spots. It is too slow, and
it reads as "three orbs vanish and then appear again". **Norman's choice: fade in place.**

- The type orbs fade and shrink a little where they are, about 0.2 s, while the portals come out as now. No flight back into the device.
  Keep what fb-5 got right: the leaving orbs are inert, so taps go to the portals at once; going to the table or closing a window opened
  from the table takes them away at once; nothing moves with Reduce motion.
- Remove what only the flight needed (the `.back` group class, the reversed spring) so no dead code stays.
- Update `e2e/home.spec.ts` where it checks the flight back; replace the fb-5 bullet "Type orbs fly back" in
  `docs/battlefield-design.md` with what it does now (check `git status` first).
- Done: npm test, check, build, Chromium e2e; one commit; row 30 marked done in `README.md`.
- Phone check for Norman: home, the Battlefield portal (the type orbs come out), then Back or the way back: the type orbs fade quickly
  where they are while Atlas, Chronicle and Settings come out; nothing seems to vanish and come back.
