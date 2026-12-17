# et-31: Keeping the real data safe (small technical fixes from the architecture pass)

**Norman, 2026-12-17:** the real group is on the phones since tonight; crunch the remaining items. From BACKLOG "From the architecture
pass" (reports in `../deck-atlas-app-architecture-pass/reports/`, by id). Read docs/data-and-sync.md first.

1. **build-7:** storage protection (`navigator.storage.persist()`) is asked once, its answer thrown away, never asked again. Ask at the
   right moments (joining or starting a group, opening a file, after a game), keep the answer, show it quietly where it helps (e.g.
   Settings › About or the group's page: "This phone keeps the data" / a hint what to do), and never nag.
2. **stats-11:** preferences: a second window overwrites the first one's, and a failed save is ignored.
3. **data-5:** an edit on top of the largest allowed time makes a record every other phone refuses.
4. **build-4:** "Update" in one window leaves another window of the app on old code with the new worker.
5. **build-8:** nothing checks that the cached start page belongs to the cached files.
Look at each, fix what is small and safe, and for anything that turns out big, write down why and leave it in BACKLOG. Tests for each
fix. Don't touch Settings' group page layout (et-26) or the database choice (et-28, several groups, in progress): if a fix needs
those files, keep the change minimal and say so in the report. Done: npm test, check, build, mobile-chromium e2e; one commit; the done
items removed from BACKLOG; README row marked; this file deleted; a phone check line if any.
