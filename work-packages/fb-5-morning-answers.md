# Norman's morning answers (2026-12-17)

Small changes from Norman's answers after the night. Each one is decided; build exactly this.

1. **Fan content notice.** Wizards' required wording, unchanged, from [docs/fan-content.md](../docs/fan-content.md) ("Proposed notice"):
   in Settings → Credits as a short "About" paragraph after the current credits, "Fan Content Policy" linking to the policy page, and
   in the README's "Credits" section with the line that card names and art belong to Wizards and aren't covered by the MIT licence.
   LICENSE stays as it is.
2. **Art credit line.** Once at the foot of the Atlas list, under the map's card, and at the foot of Chronicle's standings:
   "Art from Scryfall. ™ & © Wizards of the Coast". Artist names stay on the deck page. Keep the dark layer on the table's tile art and
   "planeswalker" in joke lines (never in names or headings): both decided, no change.
3. **Type orbs fly back.** When the new-game window closes (the way back), the game-type orbs go back into the device the way they came
   out. Nothing moves with Reduce motion. Taps still work as before; e2e tests measure only once things rest (`settled(page)`).
4. **Restore asks first.** On a deleted deck's page, Restore asks in the same kind of inline box as "Delete for good":
   "Restore this deck?" with **Restore** and **Cancel**.
5. **Planechase stays as set on the start screen.** If Planechase is on when the game starts, it stays on for the whole game; the table
   can't switch it any more. Remove the switch from the table's Planechase orb. Until the Planechase window is designed (Norman first
   checks what it should hold: the current plane card drawn at random from the deck, turning it so the other side can read it, rerolling,
   maybe more), the orb is dimmed like dice and mana and says "Planes come later." when Planechase is on; when it is off, the orb is
   dimmed and says "Planechase is off for this game.". Correct "Planechase is a switch" in `docs/battlefield-design.md`.

Write what you decide while building into the docs (`docs/battlefield-design.md`, `docs/atlas-design.md`, `docs/chronicle-design.md`).
Keep `src/ui/press.test.ts`, `e2e/touch.spec.ts`, table fit and AMOLED tests passing; e2e specs that open phones import `test` from
`./phones.js`. Don't make `src/ui/Home.svelte` (343 lines), `src/App.svelte` (311) or `src/features/atlas/Atlas.svelte` (308) longer:
the next package splits them.

Done when all five are built with tests, `npm test`, `npm run check`, `npm run build` and the whole Chromium e2e suite pass. Tick
nothing in PLAN.md except the fan content notice in step 8's line, if the notice is in; mark row 17 done in `README.md` and delete this
file in the same commit.
