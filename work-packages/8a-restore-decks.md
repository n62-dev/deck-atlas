# Restoring deleted decks, and deleting one for good (Norman, 2026-12-16)

Part of step 8, "Restoring deleted things", in `PLAN.md`. Read "Built in step 6b" and "Built in step 6c" in
[docs/atlas-design.md](../docs/atlas-design.md), and "Who may change what" and "Which version wins" in
[docs/data-and-sync.md](../docs/data-and-sync.md), first.

Norman's decisions:

- **Only decks.** Games and players can't be deleted. Merges stay final, and a wrong merge is fixed in a saved file.
- **Where:** a folded "Deleted decks" line at the end of the Atlas list, shown only when there is one. Unfolded, it lists the deleted
  decks; each opens the deleted deck's page ("This deck was deleted. Its games still count."). That page gets **Restore** and
  **Delete for good**. Delete for good asks first.
- **Restore** brings the deck back into the list and the duplicate check, with its games, as if it had never been deleted.
- **Delete for good:** the deck leaves the Deleted fold for good and can never be restored, also not by a phone that was away and restored
  it meanwhile. Its games still count and still show its name and commander. A deck without games is wiped completely, leaving only what
  sync needs so that no phone brings it back.
- **Who:** whoever may delete the deck (`mayEdit`): its owner, or everyone if the owner doesn't use the app.

For the agent to work out, and to write into `docs/data-and-sync.md`:

- How restoring rides on the existing field-by-field merge: probably an edit that clears `deletedAt`, newer than the delete.
- What marks "for good", and the rule that it beats every other edit, whatever the times. Add a test in `src/db/` where two phones
  disagree (one restores while the other deletes for good, in either order), like `src/db/evening.test.ts`.
- What "wiped" keeps for a deck without games, and that a game file opened later still can't bring the deck back.
- Backups and the Wi-Fi exchange carry the marker; old backups opened later don't undo it.

Tests:

- Unit tests for the rules.
- A browser test with the made-up group of `e2e/atlas-group.ts`: delete, find it in the fold, restore, delete again, delete for good.
- An owner who uses the app sees no buttons on another player's deleted deck.

Update `docs/atlas-design.md` with what was built. Report what Norman should try on the phones, including restoring on one phone while
the other is away and then sharing.
