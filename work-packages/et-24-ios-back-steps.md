# et-24: iPhone back swipe shows the screen below (one history step per screen)

**Norman, 2026-12-17 (evening), iPhone, Safari tab and home-screen app, edge swipe:** "i was on the battlefield and then discarded the
game and went to home, then pressed the chronicle and wanted to swipe back … it put me back on the battlefield!!! but then … it kind of
snaps back. now after using it a bit more, back always brings me to the first question the app asks on first boot about the oled." Norman
wants the proper fix tonight.

## Cause (coordinator's reading; check it)

`src/ui/back-button.ts`: outside Chrome (no `CloseWatcher`) back is a step back in the history, onto one entry below a single guard
entry, after which `guard()` pushes the guard again. Safari shows, during the edge swipe, its stored **picture of the entry below**, taken
when that entry was last left, i.e. when the guard was pushed (often long ago: the battlefield, or the first-start OLED question; also
`back()` pushes right away, before the new screen has rendered). Then `popstate` arrives, the app goes back one screen and the picture
"snaps" to the live page. The app goes to the right place; the picture is wrong.

## What to build

- **Where there is no `CloseWatcher`** (Safari, Firefox): one history entry per back step. Each time the app goes one level deeper (an
  area from home, a deck's page, its form, its style, a Chronicle page, a Settings page, the new-game window and start table, the end
  screen, and every overlay or card that `closeOnBack` registers), push an entry, on the tap that opens it (so it has user activation).
  The entry below then holds Safari's picture of exactly the screen you came from.
- A swipe/back (`popstate`) goes one step as today (`closeNewest`, else `goBack`) and pushes nothing: the entry below is already there.
- When the app goes back by its own buttons ("‹ Back", "‹ Settings", Cancel, a tap beside an overlay, Discard to home, a tab to home …),
  the history must follow: step back as many entries as levels were left (`history.go(-n)`), and ignore the `popstate`s that causes. A jump
  from deep to home (the tab bar, Discard) is several levels at once. Simplest is probably to derive "how many levels deep" from the app's
  state (the screens in App.svelte plus the open layers in close-on-back.ts) and keep the history's count in step with it, one place doing
  it; find the simplest form that holds. Keep "Press back again to exit" at home and the rule that the join link's # never returns into
  the history.
- **Chrome/Android stays as it is** (CloseWatcher; the emulator-tested behaviour of chronicle-1 must not change). If the same model
  works there without risk, say so in the report but don't switch Chrome over in this package.
- Keep it as small and readable as possible; one file owns history (`back-button.ts`), App.svelte and close-on-back.ts only report levels.

## Tests and done

- Unit tests in `src/ui/back-button.test.ts` with a fake history and no CloseWatcher: opening N levels pushes N entries; a back press
  goes one level and pushes nothing; in-app back and a jump home step the history back by the right count and are not taken as presses;
  the exit hint at home; the # rule.
- e2e: the history path also runs in Chromium when `CloseWatcher` is removed (`page.addInitScript(() => delete (window as any).CloseWatcher)`),
  so it can be tested here: Norman's case (battlefield → Discard → home → Chronicle → back lands on home, and `history.length`/the
  count of entries matches the levels), a deck's page and form, Settings › Groups › the group, an overlay, then back to home and the exit
  hint. The same test runs in WebKit on CI (WebKit can't start on this computer).
- Keep `e2e/back-button.spec.ts`, `e2e/touch.spec.ts`, `src/ui/press.test.ts` and the full Chromium run passing.
- Docs: the comment in back-button.ts and the back-button part of the docs that describe it.
- Done: npm test, check, build, Chromium e2e; one commit; row 46 updated in `README.md`; this file deleted.
- Phone check for Norman (iPhone, Safari tab and home-screen app): battlefield → Discard → home → Chronicle, swipe back slowly: the
  picture under your finger is home, and you land on home. A deck's page, its form, Settings › Groups › the group: each swipe shows the
  screen before. A "?" open: the swipe shows the page without it. At home, two swipes leave. Android unchanged.
