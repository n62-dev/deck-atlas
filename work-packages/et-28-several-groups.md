# et-28: Several groups on one phone

**Norman, 2026-12-17 (late):** build it now ("people will expect this … it sucks to be limited, so I'm going to be prepared asap so it
works right out of the box"). This changes decision 12 in `docs/groups-design.md` §5 ("not now; when someone is in a second group"); the
other decisions there stand (§6). The design is `docs/groups-design.md` §3 "Several groups on one phone": follow it, and where you must
depart from it, say why in the doc and the report. Read `docs/data-and-sync.md` before touching stored data.

**Real data is on Norman's phones since tonight** (the moved group, in the database `deck-atlas`). It must open untouched after the update:
no migration, no rename of that database. A test proves it (a phone with only the old `deck-atlas` database, as built before this package,
updates and still shows its group, players, decks, games and "me").

## What to build (from §3)

- **A database per group:** `deck-atlas` stays the first group's; another gets `deck-atlas-<group id>`. `db` in `src/db/database.ts` is
  chosen once at start. A small `src/db/groups.ts`: list (database names starting with `deck-atlas`, `Dexie.getDatabaseNames`; not
  Trystero's `trystero_identity_v1`), open, start or join another, leave.
- **Which group is open:** in `localStorage` next to the preferences. Missing or stale → the first that exists.
- **Switching reloads the app,** from Settings' first page (the group rows et-26 built: one row per group) and from the group's name on
  home (a tap opens the list when there are two or more). **Not during a game:** not offered while one runs, as the tab bar isn't.
- **Adding a group: no permanent "+ Add another group" row** (Norman: the group rows are fine, an always-visible add row is not). His
  idea: a QR icon at the top right of Settings' first page, beside the title; a scan tells the app what it is (a new group → join it;
  one the phone has → open it; not ours → say so). Starting a new group and typing a key must still be clearly findable, never inside a
  group's own page. A phone with no group keeps the plain "Join or start a group" row. Joining a group the phone already has (same group
  id) opens that group, no second copy. **The entry is decided from a mockup first (phase 1 below).**
- **Leaving** deletes that group's database (the typed-name confirmation from et-26 stays) and opens another group, or none.
- **"Last table"** and anything else per group in `localStorage` get the group's database name in their key; the first group's keys
  keep working (no lost "Last table" for the moved group).
- **Sharing:** over the local network only the open group (its room comes from its key; Settings says "Open the same group on both
  phones" where it helps). A file carries one group: opening a file of another group on this phone says "This file is from <name>.
  Switch to it, then open the file again." (with a button to switch if simple); none matching: "from another group", as today. A QR
  link: a group the phone has → "You're already in <name>" (and open it); a new one → it fills in joining another group.
- **Battlefield and display settings stay per phone** (decision 11). A person in two groups is two separate players (decision 9).
- Keep it simple (KISS): no background rooms for other groups, no copying decks between groups.

## Phase 1: mockup of adding a group, then stop

`mockups/add-group.html` (static, the app's real look, as `mockups/group-page.html` from et-26), frames at 412 x 915, ids A1, A2, A3 …:
A1 the QR icon opens the camera at once, under it quiet links "Type the key instead" and "Start a new group"; A2 the icon opens a short
menu (Scan a QR code / Type a key / Start a new group); and one or two of your own (e.g. the icon plus a one-line hint under the group
rows only until a second group exists, or the hint on the group's Invite page "Others scan this with the QR button at the top of
Settings"). For each: Settings with one and with two groups, the scan results (new group: join and pick your name; already yours;
not a group's code), starting a new group, the phone with no group. One or two lines under each on what it costs in clarity, and your
recommendation. Commit by name, report, **stop**; the coordinator resumes you for phase 2 with Norman's pick. Phase 2 builds
everything in this file.

## Norman's pick (2026-12-17, 23:20): A2 with a plain "+"

- **The icon is a plain "+"**, at the right of "Settings" on its first page (not a QR symbol), hidden during a game. It opens a short
  menu: **Scan a QR code / Type a key / Start a new group**.
- **No group yet:** instead of a group row, a **dashed placeholder row**: "No group yet" / "Tap + to join or start one". It is **only a placeholder, not tappable** (Norman: users should learn the "+"): no button role, no tap area, read by screen readers as text. Gone once a group exists; then only real groups are listed and the "+" is the only way to add one.
- Settled by the coordinator (Norman didn't object): scanning a new group's code joins it at once (Leave undoes it); a group the phone
  has opens with "You're already in …"; any other code: "That isn't a Deck Atlas key."; tapping another group's row switches at once
  (reload), never during a game ("After the game"); a joined group shows "New group" until its data with the name arrives; the Invite
  card's line names the "+": "…or in this app with + at the top of Settings."; "… is ready" survives the reload after Start.

## Tests and done

- Unit: groups.ts (list, open, start, join existing → opens it, leave → next), the stored choice, per-group keys.
- e2e: the old single database opens untouched after the update; two groups on one phone stay apart (Atlas, Chronicle, home's name and
  last game); switching reloads and isn't offered during a game; leaving one leaves the other intact; two phones in different groups
  don't connect, in the same group they do; a file and a QR link of another group on the phone give the messages above. Keep
  `e2e/touch.spec.ts`, `src/ui/press.test.ts`, tap-targets, back-steps, home, home-look, zoom, the Settings specs (et-19, et-20, et-26),
  the move tool's tests, and the full mobile-chromium run passing.
- Docs: `docs/groups-design.md` (decision 12 changed, a section "Built: several groups (et-28)"), `docs/data-and-sync.md` where it says
  one database, `docs/moving-day.md` if a step changes, PLAN.md's settled line "one database per group (several groups later)".
- Done: npm test, check, build, mobile-chromium e2e; one commit on the branch; row 52 in `README.md` marked; this file deleted; a phone
  check line for Norman (two groups on one phone: switch, share, leave one; the moved group untouched).
