# Fan content: what Wizards and Scryfall ask of Deck Atlas

A draft for step 8 ("the unofficial fan content notice") in [PLAN.md](../PLAN.md). Read on 2026-12-17.

**Built on 2026-12-17 (fb-5)**, as Norman answered the open points below with the recommendations: the notice, unchanged, in Settings →
About under "Notice", after the credits (since et-20) and in the README's "Credits"; the line "Art from Scryfall. ™ & © Wizards of the Coast" at the foot of Atlas's list,
under the map's card and under Chronicle's deck standings; the tile's dark layer and "planeswalker" in joke lines stay. Point 6 (reading
Scryfall's pages) is still Norman's.

## Sources

- **Wizards of the Coast, Fan Content Policy**: <https://company.wizards.com/en/legal/fancontentpolicy>, "Last Updated: November 15,
  2017". Read on 2026-12-17.
- **Scryfall, API documentation** ("Use of Scryfall Data and Images"): <https://scryfall.com/docs/api>, and the image guidelines at
  <https://scryfall.com/docs/api/images>. Scryfall refused the automated reading on 2026-12-17 (HTTP 403), so the Scryfall points below
  come from [game-modes-research.md](game-modes-research.md#scryfalls-terms-api-docs), checked on 2026-12-16, and a search snippet of the
  same page. Norman should read both Scryfall pages once himself before step 8.

## What the Fan Content Policy asks

- **The notice.** "Please include a note with your Fan Content explaining that:" it is "[Title of your Fan Content] is unofficial Fan
  Content permitted under the Fan Content Policy", "Not approved/endorsed by Wizards", and "Portions of the materials used are property of
  Wizards of the Coast. ©Wizards of the Coast LLC." No fixed place is named, only "with your Fan Content".
- **No endorsement.** "Make it clear that your Fan Content is not endorsed or sponsored by Wizards."
- **Free.** "Your Fan Content must be free for others (including Wizards) to view, access, share, and use". No payment, survey, download,
  subscription or email sign-up to get to it. Donations, ads and sponsors are allowed if they don't stand in the way of access. Selling or
  licensing it for money is not.
- **What may be used.** Wizards' IP in general (cards, art, characters, names), with limits. Not without written permission: "game
  mechanics", "logos, or trademarks". Legal notices, logos and trademarks already inside Wizards' material must not be removed. Copying
  rules or books word for word, or proxy cards, is not fan content.
- **Logos.** The page shows logos that may not be used, as pictures: the Magic: The Gathering and MTG Arena logos (old and new), the
  planeswalker symbol, the mana symbols, the guild symbols, and D&D, Duel Masters and other logos. A logo missing from the list is still
  Wizards'.
- **"Magic" in the name.** The policy has no rule about titles. The name of the game is a trademark, so PLAN.md's rule (keep "Magic" out of
  the name and the texts around it) is the safe side, not a requirement spelled out in the policy.
- **Apps.** The policy names "websites" among its examples and doesn't mention apps or software. A web app is the closest case.
- Wizards may "stop or restrict your use of Wizards' IP at any time", "for any reason or no reason".

## What Scryfall asks

- Its data and images are free "for the primary purpose of creating additional Magic software", under Wizards' Fan Content Policy.
- No paywall on Scryfall data. No repackaging or proxying: "Your software must create additional value for end-users."
- Images: "Do not cover, crop, or clip off the copyright or artist name on card images." No distorting, stretching, blurring, sharpening,
  desaturating, colour-shifting or watermarking. With the art crop, which has no artist line, the artist and Wizards' copyright must be
  shown elsewhere where the picture is.
- No Scryfall logo and no hint that Scryfall endorses the app. A credit to Scryfall itself is not asked for, as far as the 2026-12-16
  notes go; the app gives one anyway.

## What Deck Atlas does today

Fits:
- **The name** is "Deck Atlas" (`index.html`, `public/manifest.webmanifest`). No "Magic" or "MTG" anywhere in the app's texts.
- **Free and open.** No paywall, no ads, no accounts, no sign-up. The code is MIT (`LICENSE`), so anyone may use it, Wizards included.
- **No logos or symbols.** No mana symbols, set symbols, planeswalker or guild symbols, no symbol font. The app icon (`public/icons/icon.svg`)
  is our own triangle with four dots. Colour identity was dropped from Atlas on 2026-12-16 (atlas-design.md, step 6f).
- **Card art** is Scryfall's art crop (`src/ui/card-art.ts`, `src/ui/scryfall.ts`), fetched at run time and never committed. Card names
  come from Scryfall's search. No card data is in the repository.
- **Artist credit** where the art is large: the deck page (`src/features/atlas/DeckPage.svelte`) and the player's window
  (`src/features/battlefield/PlayerWindow.svelte`) say "Art by …, from Scryfall. ™ & © Wizards of the Coast". The game tile has a short
  "Art by …" (`src/features/battlefield/Tile.svelte`).
