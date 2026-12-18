# et-48: swipe between Chronicle's views

Norman, 2026-12-18: start now. A sideways swipe moves between Chronicle's Players, Decks and Games (the switch's order). Never between the
app's tabs (Atlas, Battlefield, Chronicle, Settings), and not on the inner pages (a deck's, a player's, a game's page).

- **Follows the finger** (Norman's pick): the view slides with the finger and snaps to the next one or back, like a photo gallery; the
  switch on top follows (its pressed segment changes when the swipe lands). A swipe past Players or past Games gives a short resistance and
  snaps back. With Reduce motion a swipe still switches, without the slide.
- **Vertical scrolling wins:** decide the direction after the first few pixels; a mostly vertical move scrolls the list as today and never
  moves the view. Keep each view's own scroll position.
- **Nothing else changes:** taps on rows, chips and the switch; the "?" panel; "Other" fold; nights' chevrons; Players' "two fingers on two
  rows open one page" must not start a swipe (a second finger cancels it). A move that starts on something that scrolls sideways itself
  (if any) is that thing's.
- Keep it small: one action or a few lines in `Chronicle.svelte` (it has 228 of 300 lines; a separate `swipe.ts` action if needed).
  et-45 (filter window) and et-44 (design kit) come later and will touch the same top area: keep the switch's markup as it is.

Tests: e2e with touch (as in e2e/touch.spec.ts): a swipe each way, the switch follows, the ends snap back, a vertical move scrolls and
doesn't switch, two fingers don't switch, Reduce motion switches without the slide; WebKit runs in CI (no mouse wheel there). Unit test for
the direction rule if it is a function. Docs: "Swipe" in docs/chronicle-design.md; remove "Swipe between Chronicle's views" from
BACKLOG.md; README row; a phone check.
