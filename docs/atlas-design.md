# Atlas design

For step 6 of [the plan](../PLAN.md). Everything below is **Agreed** by Norman: on 2026-12-15, and the open points with the mockups on their phone on 2026-12-16.
Mockups are in [`mockups/`](../mockups/); all names in them are made up.

| Screen | Mockup | State |
|---|---|---|
| Deck list with search and filters | `mockups/3-atlas.html`, Atlas portal; `decks.js`, `decks.css` | approved 2026-12-16, built in 6a, art in 6f |
| Triangle map and the card of the chosen deck | `mockups/deck-map.js`, the Map view of `decks.js` | approved 2026-12-16, built in 6e |
| Deck page | `mockups/deck-page.js`, opens from a deck | approved 2026-12-16, built in 6b |
| Adding and changing a deck | `mockups/deck-edit.js`, "+ Deck" | approved 2026-12-16, built in 6c |
| Entering the style | `mockups/deck-style.js`, from the form | approved 2026-12-16, built in 6d |
| The made-up group: normal, empty, many (60 decks), long names | `mockups/example-group.js`, purple **mockup** tab | for trying only |

## How to use the mockups

They were cleared on 2026-12-18, once built: `git show 945d17a:mockups/<file>`, or `git archive 945d17a mockups | tar -x -C <folder>` and
open `3-atlas.html` there on the computer (never served over the network). The purple **mockup** tab switches the example group;
`node mockups/check-areas.mjs` tried every Atlas screen.

## Decks

Agreed
- **Every deck is a real deck,** also one that was only played once or belongs to a guest. A seat in a game names a player and a
  deck, nothing else. "Borrowed" is never stored: the deck belongs to someone other than the player.
- A new deck needs only a commander and an owner, so it can be added while seating the table. Everything else can follow later.
- Entered by hand, by whoever adds it:

| Field | |
|---|---|
| Owner | the player who sits there, unless changed |
| Commander, and a second one | Scryfall suggests names; free text works offline |
| Deck name | filled in from the commander, can be changed (stored as `label`; "Short name" until et-40) |
| Style | aggro, control, combo, midrange; adds up to 100; may stay empty |
| Bracket | 1 to 5, optional |
| Link | to the list on Moxfield, Archidekt or similar, optional. Everything else about the deck is there |
| Description | a few lines, optional, up to 300 characters, shown on the deck's page (et-40) |

