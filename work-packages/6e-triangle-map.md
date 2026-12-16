# 6e. Triangle map

Part 6e of PLAN.md. Read [steps-6-and-7.md](steps-6-and-7.md) first.

Mockups: mockups/deck-map.js, the Map view of decks.js; read "Triangle map" in atlas-design.md whole.
- Phone: List and Map are two views of the same search and chips (the matching from 6a). The map takes
  the height that is left; below it the one-row card of the chosen deck, which keeps its place when nothing
  is chosen and stays just above the bottom edge if it would fall off. A tap on the card opens the deck page.
- A tap picks the nearest dot within 24 pixels; several close ones give "Which one?" with small rows. Decks
  on exactly the same spot are one bigger dot with their number. A line says how many decks have no style.
- Names: on a phone only for found decks once something filters, and the chosen deck; on a computer every
  dot where it fits. A name never covers another name or a dot; the chosen deck goes first.
- Computer: map and list side by side; pointing at a deck in one lights it in the other; a click shows the card.
- No zooming or moving. A tap never moves the page: test that the scroll position doesn't change.
- How the decision of where names go is made is a plain function with tests.
