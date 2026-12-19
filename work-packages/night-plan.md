# Night plan and log

For the coordinator: Norman's standing rules for nights and days without him, and a short log, newest last. The log of 2026-12-16 to
2026-12-18 is in git history (`git log -- work-packages/night-plan.md`; the last commit with all of it is e796047,
`git show e796047:work-packages/night-plan.md`). Its decisions are in the design docs, PLAN.md, BACKLOG.md and work-packages/README.md.
The order of packages is in [README.md](README.md), what Norman tries on a phone in [phone-checks.md](phone-checks.md).

## Standing rules (Norman), besides README.md's "Rules for the coordinator" and CLAUDE.md

- **Pushes** only as far as Norman allowed for that day or night. Before one: `npm test`, `npm run check`, `npm run build`, `git fetch`,
  and look at what goes along; after it, watch CI. Deploy happens only when CI is green. If CI stays red after about an hour of trying,
  leave it red, never weaken CI, go on with the next packages and report it.
- **Stuck on a permission:** never get around it (no other tool, script or settings change). Skip that part, log it, go on.
- **Decisions while Norman is away:** if it is easy to undo later (looks, wording, layout), take the recommended option ("what would
  Norman do"), log it here and go on. If it changes stored data or can't easily be undone, park that part, go on with the next package,
  and log the question for him.
- **Agents** one at a time, on Opus; emulator-test workers on Sonnet. Check each result: its report, `git show --stat`, only its own
  files, `npm test` again; add its phone checks to phone-checks.md.
- **e2e:** specs that open phones import `test` from `./phones.js`, so their browser windows are closed.
- **Usage:** if it runs out, stop cleanly; everything done is committed.
- No deadline: quality before speed.

## Log

- 2026-12-18, the declutter cleanup (branch `cleanup`), Norman's decisions: everything from the audit now, except that the
  consistency-audit and table-orbs screenshots stay until their open points close (et-45 still uses S1; is the turn mark easy to see on
  the lighter ring?), the rewrite of docs/battlefield-design.md waits until after tonight's trial, and removing `tools/move-old-data/`
  stays in step 8, after the trial. The polish audit, device band and home-look mockups went (P15 is a BACKLOG line); this log was
  replaced by this file.
- et-49 (picked; DeletedDeckActions: kit buttons with its condition). Norman: the guest line "Only Isolde can permanently delete it.";
  Seats stays; End turn plain blue with the grey ring again (so the table-orbs screenshots went too); the swipe stays without the next
  view; gravestone poison lines from a friend; the other lines drafted by me for him, burned/drained/trampled detection after the trial.
  Fixed: pull-down reload (html), the update bar's layer; CI of the kit failed on the style's undo wrapping alone (top bar icons now wrap
  together) and a kit test counting too early. Cleanup branch picked (README kept et-49's row, the fresh log).

- 12:25 Deploy of 12:19 (CI 50291081864) live: kit, filters, delete for good, End turn plain blue, overscroll, update bar, lore gravestones, cleanup. Seat lights J updated (7575b02, local): inner section glows like the pressed core. Sonnet tester round started on atlas-1/2.
- 13:20 Norman: a deck page lay under Atlas's sticky head (Back and half the picture covered); Chronicle's player/game pages the same. The lists get their own layer (isolation); e2e drawnOnTop checks fail without it. 980 unit, 424/424 chromium, WebKit atlas+games 18 passed. et-50 (seat lights J) started on Norman's go.
- 13:45 Tester round (Sonnet, atlas-1/2, live 1cb6ab5): no S1. S2 only the deck/game/player page under the list head (already fixed, 4e741aa). S3: home spin() jumps back at its end (no fill; in et-50's scope); the screen-reader line on a hold to 0 says only the last step; a death before a starter is chosen shows "turn 0". Kit, filters, deleted decks, Chronicle, 4-player multi-touch, End turn, Planechase, gravestone, pull-down and sharing both ways fine. Seating screen's top bar taken back (Norman). Halo mockup for 5/6 players started.
- 14:15 Seating top bar removed; announcement sums a run of taps; out before a start is turn 1. The halo mockup misread Norman (he meant the blue turn mark on the slim bar, not the tiles' light) and goes again (in git at 46eda95).
- 14:45 Norman: the move is done. He zipped ../deck-atlas privately and deleted it; he deletes the old artifact. tools/move-old-data/ and the test that ran it are gone (the own-row check kept as a small test); PLAN step 8 ticked. Seat lights J picked (e9e2291). Battlefield doc rewrite started (after-trial item, Norman: start now).
- 14:50 et-50 seat lights J, step 8, the battlefield doc rewrite (1374 to 452 lines) and two stale comments pushed (CI 50305932033; the run before failed only on games.spec expecting the old "turn 0", fixed). Slim bar mark gap to gap picked, Norman: ship it (WebKit turn-mark + 2HG 11 passed, Chromium table specs 99). Worktrees et-50, halo, bf-doc removed.
- 16:19 Norman's train test: Chronicle, Atlas, Settings, Home notes in phone-checks.md; 12 decisions. Running: fb-7 (fixes + ranking heading), fb-8 (top bar, chips, Atlas swipe/map ×, own-deck ring, life field), fb-9 (sort, Games filter, Record, Last games), Games-tab mockup.
- 16:56 Norman out for a run. Hexagon picked (mockups/star-band.html). fb-7, fb-9 in main; fb-10 (Games A) done; flicker fix generalised to every page that comes with its area.
- 17:21 fb-8 in (conflicts resolved: deck-list mine+added, swipe import, atlas doc both sections). Full chromium 435/437, the two repeat failures fixed: top bar measured the title's box (New deck stuck under Cancel) -> its words with a range, the same in WebKit; the flicker fix replayed the slide at 300 ms -> 0 s duration + cleared timer. WebKit new-screen specs green. Pushed 18 commits (CI 50336873154). Sonnet tester on atlas-1/2 testing HEAD served locally.
- 2026-12-19 00:02 After the trial: Search again opens the group's page; Local network help (camera on the hotspot phone, else force quit); connection log with candidate shapes, same public v4, checks on failure, camera state, 2000 lines. Pushed, CI 50412981756 green, deployed. Files stay .txt (Norman); iPhone/Signal and hotspot notes in BACKLOG.
