# 6c. Adding and changing a deck

Part 6c of PLAN.md. Read [steps-6-and-7.md](steps-6-and-7.md) first.

Mockups: mockups/deck-edit.js ("+ Deck" and "Change the deck").
- Move first, without changing what they do: NewDeck.svelte, CardSearch.svelte and scryfall.ts from
  src/features/battlefield to src/ui, next to the picture lookup 5g-3 put there. Battlefield's start screen
  uses them from there; e2e/start.spec.ts and e2e/scryfall.spec.ts must keep passing. Commit the move on
  its own.
- The form: commander (Scryfall suggestions, free text offline), a second commander, short name that fills
  itself in (shortNameOf in src/core/deck-names.ts), bracket, link; the owner is you unless "+ A deck for
  someone else". Style is 6d: leave its place in the form.
- The same owner and commander as an existing deck: "You already have this deck" (or "Tobin already has
  this deck") with a button that opens it, and a quiet "It's a different deck, add it anyway".
- Changing: only when mayEdit allows. A new commander keeps the deck and its games. Delete sets deletedAt
  (data-and-sync.md); the deck's games still count.
- The deck reaches the other phones like everything else: test it with the simulated phones the other
  sharing tests use (src/db/test-phones.ts, e2e/wifi.spec.ts).
Report: how long adding a deck takes on a phone, in taps.