- **Credits in Settings** (`src/features/settings/Settings.svelte`): forty-life, "Card data and art: Scryfall", qr. README has the same.
  Since et-22 the list is `src/ui/credits.ts` (Settings › About, and the credits that roll after ten taps on "Deck Atlas" at home), with
  **the title's font**: STIX Two Math by The STIX Fonts Project Authors, SIL Open Font License 1.1 (Philosopher Bold until 2026-12-18),
  self-hosted as `public/fonts/stix-two-math-latin-400.woff`, cut down from Fontsource's file to Latin letters and punctuation with
  pyftsubset: a modified version, which the OFL allows under the same licence, and under its own name, as STIX has no Reserved Font
  Name. Its licence text, with a line saying what was changed, is beside it (`public/fonts/stix-two-math-OFL.txt`). Not a Wizards font
  and not like one.

Might not fit:
1. **No fan content notice** anywhere yet (the step 8 item).
2. **Small art without a credit.** The Atlas list (`DeckRow.svelte`), the map's card (`MapCard.svelte`) and Chronicle's standings
   (`RankRow.svelte`) show the art crop as a small square with no artist and no copyright on that screen. Scryfall wants both where the
   art crop is shown.
3. **The tile's credit is short.** "Art by …" without "™ & © Wizards of the Coast"; the full line is one tap away, in the player's window.
   Probably fine, but not literally "where the picture is".
4. **The tile darkens the art.** `table.css` lays a black layer (`#0009`) over the picture so life and name stay readable. The image
   itself is untouched, but a strict reading of "colour-shift" could count it. The art is also cut further to fill the square or tile
   (`object-fit: cover`); the art crop has no artist line to cut off, so that seems fine.
5. **Game words.** The turn order balance says "scry 1" and "1 mana", and a gravestone line says "planeswalker"
   (`src/features/battlefield/gravestone.ts`; the lines are placeholders). These are words, not logos or a new game with Wizards'
   mechanics, so the risk is low. "Planeswalker" is a Wizards trademark, though.
6. **Planechase** (built in et-29, 2026-12-18): see "Planechase's cards" below. Fits, as far as these notes go.

## Planechase's cards (et-29)

- **Data from Scryfall at run time.** The plane and phenomenon cards come from one Scryfall search, kept on the phone that asked (its
  `localStorage`), never committed, never shared or synced (`src/ui/plane-cards.ts`). Their pictures are kept on that phone in a cache of
  its own, once seen or with Settings' Download planes (`src/ui/plane-pictures.ts`). Tests answer with made-up cards and never reach
  Scryfall. That is the use Scryfall encourages (keep what you download) and not republishing.
- **The text** is Wizards' Oracle text as Scryfall gives it, shown in the app's own style. Its symbols are **not** Wizards' symbols: mana
  shows as grey letter tokens ("R", "2"), {CHAOS} as our own burst, and the die's planeswalk face and the Planeswalk button use the app's
  own Planechase planet, never the planeswalker symbol. The word "Planeswalk" is the rules' word for the action, used as a word.
- **The picture** ("Read the card") is Scryfall's `normal` image of the whole card, artist line and copyright included, uncut and
  undistorted: only turned a quarter so the landscape card reads upright, and scaled to the window as a whole. Burn-in protection shows no
  picture at all.
- **Credit** where it shows: "Art by …, from Scryfall. ™ & © Wizards of the Coast" under the picture, "From Scryfall. ™ & © Wizards of
  the Coast" under the text, and "Card text and pictures: Scryfall. ™ & © Wizards of the Coast." on Settings › Battlefield › Planechase.
- **Doctor Who** cards are also BBC's property (the copyright line on the card says so); they are off unless switched on, and the picture
  keeps that line.

## Proposed notice

The required wording, with only the title filled in:

> Deck Atlas is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials
> used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

"Fan Content Policy" links to the policy page. Nothing else is changed: the policy gives the wording and allows no other.

**Where it shows:**
- **Settings, under "Credits"**: a short "About" paragraph with the notice, right after the existing credits line. One place, reachable
  from every screen, no new screen. The Scryfall credit stays as it is.
- **README**: yes, the same text in its "Credits" section. The repository is public and is also "with the fan content". One added line there
  can also say that card names and art belong to Wizards and are not covered by the MIT licence.
- `LICENSE` needs no change: it covers our code, and no card data or art is in the repository.

## Open points for Norman

1. **The wording**: take the policy's text as above, unchanged? *Recommendation:* yes.
2. **Where**: Settings → Credits, and the README? *Recommendation:* both; not on the start screen.
3. **Small art in lists** (point 2 above): add one small line "Art from Scryfall. ™ & © Wizards of the Coast" under the Atlas list and
   the standings, or accept the credit on the deck page only? *Recommendation:* one line at the foot of each list, artist names on the deck
   page as today.
4. **The tile's dark layer** (point 4): keep it as it is? *Recommendation:* keep; it is a layer for readability, not a change to the image.
5. **"Planeswalker" in the gravestone lines**: keep it when Norman writes the real lines? *Recommendation:* fine as a word in a joke; avoid
   it in names or headings.
6. **Read Scryfall's pages once**: confirm the image rules above, since they could not be read automatically today.
