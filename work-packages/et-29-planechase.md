# et-29: Planechase at the table (mockup first, then the app)

**Norman, 2026-12-17:** "Planechase is a big one, we have to have it." Decided earlier (BACKLOG "Planechase deck", and
`docs/game-modes-research.md`, part "Planechase cards" and "Decided with Norman"): sets as a setting (Anthology on), the cards' text kept on
the phone, pictures kept once seen plus a "Download planes" button, one communal deck, nothing recorded in Chronicle beyond today's yes/no.
Planechase is set on the start screen and stays for the whole game. The table's Planechase orb opens a window with the current plane (drawn
at random from the deck), turning it so the other side can read it, rerolling (planeswalking), maybe more. The design is ours (CLAUDE.md:
don't copy other apps; no LifeTrinket code). Read the rules part (CR 901: planar die, chaos, planeswalking, phenomena, the planar
controller is the active player) and docs/battlefield-design.md (the table, the orbs, the middle strip, burn-in protection) first.

## Phase 1: mockup, then stop

`mockups/planechase.html`, the table's real look (as the other mockups in `mockups/`), ids P1, P2, P3: two or three real alternatives
for the window: how the plane shows (the card's picture, or its text set in the app's style when no picture is kept), turning it to the
other side (and for sideways seats), the planar die (blank / chaos / planeswalk, the cost of rolling again in one turn as a small
counter that resets with End turn), planeswalking to the next plane, a phenomenon (resolve, then move on), the deck running out
(reshuffle), offline with no cards kept. Also where the orb sits on the table and what it shows while closed (the plane's name?), and
the setting (sets: Anthology on; MOM Commander and Doctor Who as switches) and "Download planes" in Settings. Burn-in protection and
Reduce motion in each. Under each one or two lines on the why, your recommendation at the end, questions for Norman. Commit by name,
report, **stop**.

## Phase 2: the app (after Norman's pick)

Cards from Scryfall as researched (one search, a trimmed list kept in Dexie or localStorage, pictures cached once seen; never fetched
during a game start; refresh weekly or by hand; the art credit as for commanders); the deck's state (order, current plane, rolls this
turn) is part of the running game so it survives a reload, and nothing new goes into finished games. Tests: unit for the deck (draw,
planeswalk, phenomenon, reshuffle, the cost counter), e2e for the window (open, roll, planeswalk, turn), offline with nothing kept,
tap-targets, zoom, touch with several fingers on the table while the window is open. Docs: battlefield-design.md, game-modes-research.md
("built"), fan-content.md (Scryfall and Wizards' cards), BACKLOG (remove the Planechase section). Done: npm test, check, build,
mobile-chromium e2e; one commit; README row marked; this file deleted; a phone check line.
