# The group's name, first step (Norman, 2026-12-16)

Build the first step of [docs/groups-design.md](../docs/groups-design.md), sections 4 to 6: read all of it first. Section 6 overrides
section 4 where they differ.

- The kind `group` with `name` (1 to 40 characters), shared and merged like any record; everyone may rename it, the newest change wins.
- Starting a group in two steps in Settings: the group's name and **Next**, then your own name and **Start**, then "<name> is ready" with
  **Add your decks** and **Invite the others**.
- Home shows the name under "Deck Atlas" (`src/ui/Home.svelte`, which already shows the last game).
- Rename in Settings.
- The moving script (`tools/move-old-data/`) takes the group's name as an argument when it runs; the real name never goes into the repo.
- **No code for groups without a name** and no migration of old data: there are no users yet (section 6).
- Key, room, QR link and file format stay as they are. Not part of this step: several groups.

Update `docs/data-and-sync.md` for the new kind, and the "one database" line in `PLAN.md`/`CLAUDE.md` only where it says something
the decision changed (ask in the report rather than editing CLAUDE.md). Use only the made-up group of `e2e/atlas-group.ts`.
Report what Norman should try on the phones (starting a group on one phone, joining on the second, renaming).
