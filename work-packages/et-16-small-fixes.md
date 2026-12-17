# et-16: small fixes from the emulator test

Emulator test 2026-12-17 (findings in `~/Documents/source99/deck-atlas-tests/2026-12-17/findings/`, checked in `verified-v2.md`; read
only). Each is small; one commit for all, or one per item if that is clearer. Norman decided each on 2026-12-17.

1. **Clear table only empties the seats** (tally design note 1, reproduced): on the start screen "Clear table" also resets the type and
   player count to Settings' defaults. **Norman: only empty the seats;** keep the chosen type, player count, starting life and
   Planechase. et-9 (`e2e/settings.spec.ts`) has a test that expects Clear table to take Settings' defaults: change it to the new rule.
   An empty table that nobody changed still follows Settings (et-9's `$effect`), and a new start screen after a game too.
2. **"Add the deck" says what's missing** (atlas-4, reproduced): the button is dimmed until owner and commander are filled, with no
   word why. **Norman: the button looks normal; a tap with something missing marks the empty field and says what is missing** (e.g.
   "Pick an owner", "Name the commander"), and focuses or scrolls to it (`intoView` in `src/ui/focus.ts`). The same for "Save" when
   changing a deck, if it is dimmed the same way.
3. **A draw's list line names only who drew** (Chronicle design note, reproduced): the games list says "Draw, Wren, Tobin and Fenn"
   (everyone at the table), the game's page "between Tobin and Fenn". **Norman: only who drew**, as on the page.
4. **The map card shows the name once** (atlas-5, reproduced): when the deck's name equals the commander, the card's first and second
   line are the same. **Norman: show it once** (owner and style still show).
5. **"No internet" when offline** (share-2): in airplane mode Settings says "No other phone found yet." like when nobody is around,
   but finding each other needs the internet. **Norman: say "No internet"** while the phone reports it is offline
   (`navigator.onLine` and the `online`/`offline` events), back to the usual line by itself. Update the line in `docs/data-and-sync.md`
   that says the app can't tell (it still can't tell a failure from nobody there when online).
6. **A refused owner save says why** (share-1, S3): when a deck became someone else's while its form was open, Save shows "Not saved.
   Try again." and fails every time; `edit` throws "Only the owner can change this." Show that it can no longer be changed here (e.g.
   "Only <owner> can change this deck now.") with no "Try again"; nothing else changes. Check the other forms that save through `edit`.
7. **The file picker doesn't ask for the camera** (data-2): `<input type="file">` in `src/features/settings/ShareFile.svelte` has no
   `accept`, so Chrome on Android first asks for the camera. Add an `accept` that still lets the picker show the app's own files (the
   extension the app saves with, and its MIME type); say what you chose and why it still opens the app's saved files.

- Tests: unit or e2e per item, where it can be tested (5 by emulating offline in Playwright, `context.setOffline`). Keep
  `e2e/touch.spec.ts` passing. Doc lines where these screens are described (check `git status` first).
- Done: npm test, check, build, Chromium e2e; row 40 marked done in `README.md`.
- Phone checks for Norman: Clear table keeps Duel/6 players; "+ Deck", tap Add with nothing filled: it says what is missing; a draw
  in Chronicle's list names only who drew; the map card of "Zurgo Bellstriker" shows the name once; airplane mode: Settings says
  "No internet"; "Open a file" opens the picker without asking for the camera (on a phone that never answered it).
