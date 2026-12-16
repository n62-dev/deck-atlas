# Tests that can't fail, and small fixes (architecture pass, 2026-12-16)

From the architecture pass of 2026-12-16. Its findings are outside the repo, next to it:
`../deck-atlas-app-architecture-pass/reports/<area>.md` (find one with `grep -n '^### build-1' ../deck-atlas-app-architecture-pass/reports/build.md`).
Line numbers there are those of commit 4c874a0: find the code by name and check each finding against today's code first. Don't copy
the reports into the repo. No decisions are needed for this package.

**Tests that can't fail:** make each one fail on the mutation the report names, then pass.

- `build-1`: `tests/security-files.test.ts` parses the security policy into directives and compares each with an exact list.
- `battlefield-3`: one pointer id pressed twice; the four ways a hold must end (cancel, leave, blur, unmount).
- `battlefield-2`: one player holds a life button while another opens their player window or the menu; life stops when the first
  finger lifts. An e2e test in `e2e/touch.spec.ts`. If life doesn't stop, fix it.
- `data-9` (the slow-clock test passes without the `+1`), `tests-3` (`edit()` refuses a bad value), `tests-2` (limits on incoming
  records), `tests-8` (Android back: press twice to leave, removing the listener), `screens-4` (`scryfall.test.ts`).

**Small fixes:**

- `stats-1`: `deckLink` returns the scheme in lower case; one test runs its results through `allows`.
- `screens-1`: in `src/ui/card-art.ts`, read the stored item again right before writing and merge into it.
- `build-9`: trystero in Dependabot's `ignore`.
- `build-15` / `tests-11`: `README.md` says decks have no screens.

Keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing.
