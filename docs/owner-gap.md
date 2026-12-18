# When the owner's edit loses

A design to decide from, written on 2026-12-17 for "The owner's edit can lose" in [BACKLOG.md](../BACKLOG.md). Built on 2026-12-18: only
"Delete for good" on your own decks (et-49), which closes story 2; see section 4.
Norman decided on 2026-12-16: a full fix later; for now [data-and-sync.md](data-and-sync.md#which-version-wins) names the case. The
architecture pass found it first (`data-4` in its data report).
Made-up names only: Wren, Tobin, Isolde, Caspian and Fenn.

**In short:** the owner's edit loses only when another phone changes their deck while it still thinks they don't use the app. For a group of
six that meets weekly that is likely never, and if at all, in the week after someone starts using the app. Two of the three ways it can happen
can be put right by hand; "Delete for good" can't. The recommendation is to keep it as it is, and perhaps to offer "Delete for good" only on
your own decks.

## 1. The gap

A phone may change someone's deck while, as far as it knows, they don't use the app. The rule "the owner's edit wins" holds when that phone
has simply never heard of the owner: its edit doesn't rank as the owner's, so it loses (a row of "An evening, as an example", tested in
`src/db/evening.test.ts`). It fails in three cases.

### Story 1: a deck given away by a phone that hadn't heard
Isolde picks her name on Tuesday at home and sets her deck's bracket to 3. Tobin's phone missed last Friday and hasn't heard of her. On
Wednesday Tobin tidies the decks at home and moves Isolde's deck to Caspian, thinking it was filed under the wrong name. On his phone that is
allowed: Isolde doesn't use the app.

A move starts the deck anew (`since`), and that ranks above everything, also above the owner. So at Friday's exchange the deck is Caspian's on
every phone. Isolde's bracket is gone, and so is everything she changed on it until her phone heard of the move. If Caspian uses the app, only
he can move it back; then Isolde sets her bracket again.

### Story 2: a deck deleted for good by a phone that hadn't heard
The same Tobin thinks Isolde's deck is a duplicate. He deletes it and then deletes it for good. A version with `goneAt` wins whole, whatever
the times and whoever made the edits (8a). So the deck is deleted for good on every phone, and nothing brings it back. Without games it is
wiped; Isolde adds it again as a new deck. With games it keeps its name, but she can't change it any more, and her new deck starts without
those games.

### Story 3: an answer taken back and given again
Wren gives her old phone to Fenn on Friday at the table: she taps "That's not me", and Fenn picks his name on it. Tobin's phone is at the
table and hears it: Wren doesn't use the app. On Saturday Wren sets up her new phone, picks her name and changes her deck's short name. On
Sunday Tobin changes the same short name at home.

His edit takes the rank of the value it replaces (an allowed edit never ranks below it). That value was Wren's own, from before Friday, so
Tobin's edit ranks as the owner's and is newer than Wren's Saturday edit. At the next exchange his short name wins everywhere. Wren sets it
again, and then hers wins, because Tobin's phone knows by then.

The same happens in theory when a long exchange delivers a deck before its owner's player record, and Tobin edits in that second. That is too
rare to count.

| Story | What is lost | Put right by |
|---|---|---|
| 1: given away | the deck, and the owner's edits until she heard | the new owner moves it back (or the owner, if the new owner doesn't use the app); the owner redoes her edits |
| 2: deleted for good | the deck; its games stay with the old one | nothing; the owner adds it again |
| 3: taken back, given again | the fields both of them changed | the owner sets them again |

Fields the owner hasn't changed herself take Tobin's edit in every case. That is no loss of hers: before she used the app, everyone could
change them.

### How likely it is
For about 6 people who meet weekly:

- At the table all open apps exchange within seconds, so a phone there has heard what the others have. The gap needs a phone that is behind,
  and that is a phone away from the table, or one that missed an evening.
- It closes at that phone's next exchange with anyone who has heard, usually the next evening.
- Stories 1 and 2 need someone who started using the app in the last week or so, and someone else who moves or deletes one of their decks
  away from the table in that week. That happens mostly in the first weeks after moving day, and when a guest starts using the app (perhaps
  once or twice a year).
- Story 3 needs someone to take back their answer and give it again; that happens on a new phone or by a wrong tap. Then the two need to
  change the same field of the same deck in the days between. Practically never.

So: likely never in the group's life, and if at all, in the first weeks.

## 2. Ways to close it

### Way 1: the final steps only for your own decks
"Delete for good" is offered only on your own decks, and a deck's owner is changed only by its owner, or by someone who takes it for
themselves ("this deck is mine"). A softer form: allow both on someone else's deck only while another phone is connected, that is at the table.

