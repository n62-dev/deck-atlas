# Atlas design

For step 6 of [the plan](../PLAN.md). **Agreed** comes from Norman (2026-12-15); **Proposed** waits for his answer. No mockups yet.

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
| Short name | filled in from the commander, can be changed |
| Style | aggro, control, combo, midrange; adds up to 100; may stay empty |
| Bracket | 1 to 5, optional |
| Link | to the list on Moxfield, Archidekt or similar, optional. Everything else about the deck is there |

- Colours, the picture and its artist come from Scryfall by themselves, later if the phone was offline. Every phone looks them up for itself; they
  aren't stored with the deck or shared. No uploads.
- **Only the owner can change a deck.** If they don't use the app, everyone can. On other decks there is no edit button, only whose deck it is.
- A deck that gets a **new commander stays the same deck** and keeps its games.
- Not tracked: land count, average mana value, card counts, theme, key cards, game plan, mana cost, type line. No AI prompt, no
  pasted deck lists.

Proposed
- Adding a deck with the same owner and commander opens the existing one, to fill it in. That is how stray decks get completed.
- Decks without a style are in one folded group at the end of the list, "No details yet".
- **Entering the style:** a row for each archetype with − and + in steps of 5, "20 left to give", and a dot that moves on a small
  map. It can be saved when nothing is left, or when all four are empty.
- **Search and filters:** search by name, player, archetype. The map uses the same ones.

Left out: the history of who owned a deck. If the owner changes, old games show the new one.

## Triangle map

Agreed
- Dots from the start, no pictures inside the triangle. All dots look the same, since the position already shows the style.
- **Choosing a player** lights up their dots, with names, and fades the others.
- **Tapping** picks the nearest dot. When several are close to the finger, a small list offers them.
- **Phone:** the map has the full width, and the card of the chosen deck (commander, owner, style, link) appears below it.
- **Desktop:** the map and the deck list are side by side, with names beside the dots. Pointing at a deck in the list lights up its dot, and
  the other way round. A click shows the card.
- No zooming or moving the map. Decks without a style aren't on it; a line says how many.

Proposed
- "Close" is 24 pixels around the finger, so a dot can be small and still easy to hit. Decks on exactly the same spot are one dot,
  and the list opens.
- Where names would overlap, the dot stays without one until it is chosen.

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
