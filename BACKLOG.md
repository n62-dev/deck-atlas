# Backlog

Tasks for a later session. Start one only when Norman says so. When it is done, move its result into the docs it names and
delete it here.

## Open questions

Everything that still needs Norman's answer. Remove a line once its answer is in the docs.

| Question | Needed before | Settled in |
|---|---|---|
| The app's name, and whether the address stays `abc.n62.dev`. "magic-abc" is dropped | the rename in step 1; the address before real data goes on phones | questions session |
| Conflict rules, task 1 below | the `changes` table and merge code in step 3 | questions session |
| Where a new deck's archetype mix, bracket and game plan come from | step 6 | questions session |
| May people upload their own deck pictures (alters)? They would make shared files much larger | step 6, and the file format in step 4 | questions session |
| Is "bonus mana used, scry done" recorded? Last open line of "What a game must record" | storing games in step 3 | design session |
| Look of the gravestones; what the mana button does | step 5 | design session |
| Entering a game by hand, the game list | step 5 | design session |
| What the standings show | step 5, since it may affect the end-of-game form; built in step 7 | design session |

Also to do in the questions session: bring `PLAN.md` in line with "Differences from PLAN.md" in
[docs/battlefield-design.md](docs/battlefield-design.md), for example the "Commander damage" section and the counters under "Not doing".

## 1. Conflict rules: what wins when two phones changed the same thing

**Needed before** the `changes` table and the merge code in step 3 of [the plan](PLAN.md) are written. It decides what a
change has to store, and that is hard to alter once phones hold data. It applies to files sent through a messenger and to
sharing over Wi-Fi alike, since both carry the same changes.

**Kind of task:** design with Norman, no screens and no database code. Read [docs/data-and-sync.md](docs/data-and-sync.md)
and "What a game must record" in [docs/battlefield-design.md](docs/battlefield-design.md) first.

### Already decided
- Importing only adds what is missing. A change that is already there is skipped, so the same file can be imported twice.
- Changes to different records, or to different fields of one record, are all kept.
- For the same field every phone must pick the same winner without asking anybody. The older value stays in the history.
- Some values change only as a whole, such as a game's result (see "Values that change as one unit").

### To decide, with a recommendation for each
1. **Which of two values wins?** Today's rule is the highest `(counter, device)`. It is the same on every phone, but an edit
   made later on a phone that was offline for long can lose. Is that good enough, or should the time of the edit count? Phone
   clocks can be wrong.
2. **How does a phone notice a real conflict,** meaning two people changed the same field without knowing of each other's
   edit? A normal second edit must not look like one. Option: each change names the change it replaced.
3. **What does a person see?** Option: the winner is applied, and the import ends with a summary such as "3 new games, 2
   changed, 1 conflict", where the other value can be picked. Picking it is an ordinary new change.
4. **Deleted on one phone, edited on another.** Does the record stay deleted, or come back?
5. **The same game recorded on two phones,** which gives two records. How is it noticed (same evening, same players?), and
   who merges or deletes one? Counting it twice would falsify the standings.
6. **The same player or deck added on two phones.** Players have `mergedInto`; do decks need it too?
7. **Admin fixes.** Does an admin's change beat a later one by someone else?
8. **Broken input:** an incomplete or changed file, a file from another group, one from a newer app version.

### Done when
- Norman has agreed to each answer, and `docs/data-and-sync.md` contains the rules and the final fields of a change.
- It also has a table of examples (what phone A did, what phone B did, the result on both) that covers every point above and
  can be turned into tests. One example has three phones and files that arrive in a different order on each.

## 2. Sharing while one phone provides the hotspot

On 2026-12-15 this failed 10 out of 10 times, while the same two phones connected over home Wi-Fi. Part of step 4; nothing
else waits for it, because files work everywhere.

- Likely but not proven: the browser on the phone that provides the hotspot offers only its mobile data address, so its
  guest can't reach it.
- Test whether two **guests** of a hotspot can connect. Then the person with the hotspot could still use a file.
- Test an iPhone as the provider.
- Chromium may offer all its addresses once a page has camera permission, which the QR scanner needs anyway. Test before
  relying on it.