- **Stored data and merge:** no change. `deleteDeckForGood` refuses someone else's deck, as `edit` refuses what isn't allowed.
- **Older phones:** still offer both on others' decks. What they do arrives and wins as today, since the rule is in the app, not in merge.
- **Tested:** `src/db/deleted-decks.test.ts` (Tobin can't delete Isolde's deck for good, also while she doesn't use the app), the deck form's
  owner choice in `src/db/deck-form.test.ts`.
- **Cost:** about 15 lines in two screens and `deck-form.ts`, plus tests and the doc.
- **Can't fix:** story 3; story 1 when Tobin takes the deck for himself, which is a mistake on top of being behind. It also takes something
  away: a guest's deck filed under another guest stays there until one of them uses the app; a guest's deleted deck can't be deleted for good.
  The softer form keeps that at the table, but doesn't help when the owner isn't there and nobody there has heard.

### Way 2: an edit remembers what its phone had heard
Every edit of a player or a deck also stores `heard`: how many answers to "Who are you?" the phone knew for the owner when it made the edit.
An answer taken back counts twice (given, then taken back), and players merged with the owner count too. The number only grows as a phone
hears more, so a larger one means the phone knew more.

- **Stored data:** one more number in each edit of players and decks (`edits.label.heard`). No new Dexie version and no new `FORMAT`: an
  edit without it counts as 0. `byOwner` stays as it is written today.
- **Merge:** a field's rank becomes `since`, then `heard`, then `byOwner`, then the time, then the value. It is still one fixed order, so every
  phone picks the same. In story 3 Wren's Saturday edit has heard 3 (the old phone's answer and its taking back, and the new one), Tobin's
  Sunday edit 2: Wren's wins, however new his is. When someone stops using the app, the others' edits have heard more than the owner's last
  ones, so they still win, as now.
- **Code:** `rank` in `src/core/merge.ts` and `readStored` (a whole number from 0); `create`, `edit` and `newOwner` in `src/db/edit.ts` write
  it; a count beside `usesApp` in `src/core/permission.ts`; the fingerprint in `src/sync/list.ts`.
- **Older phones:** leave `heard` out when they read an edit, and pass it on without. They rank as today, so until every phone is updated an
  older one can show Tobin's version in story 3. An edit that reached a newer phone only through an older one counts as heard 0. Edits differ
  between the versions, so they are sent at every connect until both are updated, as with any new field.
- **Tested:** story 3 in `src/db/evening.test.ts`, also with an older phone in between; the evening's other rows still pass. In
  `src/core/merge.test.ts`: three versions of a deck merged in all six orders give the same; `readStored` refuses a `heard` that isn't a
  whole number.
- **Cost:** about 25 lines, tests and the doc. Every field of every player and deck carries one more number.
- **Can't fix:** stories 1 and 2: a move and "deleted for good" rank above everything by design. Two phones of one person where one takes back
  its answer while the other gives one can end with the same count, and then today's rule decides.

### Way 3: the full fix
Stories 1 and 2 need more than one number: a move would store what the mover had heard of the previous owner, and every edit the list of the
deck's moves before it, because owners' counts can't be compared with each other. Merge would compare those lists first. "Deleted for good"
would have to give way to a version whose owner had heard more, so a deck deleted for good could come back, against 8a.

- **Stored data and merge:** a list in every edit of a deck, growing with each move; a new first step in `rank`, and a change to the `goneAt`
  rule.
- **Older phones:** would drop the lists and rank by `since` alone, so they disagree with newer phones until updated.
- **Tested:** every story above, plus generated versions merged in many orders, since it is easy to build an order that some phones see
  differently.
- **Cost:** about 100 lines in the heart of sharing, and the hardest code in the app to get right. A layer for a case that may never happen.
- **Can't fix:** the two-phones case of way 2.

**Not proposed:** a message such as "Tobin moved your deck to Caspian". It would make story 1 visible, but the app shows no conflict reports
(Norman, 2026-12-15).

## 3. Recommendation

**Keep it as it is.** The gap needs a phone that is behind and a change to someone else's deck in the same few days; for this group that is
likely never. Stories 1 and 3 show up as a deck or a field that changed, and the owner can put them right. Way 2 is cheap but closes only
story 3, the rarest. Way 3 closes everything but is the kind of layer this project avoids.

The one case that can't be put right is story 2. If Norman wants to close it, the first half of way 1 does: "Delete for good" only on your own
decks. It is a few lines, needs no change to stored data or merge, and costs only that guests' deleted decks stay deleted, not wiped. That
changes a decision of 8a, so it is his to make.

## 4. Open questions for Norman

Norman answered on 2026-12-18; built the same day (et-49).

1. Keep the gap as it is, with no code? **No: close story 2** (question 2); stories 1 and 3 stay as they are.
2. "Delete for good" only on your own decks, so that a phone that is behind can't wipe someone's deck? **Yes.** Guests' and others' deleted
   decks stay in "Deleted decks" until their owner uses the app; Restore stays for whoever may change the deck. `deleteDeckForGood` refuses
   someone else's deck (`NotOwner`), and the deck's page offers the button only on your own (`mayDeleteForGood` in `src/core/deck-page.ts`),
   with "Only Isolde can permanently delete it." where it would be. No change to stored data or merge. Older phones still offer it on
   others' decks, and what they do wins as before, until they are updated.
3. Changing the owner of someone else's deck only by its owner, or to yourself? **No:** owner changes stay as they are.
4. If way 2 comes later: is one more number in every edit fine? Open, as way 2 isn't planned.
5. May the line in BACKLOG.md point to this doc? **It does.**
