# et-19: Settings as a list of topics, each its own page

**Norman, 2026-12-17 (evening):** Settings is one long page today (the group, who you are, the key, sharing, leaving, Battlefield's
defaults, Display, credits, licence) and things are hard to find. Decided, one question at a time:

1. **A topic list, each topic opens its own page** (as iOS and Android Settings do; not collapsible sections). Settings shows a short
   list: **Groups · Battlefield · Display · About**. A tap opens the topic's page; Back (Android's button, Safari's swipe, the page's own
   back) returns to the list, one level at a time, as every other layer does (`src/ui/close-on-back.ts`, et-5/et-15).
2. **Groups** lists the phone's group(s), today one (its name, e.g. "Friday table"); a tap opens **the group's page**: its name and
   Rename; **Alias** (below); Invite (show the key, the QR code); Share (nearby phones over the same Wi-Fi, by file, the connection log
   from et-18); Leave the group. No group yet: the Groups page offers starting or joining one (today's JoinOrStart flow, unchanged).
   Built so a second group can be added to the list later (`docs/groups-design.md`, "Second step"), but nothing for it now.
3. **Alias** replaces "Who are you?": the row reads **"Alias: Norman"** with a way to change it (today's "That's not me"). Before one is
   chosen: **"Pick your alias"** with the group's names as chips and **"+ New alias"** (today's "Not in the list?") at the end. What it
   does doesn't change (`WhoAreYou.svelte`: which player in the group is this phone; it makes you the owner of your decks). Joining still
   ends by asking for it.
4. **About** (Norman's item 4): the credits, the "unofficial fan content" notice (Wizards' wording unchanged, `docs/fan-content.md`), the
   licence, and the build (`__BUILD__` from et-18) so Norman can tell which version a phone runs.
5. **Battlefield** and **Display** get their own pages with today's rows; et-20 changes their details (keep the rows as they are here,
   so et-20 stays a small diff).

## Rules

- Rows grouped under small headings where a page has more than a few; a row that opens something ends in "›". Use the app's look
  (`Settings.svelte`'s shared styles); keep tap areas at least 48 px (et-12) and large text working (et-13/et-17: `e2e/zoom.spec.ts`).
- Keep everything that is there today reachable: list every control of today's page in the commit message and where it went.
- Things that link into Settings today (Atlas's "Add your decks" after starting a group, the QR link with a key, the home's group name,
  any "open Settings" from elsewhere) land on the right page.
- A running game: Leave stays hidden while a game runs, as today.
- tx-1 still holds: little text, a "?" where something needs explaining.

## Tests and done

- Update the e2e specs that walk Settings (settings, group-name, wifi, connection-log, qr-code, database, back-button, ...) to the new pages;
  add one test: the topic list, each page opens and Back returns to the list, then leaves Settings; Back with a "?" open closes only it.
- Keep `e2e/touch.spec.ts`, `src/ui/press.test.ts`, tap-targets and zoom specs passing.
- Docs: Settings' layout where it is described (`docs/groups-design.md` section 8 and wherever else Settings' order is written; check
  `git status` first).
- Done: npm test, check, build, Chromium e2e; one commit; row 43 marked done in `README.md`; this file deleted.
- Phone check for Norman: Settings shows four topics; Groups > Friday table shows Alias, Invite, Share, Leave; Back goes back one level;
  About shows the build.
