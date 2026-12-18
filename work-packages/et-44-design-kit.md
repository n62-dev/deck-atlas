# et-44: one design kit, and the scroll leftovers

Norman's decisions of 2026-12-18 on `mockups/consistency-audit.html` (C1 to C10, S1 to S18). Build after et-40 has landed, on main. Read
`every-agent.md` first; made-up names only.

- **C1** every button filled, Atlas's look: 48 px, corners 14; primary in `--strong`. Settings and every "Are you sure?" too.
- **C2** adding at the top is a worded pill in the app blue: "+ Deck", "+ Group" (not a round +); inline adds are blue "+ …" links; empty
  cards keep their worded buttons.
- **C3** one shared top bar (a component, not copied CSS): "‹ Back" and a 20 px title on one line, icons right after the title; "Cancel"
  only where leaving drops what was typed. It is the bar that stays fixed where a page must scroll.
- **C4** one chip: 40 px, fully round, grey, `--strong` when chosen; one or two characters (bracket, table size) a 40 px circle; names
  stay pills. Chronicle's "All tables" and "All years" go: nothing chosen means all.
- **C5** a segmented switch, one size, only for changing views (List|Map, Players|Decks|Games); values are chips (also in Settings). The
  New game window keeps its big squares.
- **C6** quiet = et-39's look (no fill, thin grey ring, grey text). **Red is always filled** dark red (Norman's pick, not the audit's).
- **C7** one icon button: 48 px circle, no fill, 20 px soft icon (?, pen, undo, ×); the table's windows keep their filled ×; a button that
  opens a list (et-40's owner switch, the filter button) is a filled square.
- **C8** Atlas's field everywhere (48 px, corners 14, no border, blue ring while typing).
- **C9** headings 14 px grey; corners 14 (buttons, fields, rows), 18 (cards, windows), round (chips), circle (icons, orbs).
- **C10** one blue, `--strong`, also for links and Back (`--portal` stays for the orbs/portals only); dark `--on-strong` on blue.
- **The Battlefield** (Norman, 2026-12-18): the New game window's "To the table" says **"Enter"**; the seating screen after it (Last table,
  Clear table, Start game) gets the shared top bar with "‹ Back" to the New game window (the orb at the bottom still goes home). Not on
  the running game's table: the menu orb is the way out there.
- **Chronicle's "Other" rows** keep an empty place column, so their pictures line up with the ranked rows' (Norman, after et-42).
- **Folds:** everything that opens in place (nights, "Other" in Atlas and Chronicle, deleted decks) shows › closed and ⌄ open.
- **Scroll leftovers** (the audit's S list): S2 the map at 360x640, S8's fixed head with a big group, S10 to S14 (a game, its note, a
  player, Settings' group page, Planechase and About) and S16 (the start screen's deck sheet): pages that barely overflow are tightened,
  the others get the fixed top bar (and a fixed main button where they have one). S1 comes with the filters (et-45). Check each at
  412x915, 412x840, 390x844, 360x640 and 200 %.
- Write the kit down in `docs/ui-kit.md` (the kinds, their measures, where each is used) so later work follows it; and add one line to CLAUDE.md:
  "Follow `docs/ui-kit.md` for buttons, chips, top bars and fields." (Norman agreed, 2026-12-18.)

Tests: a kit test that measures the kinds on a sample of screens; the scroll rule per page (no scroll where it fits; Back and the main
button in view after scrolling); the existing tests with new words. WebKit in CI: no mouse wheel, wider fonts. Keep `src/ui/press.test.ts`
and `e2e/touch.spec.ts` passing. Done when npm test, check, build and the full mobile-chromium run pass; docs, README row, phone check.
