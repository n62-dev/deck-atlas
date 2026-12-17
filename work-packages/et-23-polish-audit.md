# et-23: Polish audit: which screens look unfinished (no app code)

**Norman, 2026-12-17 (evening):** "the battlefield select is suuuuuper cool, while the qr code is suuuuper lame … i dont need settings in
full fantasy style, i just want consistency and clean design … apply some thought and make it all fit nicely." Settings is handled in
et-20 (items 6 and 7). This package finds the rest: the places that got less care than home, the new-game window and the table.

## What to do

1. Run the app (`npm run dev -- --port 4175`, or a preview build on 4175; not 4174, which the e2e of other packages use) and take
   screenshots at 412 x 915 with Playwright of every screen and state a player meets: home, the new-game window, start table, a game
   with 2, 4 and 6 players, the menu, a player's window, who won, the end screen; Atlas list, map, a deck's page, the deck form, the
   style screen, "Which one?", deleted decks; Chronicle's ranking, a player's page, a game's page, the games list; dialogs
   (ConfirmDialog), the "?" panels, messages ("Saved", "Not saved"), empty states (no group, no decks, no games), the scanner screen.
   Use made-up names only (Wren, Tobin, Isolde, Caspian, Fenn, Sorrel; group "Friday table"); fill the data through the app or the
   e2e helpers in `e2e/phones.ts`.
2. For each, rate it: **finished** (fits the app's look), **plain but fine** (mundane is OK, Norman says), or **unfinished** (looks
   left over: off-centre, crowded, raw, a different style of button or heading than its neighbours, a default browser control, an
   empty state that is only a sentence). Be honest and specific; the point is a short list Norman can pick from.
3. Write `mockups/polish-audit.html`: one page, dark like the app, each screen's screenshot (small, tap to enlarge) with its rating,
   what's wrong in one or two lines, and the proposed fix in one line, with an id (P1, P2, …). Unfinished first, ranked by how often a
   player sees it. Proposals stay within the app's look (the colours, fonts and shapes it already has); no fantasy redesigns. Mark the
   few that are cheap and make the most difference. Screenshots go in `mockups/polish-audit/` as compressed PNG or WebP, under 5 MB in
   all. No group data, no real names anywhere.
4. No app code changes. Settings' pages are et-20's; list anything there only if et-20 doesn't cover it.

## Done

- `mockups/polish-audit.html` and its screenshots committed (by name), row 47 marked done in `README.md`, this file deleted.
- Report: the path, the count per rating, the top five proposals. The coordinator gives the page to Norman, who picks ids; the picks
  become the next package.
