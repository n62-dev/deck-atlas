# et-35: Several groups, hardened (the night tester's E4 findings)

The emulator tester attacked et-28 overnight: `~/Documents/source99/deck-atlas-tests/2026-12-18/findings/E4.md` (read it first, read
only; screenshots in `../shots/E4/`). No data was lost or mixed (0 S1); fix these before tonight's trial, smallest change each, a test
for each. Norman's real group lives in `deck-atlas`: nothing here may touch how it is found or opened.

1. **E4-1 (S2):** fast taps on Start in "Start a new group" make one group per tap (and empty orphan databases). Start acts once (as the
   app's other "act once" buttons: End turn, Merge for good), and a database left without its `own` row by a start that didn't finish is
   not listed and is removed on the next start of the app (never `deck-atlas`, never one with an `own` row).
2. **E4-2 (S2):** a join link with a broken key (one wrong character, cut short) opens home and says nothing. Say what Settings' "Type a
   key" says for a bad key, where Norman's design puts link messages (et-26: a join link on a phone already in a group shows a message).
3. **E4-3 (S3):** a link opened from the camera opens a second tab; the old tab stays in its old group and keeps sharing it. When another
   tab of the app opens a different group, the old tab must stop sharing (e.g. reload into the open group, or a quiet "This group is
   open in another window" with sharing stopped). Choose the simplest that can't mix groups; e2e with two pages.
4. **E4-4 (S3):** joining while the other phone has a different group open: the waiting page ("Get the group's data first") gives no
   reason. One line on that page: the other phone must have this group open (not only in the "?").
5. **E4-5 (S3):** leave, then join again: the phone's own old alias shows "on 1 other phone" and asks "Are you Ada?". Find why (the left
   phone's old answer stays in the group's data) and fix the smallest safe way, without forgetting other phones' answers.
6. **E4-6 (S4):** the groups list empties for ~0.5 s after every switch/start: keep the last known rows until the new ones are read.
7. **E4-7 (S4):** the first field of "Start a new group" is not always focused (2 of 4): focus it reliably as "Type a key" does.
8. **E4-8 (S4):** the "New version" bar overlaps the way-back orb on the group and Settings pages: it ends above the orb (--way-room).
E4-9 (Back at the table) is a design question for Norman: leave it.
Done: npm test, check, build, mobile-chromium e2e (several-groups, group-page, settings, two-windows, qr-code, touch); one commit; README
row marked; this file deleted; a phone check line.