- The picture and its artist come from Scryfall by themselves, later if the phone was offline. Every phone looks them up for itself; they
  aren't stored with the deck or shared. No uploads, and no colours (dropped with Norman on 2026-12-16, see "Built in step 6f").
  They are looked up by `src/ui/card-art.ts`, built for the tiles in step 5g (see "Commander art" in
  [battlefield-design.md](battlefield-design.md#commander-art)).
- **Only the owner can change a deck.** If they don't use the app, everyone can. On other decks there is no edit button, only whose deck it is.
- A deck that gets a **new commander stays the same deck** and keeps its games.
- Not tracked: land count, average mana value, card counts, theme, key cards, game plan, mana cost, type line. No AI prompt, no
  pasted deck lists.

Agreed with the mockup (2026-12-16)
- **Adding a deck** asks only for the commander; the owner is the user unless they tap "Someone else’s?". Scryfall suggests names while typing,
  and the short name fills itself in. Bracket, link and style are optional on the same page.
- **The same owner and commander** as an existing deck shows "You already have this deck" (or "Tobin already has this deck") with a button that opens
  it, to fill it in. That is how stray decks get completed. A quiet "Add anyway" below it allows a real second deck with that commander.
- **Decks without a style** are in one folded group at the end of the list, **"No style yet"**. It opens by itself when a search finds only such decks.
- **Entering the style:** a row for each archetype with − and + in steps of 5, "20 left", and a dot that moves on a small map (hollow until
  all 100 are given). It can be saved when nothing is left, or when all four are empty ("Leave the style empty"). **Holding − or + keeps counting:** one step
  when the finger goes down, then about six a second after half a second; it stops at 0 and 100, when the finger lifts or slides off, and only one finger counts at a time.
- **Search and filters:** one search field matches the short name, both commanders, the owner and the main style; every word must match. Beside it
  the filter button opens the filter window (et-45): Player, Style and Bracket, at most one of each, combined with each other and the search. A style
  finds decks where that style is the **largest share** (both on an exact tie), the same style the list shows. On the page only the chosen filters
  show, with "3 of 18" and the undo arrow; see "Filter window (et-45, built)". The map shows the same result. **Sort** (fb-9) in the same
  window: Name (the default), Newest, Most played.
- **A row in the list:** commander art, short name, "Owner · main style · B4", the record ("2 of 5", wins of games) and the style as a thin bar.
- **Deck page:** art, the full commander names, "Wren's deck · Bracket 4", "Change the deck" (only for whoever may) and "Deck list ↗"; then style (bar,
  numbers, small map), record (a percentage from 5 games on, before that "2 of 4") and its last games (fb-9; until then who else played it).

Left out: the history of who owned a deck. If the owner changes, old games show the new one.

### Built in step 6a

The deck list, on 2026-12-16. Tried in Chromium with a made-up group, also two rows of chips pressed with several fingers at once
(`e2e/atlas.spec.ts`).
- **Where:** `src/core/styles.ts` knows the four archetypes and the main style (`mainStyles`, `styleName`); `src/core/deck-list.ts` makes the
  list (`listDecks`), the player chips (`deckOwners`) and the search (`findDecks`), which the map in 6e uses too. A deck's record is its row in
  `deckRanking` in `src/core/ranking.ts`, the owner's games with it; the deck ranking in 7b uses the same function. The screen is
  `src/features/atlas/Atlas.svelte` with `DeckRow.svelte`; it reads `readDeckList` from `src/db/deck-list.ts`. The style colours are in `src/app.css`.
- **Player chips** are the players who own a deck in the list, by name, so no chip finds nothing. A deck of a player who was merged into
  another belongs to that one, in the row and under their chip.
- **The search** ignores case, accents and the kind of apostrophe ("jotun" finds "Jötun", and "praetors’" typed on an iPhone finds "Praetors'"),
  with the same rule as the duplicate checks (`src/core/names.ts`, a-4). A word is found inside one field, never across two.
- **"No style yet"** stays folded until it is tapped, also in a group where no deck has a style yet (Norman, 2026-12-16). It opens by itself
  only when a search or a chip finds only such decks, and folds again when that is cleared. So a first deck added without a style sits in the
  folded group.
- A deck its owner never played shows "No games" instead of a record, one played only in other modes than Free-for-all a dash. Leaving Atlas forgets the search and the chips.
- Not yet, for the later parts: List | Map and the map (6e), "+ Deck" (6c), the art (6f; a grey square until then). On a
  computer the list is one column until the map comes beside it. An empty group says "Decks added at the game table in Battlefield show up here."
  until 6c brings "Add the first deck".

### Built in step 6b

The deck page, on 2026-12-16. Tried in Chromium with a made-up group, also rows and Back pressed with several fingers at once
(`e2e/atlas.spec.ts`).
- **Where:** `src/core/deck-page.ts` (`deckPage`) gathers what the page shows; the record is the deck's row in `deckRanking`, and "Played by
  others" is `playedByOthers` in `src/core/ranking.ts`, a row per player in the ranking's order. `percent` there is the whole percentage that
  is shown and that places compare. The screen is `src/features/atlas/DeckPage.svelte`; it reads `readDeckPage` from `src/db/deck-list.ts`.
- **An inner screen:** a tap on a row opens the page over the list, which stays underneath with its search, chips and scroll place. The
  page's Back and Android's back button go back to the list; the next back goes home. `App.svelte` holds which deck is open (`openDeck`), so
  Chronicle can open a deck page through it later. Leaving Atlas closes the page.
- **"Change the deck"** is shown disabled to whoever may change the deck (`mayEdit`) until the form comes in 6c, so who may can already be
  checked on a phone. "Add the style" for a deck without one is left out until then. The small map's place is left out until 6d draws it.
- **Record:** the owner's Free-for-all games with the deck (the other modes have lines under "Other games"; Norman, 2026-12-25), from 5 games on as a percentage at a table of 4 with "2 of 5 games" below, before that "2 of 4".
  Without such games: "No games yet.", or "Wren hasn't played it yet." when others have.
- **A merged deck** opens as the deck it was merged into, with the games of both. **A deleted deck** keeps its page and its games, with
  "Deleted. Its games still count." and without "Change the deck". Neither is in the list; links from Chronicle can lead there.

### Built in step 6c

Adding, changing and deleting a deck, on 2026-12-16. Tried in Chromium with a made-up group, also "+ Deck", the bracket chips and "Add the
deck" pressed with several fingers at once (`e2e/deck-form.spec.ts`), and between two simulated phones over Wi-Fi (`e2e/wifi.spec.ts`) and in
the database (`src/db/deck-form.test.ts`).
- **Where:** the rules are `src/core/deck-form.ts`: `sameDeck` (the same owner and commander), `deckLink`, `deckValues` and `changes`. The
  database side is `src/db/deck-form.ts` (`readDeckForm`, `saveDeck`, `deleteDeck`). The screen is `src/features/atlas/DeckForm.svelte` with `deck-form.css`. The
  commander fields with Scryfall's suggestions are `src/ui/CommanderFields.svelte`, which Battlefield's new-deck form (`src/ui/NewDeck.svelte`)
  uses too; `NewDeck.svelte`, `CardSearch.svelte` and `scryfall.ts` moved from Battlefield to `src/ui` for that. `ui` may now use `core`.
- **An inner screen** above the list ("+ Deck", "Add the first deck") or above the deck's page ("Change the deck"). Its Back says "Cancel" or
  "Deck"; Android's back button does the same, without saving. `App.svelte` knows it is open (`editingDeck`). The form is a snapshot of
  the moment it opened.
- **Adding:** the commander field has the keyboard at once. The keyboard's Enter adds the deck too. Afterwards the list is shown with "Added
  Krenko" low on the screen for a moment; a new deck has no style yet, so it is in the folded group. Without a "Who are you?" answer the form asks
  whose deck it is from the start. "+ Someone new" adds a player as at the table, and refuses a name that is in the list.
- **The same deck:** the commander is compared without case, accents, kinds of apostrophe and extra spaces (so is a new player's name against the list); an owner who was merged into
  someone counts as that one, and deleted or merged decks don't count. Changing a deck never asks.
- **The short name** follows the commanders until it is typed in; changing a deck leaves it as it was. Emptied, the deck goes by its commander.
- **The link** gets `https://` in front when it was typed without; something that is no web address ("my deck") can't be saved. The browser's
  own check of web addresses is off, since it would refuse "moxfield.com/…".
- **Saving a change** stores only the fields that differ, so a field someone else changed meanwhile keeps their value. A new commander keeps the
  deck, its id and its games.
- **Delete** is at the end of "Change the deck" and asks first ("Its games still count."). It sets `deletedAt`; the list and the duplicate
  check leave the deck out, its page and games stay (see "Built in step 6b"). Afterwards the list is shown with "Deleted".
- The second commander's link is "+ Second commander" (since tx-1; at the table too), and Scryfall's suggestions are the
  list under the field as at the table, not the mockup's chips. They follow the game's rule for the first commander (a-4, 2026-12-16): a
  background for "Choose a Background", the Doctor and his companion for each other, Partner of a kind ("Partner—Survivors", "Partner—Friends
  forever") only that kind, plain Partner only plain Partner, and "Partner with" any commander, since the named card is typed (`src/ui/scryfall.ts`).
- The style came in 6d. A deck just added is the chosen one since 6e: outlined in the list, its card under the map.

### Built in step 6d

Entering the style and the small map, on 2026-12-16. Tried in Chromium with a made-up group, also with several fingers at once on the − and +
buttons (`e2e/deck-style.spec.ts`).
- **Where:** the rules for entering are in `src/core/styles.ts` (`stepShare`, `leftToGive`, `styleToSave`); the map's geometry is
  `src/core/style-map.ts` (corners, the cycle, `mapShares` with midrange as m/3, `pointOf`, the zones), which the big map in 6e uses too. A test
  checks that a dot lands where the old page put it. The screen is `src/features/atlas/DeckStyle.svelte`, the small map `StyleMap.svelte`.
- **Holding:** `HoldButton.svelte` and `press.ts` moved from Battlefield to `src/ui`. A HoldButton given a shared tracker (`oneFinger`) counts
  as the finger goes down and then every 150 ms after 450 ms, about six a second (`QUICK_HOLD` in `press.ts`; the table's life counts slower
  since 2026-12-16, `COUNT_HOLD`); while one finger is down on
  one of the eight buttons, the others count nothing. Sliding off, lifting, and the window losing focus stop it; at 0 and 100 the next step
  changes nothing and stops the count.
- **An inner screen** above the form, from the form's style row or from "Add the style" on the deck page (only for whoever may change the
  deck), which opens the form with the style on top. Its Back says "Deck"; Android's back button does the same: back to the form, without
  the style. "Use this style" puts it in the form, which saves it with Save or "Add the deck". `App.svelte` knows it is open (`stylingDeck`).
- **The style is saved as one** (`changes` compares all four shares), so a style changed on two phones is one of the two, never a mix.
- **A style from the old page** may have shares that aren't steps of 5, like 33. A step then stops at 0 or at what is left, so it can be
  smaller than 5; nothing is rounded.
- **The small map** shows the zones, the arrows of the cycle, the corner names, "Midrange" and "Tempo", and the dot: on the deck page under
  the numbers, and above the rows while entering, hollow until all 100 are given and missing while none are. "Clear" empties the
  rows.

## Triangle map

Agreed
- Dots from the start, no pictures inside the triangle. All dots look the same, since the position already shows the style.
- **Choosing a player** lights up their dots, with names, and fades the others.
- **Tapping** picks the nearest dot. When several are close to the finger, a small list offers them.
- **Phone:** the map has the full width, and the card of the chosen deck (commander, owner, style, link) appears below it.
- **Desktop:** the map and the deck list are side by side, with names beside the dots. Pointing at a deck in the list lights up its dot, and
  the other way round. A click shows the card.
- No zooming or moving the map. Decks without a style aren't on it; a line says how many.

Agreed with the mockup (2026-12-16)
- **"Close" is 24 pixels around the finger,** so a dot can be small and still easy to hit. Decks on exactly the same spot are one bigger dot with their
  number, and a tap opens the list.
- **A tap never moves the page** (Norman found the jumping irritating). On a phone, List and Map are two views of the same search; in the Map view the map
  takes the height that is left, so map and card fit above the tab bar together. The card is one row (art, name, commander unless it is the name (et-16), "Owner · Style · B4",
  "List ↗", the style bar; a tap on it opens the deck page). Its place is kept when nothing is chosen ("Tap a dot"), and if it would
  fall off the screen it stays just above the tab bar; "Tap a dot" stays in its place, so that on a short screen it doesn't lie over the
  triangle (et-17). "Which one?" has small rows.
- **Names on a phone:** none until a search or a chip filters the map, then only for the decks found, and for the chosen deck. On a computer every dot
  gets its name where it fits. Either way a name goes only where it covers no other name or dot; the chosen deck goes first, then found ones.
  With a filter on, a found deck's name may cover faded dots, the decks not found (Norman, 2026-12-16); never another name or a found dot.

### Built in step 6e

The triangle map, on 2026-12-16. Tried in Chromium with a made-up group at phone size, on a small phone (360 × 560) and on a computer, also
with several fingers at once on the map and the card (`e2e/deck-map.spec.ts`).
- **Where:** `src/core/deck-map.ts` has where the triangle lies in the map's box (`mapPlace`), the dots (`deckDots`, decks on the same spot
  as one), what a tap reaches (`decksNear`, 24 pixels) and what a mouse points at (`dotNear`), which dots get a name (`namedDots`) and where
  names go (`placeNames`), with tests. The screens are `src/features/atlas/DeckMap.svelte` (the map) and `MapCard.svelte` (the card and
  "Which one?"). What both maps draw under their dots, zones, arrows and corner names, is `MapGround.svelte`, which `StyleMap.svelte` uses
  too. `Atlas.svelte` holds the search, the view, the chosen deck and the one pointed at; the search and chips are `DeckSearch.svelte`, the
  list `DeckList.svelte`.
- **List | Map** beside the search on a phone; the view starts as List and, like the search, is forgotten when leaving Atlas. On a computer
  (900 pixels and wider) the map is on the left, staying in place while the list scrolls, and the switch is gone.
- **A tap** reaches every dot within 24 pixels: one deck is chosen; several decks, close together or on one spot, give "Which one?", by
  name; a tap on nothing clears the card (until 2026-12-18, see "Norman's phone test" below). Faded dots can be tapped too. Same spot means the same place on the map, so 40/10/0/50 and
  50/20/10/20 are one dot. The chosen deck stays chosen when the search changes; a deck no longer in the group leaves the hint.
- **A tap never moves the page:** the card's place has a fixed height whatever it shows, and "Which one?" grows upwards over the map
  (scrolling in itself when long). The line for decks without a style keeps its height when empty. In the Map view the map takes the height
  that is left, at least 250 pixels; on a smaller screen the page scrolls and the card's place stays just above the bottom edge.
- **Names:** the chosen deck first, then the one pointed at, then those found; on a computer then all others. A name goes right of its dot,
  else left, above or below, where it stays inside the map and covers no name and no dot. With a filter on, the name of a found deck may
  cover faded dots (Norman, 2026-12-16; `faded` in `placeNames`), so more of them find room; the chosen deck and the one pointed at count as
  found for this, so no name covers their dots. The name of a faded deck (on a computer) still covers no dot. Names are measured in the
  font they are drawn in and cut after 18 letters. "Midrange" and "Tempo" are left out where a dot, faded or not, or a name would be under
  them. Faded dots lie under the others and the names, and the chosen one on top. On a crowded map few names find room.
- **On a computer** pointing at a row lights its dot, and pointing near a dot (24 pixels) lights its row. A click on a row shows the card
  instead of opening the page; the card opens it, as on a phone.
- The art on the card and in "Which one?" is a grey square until 6f.

### Built in step 6f

Commander art in Atlas, on 2026-12-16. Tried in Chromium with Scryfall faked: online, offline, coming online later, a picture that can't
load, and several fingers at once on rows and the card with art (`e2e/atlas-art.spec.ts`).
- **The lookup** is `lookUpArt` in `src/ui/card-art.ts`, the one the tiles use (step 5g): the picture and the artist, kept in this phone's
  `localStorage`. Nothing of it is stored with a deck or shared. 6f first kept each commander's colour identity too, for stripes under the
  picture; Norman dropped the stripes on 2026-12-16, and the colours went with them. What a phone kept with colours still reads fine and isn't
  asked for again; the colours in it are ignored.
- **For a screen:** `deckArt` in `src/ui/deck-art.svelte.ts` looks up every deck of the list at once, in one request for up to 75
  commanders, again whenever the decks change (only names it doesn't have yet are asked for) and as soon as the phone is back online, so
  grey squares fill in without a reload. Atlas has one for the list, the map's card and "Which one?"; the deck page has its own, since a
  deleted deck isn't in the list. Atlas shows the art always: the "Commander art" switch and AMOLED mode are about the game table (confirmed
  by Norman, 2026-12-16).
- **The square** (`src/ui/CommanderArt.svelte`): the picture, cut to fill it, two partners side by side, half each as on the tiles. Plain grey
  (since et-34 the deck's style and letter, see below) until the picture is there: offline and never looked up, a name Scryfall doesn't know, or a picture that can't load, which is tried again
  when the phone comes back online. No colour stripes (Norman, 2026-12-16). A picture shows once it has loaded (a 0.4-second fade, none
  with Reduce motion). The picture catches no touches, so a long press never offers to save it and the row gets every tap.
- **The deck page** has the art as a banner (16:9, about 210 px high on a phone and at most 240 px; 128 px until fb-7, which cut
  some art into a thin strip, Norman) and under it, small, "Art by …, from Scryfall. ™ & © Wizards of the Coast", both artists with
  partners, as in the player's window at the table. Scryfall asks that artist and source can be found where the art crop is shown.
- **Opened from Chronicle** the deck's page comes in with Atlas's fade and doesn't slide in by itself as well (fb-7): sliding in too, it was
  transparent for its first frames and Atlas's list showed through, which Norman saw as the page opening, closing and opening again. From
  Atlas's own list it still slides in.
- **Test phones** (`phone()` in `e2e/phones.ts`) can't reach Scryfall unless a test answers for it, so the other Atlas tests never ask the
  real one.
- **The art line** (Norman, 2026-12-17, from [fan-content.md](fan-content.md)): the small art in the list and on the map's card has no
  artist, so "Art from Scryfall. ™ & © Wizards of the Coast" stands once at the foot of the list, after "Deleted decks", and under the map's
  card (`src/ui/ArtCredit.svelte`, also used by Chronicle). On a computer, where list and map sit side by side, both lines show. Artist names
  stay on the deck page.

### Built in 8a

Restoring a deleted deck and deleting one for good (part of step 8), on 2026-12-17, as Norman decided on 2026-12-16. Tried in Chromium with
the made-up group, also Restore, "Delete for good" and its question pressed with several fingers at once (`e2e/deleted-decks.spec.ts`). How it
is stored and merged is "Restoring and deleting for good" in [data-and-sync.md](data-and-sync.md#restoring-and-deleting-for-good).
- **"Deleted decks"** is a folded line at the end of the list, after "No style yet", with the number beside it, shown only when there is one.
  It holds the decks that are deleted but not for good, as rows like the others (picture, owner, style, bracket, record), by name. The search
  and the chips apply to it too, and it stays folded until tapped. With every deck deleted it is under "No decks yet". A tap on a row opens
  the deck's page, also on a computer, where list rows otherwise show the map's card: deleted decks aren't on the map. The rows are
  `deletedDecks` in `src/core/deck-list.ts`; the fold is `src/features/atlas/DeletedDecks.svelte`.
- **The deleted deck's page** keeps "Deleted. Its games still count." Below it, for whoever may change the deck (`mayRestore` in
  `src/core/deck-page.ts`), **Restore** as an ordinary button and, only on your own deck (`mayDeleteForGood`, et-49), **Delete for good** in
  red without a background, as the form's "Delete this deck" (`src/features/atlas/DeletedDeckActions.svelte`). On a guest's deck Restore
  stands alone, with "Only Isolde can permanently delete it." under it. Anyone else sees no buttons.
- **Restore** asks first (Norman, 2026-12-17; it first didn't), in the same kind of box as "Delete for good": "Restore this deck?" with
  **Restore** and **Cancel**. Then the page stays open as the deck now is, with "Change the deck", and "Restored" shows low on the screen
  for a moment. Back goes to the list, where the deck is in its place again.
- **Delete for good** asks first in a box on the page, as the form does: "Delete this deck for good?", "It can’t be restored. Its games still
  count." (the last sentence only if it has games), with "Delete for good" and "Keep it". Afterwards the list
  is shown with "Deleted for good". A deck deleted for good shows its page without buttons when reached from its games.

### Merging decks (et-30)

Norman, 2026-12-17, from `mockups/merge.html`; the rules are "Merging duplicates" in [data-and-sync.md](data-and-sync.md#merging-duplicates).
- **"Merge with another deck"** in "Change the deck", as a plain button above "Delete this deck": the two rare, final actions together, for
  whoever may change the deck. It opens a page (`src/ui/MergeFlow.svelte`): only the decks with the same commander, the same owner first; one
  that played in a game with it is greyed with "Played together · 3 Nov". A tap shows the two side by side, "Which one stays?" (the one with
  more games picked first), and "Merge these two decks?" with what happens, "This can’t be undone, on any phone.", the red "Merge for good" and
  "Keep both". Back goes one step back. Afterwards the deck's page shows the kept deck, with "Merged" low on the screen.
- **The notice** in Atlas: "Fenn has two decks with Yuriko, the Tiger’s Shadow." when two of someone's decks have the same commander and never
  played together, once per pair and phone (`src/ui/TwinNotice.svelte`, `src/ui/Merging.svelte`). Chronicle has the same for players.
- **A merged deck's page** changes the kept deck: the form follows the merge (screens-2).

### Polish, first round (et-34)

From the polish audit (et-23, P4 and P8), with Norman's "use good default decisions" (2026-12-18).
- **Without a picture** (offline, not looked up yet, a name Scryfall doesn't know, a picture that can't load) a deck's square in the list,
  on the map's card, in "Which one?" and in Chronicle's deck ranking shows the deck's style colours as a soft diagonal gradient (each
  colour in the middle of its share of the style bar, mixed 55 % with the tile's grey) and the deck's first letter; a deck without a style
  has the letter on the plain grey (`src/ui/CommanderArt.svelte`). The picture covers both once it has loaded. These are the style's
  colours from `src/app.css`, not the commander's colour identity that Norman dropped on 2026-12-16.
- **The deck's page** leaves the banner out while no picture can show, and the "Art by …" line with it; both come back when a picture loads.
- **No group yet:** Atlas shows the shared card (`src/ui/NoGroup.svelte`), not "No decks yet" with "Add the first deck", which had no group
  to add to. "No decks yet" is the same card (`src/ui/EmptyCard.svelte`).

### Polish, second round (et-36)

"Delete this deck?", "Restore this deck?", "Delete this deck for good?" and "Merge these two decks?" ask in the app's one look for questions
(`src/ui/Confirm.svelte`): the safe choice first as the focused main button, the action beside it; see "Questions" in
[ui-kit.md](ui-kit.md#questions). Restore's question has a line now: "It goes back into the lists."

### Polish extras (et-39)

From the polish audit (et-23, P10, P14), Norman's picks of 2026-12-18.
- **Chip rows that scroll** (P10): the player chips (and the style chips, where they don't fit) fade out over 28 px at the edge where the row
  goes on: at the end at first, at both edges in the middle, at the start once scrolled to the end; no fade where everything fits or on a
  computer, where the chips wrap (`src/ui/edge-fade.ts`, `edge-fade.css`; Chronicle's table sizes and years too). The cut chip reads as "more
  this way". (Gone with the chip rows in et-45: the filter window's chips wrap.)
- **Merging a deck** (P14): the heading uses the deck's short name, "Merge Yuriko", not "Merge Yuriko, the Tiger’s Shadow" for a deck without
  a short name: the name up to the comma (`firstNameOf`), as a new deck's short name starts.

### Norman's test, 2026-12-18 (et-40, built)

Norman's test notes and what was built from them, merged into one (the notes on their own are in git). All but the filter rework (et-45;
the chip rows and "3 of 18 decks · Clear" are as they were). Tried in Chromium with the made-up group, in CI's wide font.

New deck and Change the deck:
- **Whose deck** (`src/features/atlas/OwnerSwitch.svelte`) replaces "Someone else’s?" and the "Whose deck is it?" chips: right of the title
  the owner's name, then a 48 px square button with the switch icon (spoken "Whose deck is it?"); its list opens below it from its right
  edge: the players by name, the owner marked blue, then "+ Someone new". The same on Change the deck (only where the deck may be changed),
  which no longer opens with the chips. A tap beside the list, Escape and Back close it, the form stays; while it is open a clear layer lies
  under it, so a tap beside only closes it. A phone that hasn't said who it is shows a grey "Whose?"; Add then rings the button red, says
  "Pick an owner" under the title and opens the list. "+ Someone new" puts "Someone new" beside the title, then the name as it is typed,
  and opens the name field at the top of the form (above Commander), with "Already in the list" and "Pick Isolde" as before. Where title
  and owner don't fit one line (Chrome's zoom, a long name) the owner goes to the next line; a long name breaks rather than being cut. Also
  fixed: after "Pick Isolde" Add did nothing (the typed name still counted as a name in the list).
- **Labels:** "Short name" is "Deck name" (the stored field stays `label`); "Link to the deck list" is "Link".
- **Brackets 1 to 5 are circles,** 40 px in 48 px tap areas, 10 px apart (so the tap areas stay 2 px apart).
- **A description,** optional: a field "Description" below Link, two lines high, growing with its text (up to 40 % of the screen, then it scrolls; `src/ui/grow.ts`) up to 300 characters, trimmed when
  saved, empty kept as none. Empty, it shows a faint placeholder "optional" (fb-7). The deck's page shows it whole under the owner line, line breaks kept. Not in the list, the map, the card or
  the search. Shared with the group like the other fields: "A deck's description" in [data-and-sync.md](data-and-sync.md#sharing); after
  a merge the kept deck shows the other's while it has none. Norman, 2026-12-18: safe to build before the trial, only his phone has data,
  and an older version drops it at worst.
- Later, with the filter rework: rounder chips above the list (BACKLOG).

The style page:
- **One button at the end:** grey with "35 left" ("100 left"), not tappable, while points are left; the usual blue **"Set"** once all 100
  are given. "Leave the style empty" and the red/green "35 left" line under the map are gone.
- **Clear** is an undo-arrow button (spoken "Clear") beside the "?" at the end of the title's line, grey while all four are 0. It empties
  the rows and the form's style at once and the page stays open; Back then shows "Not set" in the form (the deck itself is saved with the
  form's Save). No separate remove button.

The map tab:
- **No "3 without style, not on the map"** (those decks stay in the list's folded group).
- **Instead of "Tap a dot",** before a tap, the card's place shows a greyed-out (55 %) example card: an empty art square, "Commander name"
  and "Owner · Style" (which break onto a second line rather than being cut at Chrome's zoom), so it shows what a tap brings.
- **"Which one?" is "Select"** over decks close together.
- **The deck count** sits right of "Atlas" on its line, 14 px and grey: "Atlas  18 decks", the total also while filtered; on a narrow
  screen "+ Deck" goes under them.
- **Filters:** Norman finds the chip rows bad; they should be more robust and scale to more players and kinds of filter. A mockup with 2 or 3
  designs comes first (`mockups/filters.html`); Norman picked **design A, a filter window** (et-45); chips round, one or two characters a
  circle (et-44, C4).

The deck page:
- **Change the deck is a pen** (spoken "Change the deck") at the right end of Back's line (Norman, 2026-12-18; it followed the name's
  last word before, which pushed it onto a line of its own after a long name), with a 48 px tap area, only for whoever may change the deck. The "Change the deck" button is
  gone; "Add the style" stays. The style card moved to `DeckPageStyle.svelte` (the page had grown past 300 lines).
- **The deck list is a blue link** at the end of the owner line: "Wren’s deck · Bracket 4 · Deck list ↗", which never breaks inside (the
  line wraps before it). A deleted deck has it there too instead of beside Restore.
- **The list in the installed app on Android** (2026-12-19, after the first game night): a tap opens it in a window of the app, so the app and
  the list can't be switched. A long press on the link › "Open in Brave browser" opens it in the browser as its own app (tried on the
  Fairphone). An `intent://` link doesn't help: Brave and Chrome keep an https intent that only browsers take in the same window (tried in a
  Brave tab; Chromium's `ExternalNavigationHandler`). No change, Norman decides.

The Atlas page:
- **"No style yet" is "Other"** (the folded group at the end of the list).
- **List and map switch only with the List/Map switch,** no swipe (Norman: a gesture would be lackluster). Changed on 2026-12-18: a
  swipe too, see "Norman's phone test, 2026-12-18 (fb-8)".
- **Clearing:** the × in the search field clears the text. "3 of 18 decks · Clear" under the filters goes; the count and a clear for the
  filters belong to the new filter UI (mockup first, see the map tab above), one pattern reused wherever there are filters (Chronicle's
  chips too). With no match the list says only **"No decks match"**, no button.
- **"+ Deck" and the other buttons:** the consistency audit (removed, in git at a8dfea2) came first; Norman's picks are the design
  kit (et-44, below).

Pages that scroll inside themselves (Norman on the FP6: "the content would fit, or barely, and then you are allowed to scroll, but
scrolling makes it worse, elements at the top and bottom vanish"):
- A page whose content fits, or nearly, **doesn't scroll**: the fields' labels 12 px above and 6 below, Merge and Delete 14 px below Save,
  less room above and below the page; the style page's map shrinks with the window's height (240 px wide from about 740 px high, 140 at
  640, at least 130), and its rows are 4 px lower.
- Where a page must scroll, **Back and the title** (with the owner, the "?" and Clear) **stay at the top** and the page's main button (Add
  the deck, Save, Set) **at the bottom**, above the way back, with a short fade above it; only what is between them scrolls. Since fb-7
  the form runs under the way back as the other pages do, with the way back's room at its end; before, it ended above it with an opaque
  84 px band that Norman saw as a big black bar round the orb. The deck's
  page, merging, Chronicle's pages (`src/features/chronicle/Page.svelte`) and Settings' pages (`src/features/settings/Page.svelte`) keep
  Back and the title at the top. **Not on a window lower than 440 px** (Chrome's 200 %, a phone held sideways): Back, a title on two lines,
  the owner and the button left about 70 px between them, so there the whole page scrolls as before (Norman to confirm).
- As home in et-27, the app itself never scrolls.
- **Measured** (CI's wide font, `e2e/page-scroll.spec.ts`; what a page scrolls by, 0 when it fits): New deck 0 at 412 x 915 (92 px to
  spare) and at 390 x 844 (21 to spare), 183 at 360 x 640; the style 0 at all three (18 to spare at 360 x 640); merging 0; Change the deck
  52, 123, 327 (Merge and Delete below Save, which stays); a deck's page with a description, no picture, 80, 151, 377 (its end runs under
  the way back). A page never scrolls by less than 40 px. Settings › About scrolls by 44 at 390 x 844 and the group's page by 29 at
  360 x 640 in that font: left as they are (the consistency audit, et-41, looks at Settings' layout), with Back and the title kept. Neither
  the app itself nor these pages scroll otherwise. `layoutProblems` (`e2e/fit.ts`) no longer counts what scrolls under a part that stays as
  overlapping it.

### Design kit (et-44, built)

Norman's picks of 2026-12-18 (`docs/ui-kit.md`), looks only. Tried in Chromium at 412x915, 412x840, 390x844, 360x640 and Chrome's 150 and
200 % (`e2e/kit.spec.ts`, `e2e/page-scroll.spec.ts`, `e2e/zoom.spec.ts`).
- **"+ Deck"** is a blue pill with its words, at the top right as before.
- **One top bar** (`TopBar.svelte`) on a deck's page, New deck, Change the deck, the style and merging: "‹ Back" and the title, the pen
  (deck's page), "?" and the undo arrow (style) and the owner switch (forms) at the right end of Back's line, the title between where it
  fits on one line, else on its own line under them (Norman, 2026-12-18; see docs/ui-kit.md). New deck
  and Change the deck say **"Cancel"**, as leaving drops what was typed (Change the deck said "Deck" before); the style says "Back" (its
  changes apply at Set or at once).
- **The search** is the kit's field, with its own × (an icon button, "Clear the search") instead of the browser's; List | Map the kit's
  switch; the player and style chips the kit's (40 px, round); "Clear" a blue link.
- **Folds:** "Other" and "Deleted decks" are `Fold.svelte`, with the number and a chevron at the end of the line (› closed, ⌄ open).
- **Buttons:** Add the deck, Save, Set, Open (duplicate) blue; Merge, Restore and "Add the style" grey; "Add anyway" quiet; Delete this deck
  and Delete for good dark red, filled. "Pick Isolde", "+ Second commander" and "Someone else’s?" are blue links.
- **The style page** is a little tighter (card padding 8, rows 5 px apart, the map smaller below 760 px), so that it still fits at 360 x 640
  with its title on two lines.

### Filter window (et-45, built)

Norman picked design A of `mockups/filters.html` on 2026-12-18. Tried in Chromium and WebKit at 393x727 and Chrome's 200 %, with 5 and 12
players, also the window's buttons and chips pressed with several fingers at once (`e2e/filters.spec.ts`, `e2e/atlas.spec.ts`).
- **The filter button** is the kit's list opener (a filled square with a filter icon, blue while the window is open) between the search and
  List | Map. The search's placeholder is "Search"; List | Map buttons are 58 px wide, so all three fit side by side down to 360 px.
- **The window** comes from the bottom, above the way back, with "Filter", the undo arrow (Clear, only while something is chosen) and ×
  at its top; then each kind under a grey head: **Player** (who owns a deck in the list, by name), **Style** (the four), **Bracket** (only
  the brackets the decks have, as circles, read out as "Bracket 4"; no heading where no deck has one). Chips wrap; with many players the
  kinds scroll between the heading and the main button. A tap applies at once; a second tap on the chosen chip lets go; another chip of the
  kind takes its place. The main button says what is found, **"Show 3 decks"**, and closes it; with nothing found it is grey, **"No decks
  match"**. Back, Escape and a tap beside it close it too.
- **On the page** only the chosen filters show, under the search: a blue chip with × for each ("Tobin", "Aggro", "Bracket 4"), which lets go
  of it, then "3 of 18" and the undo arrow, which lets go of all of them but not of the search. "3 of 18 decks · Clear" and the two chip
  rows are gone. A search alone shows no count; with no match the list says "No decks match". The × in the search clears only the text.
- **S1:** on a phone the title, the search and the chosen filters stay at the top while a long list scrolls (as Chronicle's head, not
  below 440 px high); 9 decks fit at 412 x 915 now that the chip rows are gone.
- **Decided while building:** a player or bracket no longer in the list (its last deck deleted) counts as not chosen (`activeFilter`).
  The button carries no badge with the number chosen (the chosen chips sit right under it).
- **How:** `src/ui/FilterButton.svelte` (button and window) and `src/ui/FilterChips.svelte` (the chosen ones on the page), shared with
  Chronicle, with the kinds as data (`src/ui/filters.ts`); Atlas's kinds in `DeckSearch.svelte`, the bracket in `findDecks`
  (`src/core/deck-list.ts`).

### Sorting, Record and Last games (fb-9, built)

Norman's decisions from his phone test, 2026-12-18. Tried in Chromium at 393x727 with a made-up group, also the last games and the record
pressed with several fingers at once (`e2e/filters.spec.ts`, `e2e/atlas.spec.ts`, `e2e/deck-games.spec.ts`).
- **Sort** is the last section of the filter window: **Name** (the default, as the list was), **Newest** and **Most played** (the owner's
  games, the row's record), on a tie by name. The default shows as chosen in the window, not on the page; another shows on the page as a
  blue chip ("Newest first", "Most played") with ×, and the undo arrow resets it with the filters. Kept while Atlas is open, as the filters.
  The list and the map's "found" order follow it; the count doesn't change.
- **Newest** goes by when the deck was added: decks have no such field, so it is the time of the edit that made it (`readAdded` in `src/db/deck-list.ts`),
  which stays through later changes, a new owner and a Fresh start. The day a deck from the old page was added isn't known: those tie, so they keep their
  order by name; decks added since come first. The same within Favourites.
- **Record** is a button when the deck has games: the card with a chevron (›) at its end, which opens Chronicle › Games with only this deck
  chosen (a blue chip). Back returns to the deck's page (see "Filters and sorting (fb-9, built)" in
  [chronicle-design.md](chronicle-design.md)). Without games it stays a plain card, "No games yet."
- **Last games** replaces "Played by others": the deck's **5** most recent games, whoever played it, draws too, newest first; each a row with
  who won ("Tobin won", or "Draw"), the evening's day ("Fri 11 Dec", with the year if not this one) and the table size ("4 players", "2 vs
  2"), and a chevron; a tap opens the game's page in Chronicle, whose Back returns here. Under them **"All games"** with how many, which
  opens Games as Record does. A deck without games has no such section.
- **How:** `lastGames` and `games` in `src/core/deck-page.ts` (from `nightsOf` with the deck as filter), `DeckLastGames.svelte`;
  `ChronicleScreens.openFromDeck` keeps the way back. `src/ui/when.ts` (the day) moved there from Chronicle, which Atlas may not import.

### Norman's phone test, 2026-12-18 (fb-8, built)

- **A swipe between List and Map,** both ways, as between Chronicle's views (`src/ui/swipe.ts`, moved there from Chronicle since both use
  it). The map takes only taps (no pan, no zoom), so a swipe may start anywhere, on the triangle too: a move of 10 px decides it, and the
  click after it is swallowed, so a swipe never picks a dot. Past either end it gives way a little and snaps back. Not on a computer.
- **The chosen deck stays** until its card's × (a kit icon button, 48 px, "Close") or leaving the map (the switch or a swipe to List); a tap
  beside the dots does nothing now. **Decided while building:** "Select" has the same × at its top, as nothing else would close it.
- **Your own decks** (whoever this phone belongs to, as Chronicle's own rows) have a thin ring, 2 px in the one blue, round their picture:
  in the list's rows (also "Deleted decks") and on the map's card and "Select" (`mine` in `ListedDeck`, `src/core/deck-list.ts`).
- **The top bar** keeps the pen at the end of Back's line, the name under it where it doesn't fit (see docs/ui-kit.md).
- Tested in `e2e/atlas-swipe.spec.ts` (the swipes in Chromium only) and `e2e/deck-map.spec.ts`. Atlas's title and "+ Deck" moved to
  `AtlasHead.svelte` to keep `Atlas.svelte` under 300 lines.

### Norman's iPhone test, 2026-12-21

- **The card under the map shows a deck that is on it.** A deck just added is chosen (so a styled one lights up), but one without a style has
  no dot, and on a phone its card showed under the map anyway; now the card says "Tap a dot" (`cardDeck` in `Atlas.svelte`). On a computer a
  click in the list beside the map still shows any deck's card. `e2e/deck-map.spec.ts`.
- **No pinch on an iPhone.** iOS ignores the page's `user-scalable=no`; two fingers (on the map, the list, Chronicle) made the page lift and
  drop back, after which the way back was drawn clipped and took no taps until the area opened again. The map takes `pan-y` like the list
  (it had `manipulation`, which allows pinch), and `src/main.ts` stops WebKit's pinch app-wide (gesture events, a touch `scale` other than 1;
  only where gesture events exist, so Chrome's scrolling is untouched). The way back also lets go when it loses its finger
  (`lostpointercapture`). Not testable in Chromium: Norman's iPhone is the test.

### Favourites (Norman's pick A, 2026-12-24)

The star on a deck's page marks it (blue and filled). Marked decks stand on top of the list under **Favourites**, the others under **All decks**, each in the chosen
order; search and filters work on both. Kept on this phone only (`favourites` in the preferences), so everyone has their own.

### Less text (tx-1)

Norman, 2026-12-17: less text; what needs explaining goes behind the one "?" (`src/ui/Help.svelte`, see "Less text" in
battlefield-design.md).
- **Help panel:** "About the style", beside "Style of …" when entering a style: 100 points in steps of 5, and what Aggro, Control, Combo and
  Midrange mean. It replaced the line "Share out 100 points, in steps of 5." and the small line under each archetype.
- **List and map:** no "The decks of your group" while there are none, and the empty Atlas lost its paragraph (the button stays); "No match.
  Clear search"; "2 without style, not on the map"; the map's card says "Tap a dot".
- **Deck page:** "Deleted. Its games still count."; "Nobody yet." under "Played by others" (gone with fb-9); Delete for good says "It can’t be restored." (plus
  "Its games still count." if it has games).
- **Form:** labels lost "(optional)" and "(shown in lists and at the table)"; "Someone else’s?" (as at the table), "Add anyway", "Not set",
  "Already in the list", "Not a web address", "Not saved. Try again."; "+ Second commander" and "None found" in the commander fields.
- **Form, what is missing** (et-16, Norman, 2026-12-17): Add and Save look normal and never dim for what is missing. A tap with something missing
  marks the empty field with a red ring and says under it "Name the commander", "Pick an owner" (a phone that hasn't said who it is) or "Type
  their name" (someone new), and goes to the first of these: a field gets the keyboard, the owners scroll into view. A link that isn't one and a
  name already in the list keep their lines and get the ring too. A save or delete that `edit` refuses because the deck has become someone else's
  meanwhile (its owner picked their name on another phone) says "Only Sorrel can change this deck now." without "Try again"; the same for
  Restore and Delete for good (`notSaved` in `src/db/deck-form.ts`).
- **Style:** "20 left" instead of "20 left to give", and "Clear" instead of "Clear all four".

### Geometry, taken over from the old page
- Aggro is the top corner, combo bottom left, control bottom right. They form a cycle: aggro beats control, control beats combo,
  combo beats aggro; arrows on the edges point that way. Midrange is the centre.
- A deck sits at the weighted centre of its style; a midrange share `m` pulls like `m/3` on each corner. With that folded in, `a`,
  `c` and `k` are the shares of aggro, control and combo.
- Zones are guides, not data:

| Zone | Where |
|---|---|
| Aggro, control, combo | where that share is the largest |
| Midrange | `max(a, c, k) <= 0.55`, a hexagon. Norman's decision of 2026-11-13 |
| Tempo | `a >= 0.3`, `c >= 0.3`, `k <= 0.15`, a band on the edge between aggro and control |

- Tempo lies over the others and midrange over the corners, without mixing colours.
- **Tempo is a zone, not an archetype.**

### Rulings for the style
- A burst of mana that leads to an early attack is aggro. Combo is a set of cards that wins on the spot.
- Slow Voltron is aggro: it attacks and kills players one at a time.
- Protection spells are reactive play, not control. They support midrange.
- Don't let everything drift to midrange; look at the spread before moving another deck there.
- An exact tie is a hybrid, and both archetypes are shown.
