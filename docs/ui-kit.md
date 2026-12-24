# The design kit

One look for everything outside the game table (et-44): Norman's picks C1 to C10 of the consistency audit, 2026-12-18 (removed; in git at a8dfea2).
New screens use these kinds and nothing else; a screen that needs a new kind adds it here first. The look is in `src/ui/kit.css` (global
classes), the top bar in `src/ui/TopBar.svelte` and the fold in `src/ui/Fold.svelte`. A component's own CSS only says where a kind sits
(margins, width), never how it looks.

The table, its windows, the start screen's tiles and sheets and the New game window keep their larger scale (54 px buttons, 20 px tiles,
orbs, the window's big squares) in the same colours.

## Colours

| Name | Value | For |
|---|---|---|
| `--color-bg` | #08090c (black in AMOLED mode) | the page |
| `--tile` | #212429 | cards, rows, fields and chips on the page |
| `--raised` | #31353b | grey buttons; fields and chips on a card or window |
| `--line` | #3a3e45 | lines between rows |
| `--text` | #f1f2f4 | text |
| `--soft` | #a3a8b0 | quiet text, heads, icons |
| `--strong` | #86d0ee | **the one blue** (C10): the main button, chosen chips, links, Back, focus rings |
| `--on-strong` | #0b1b22 | text on blue, never black or white |
| red | #b4231f, white text | **red is always filled** (C6, Norman's pick) |
| `--portal` | #7fd0f0 | only home's portals and orbs |

## Corners (C9)

14 for buttons, fields, rows and word chips (Norman, 2026-12-18); 18 for cards, windows and every "Are you sure?"; fully round for pills;
a circle for icon buttons, circle chips and orbs.

## The kinds

| Kind | Class | Measures | Where |
|---|---|---|---|
| Button | `kit-button` | filled `--raised`, 48 px high, corners 14, 15 px 600, padding 0 18 | Merge, Restore, Add the style, Settings' buttons (Invite the others, Show the key, Send a file …), Close |
| Main button | `kit-button primary` | `--strong`, `--on-strong`, 700; one per screen | Add the deck, Save, Set, Join, Next, Start, Open Settings, the safe choice of a question, Update |
| Quiet | `kit-button quiet` | no fill, a 1.5 px ring in `--raised`, `--soft` text (et-39's look) | Cancel beside Save, Add anyway, Back in a step-by-step form; at the end of a game "Change result" and Close as pills |
| Red | `kit-button red` | filled #b4231f, white | Delete this deck, Delete for good, Leave the group; Delete, Discard, Leave, Merge for good in a question |
| Add | `kit-button primary add` | a worded pill in blue at a tab's top right (C2) | "+ Deck" (Atlas), "+ Group" (Settings); empty cards keep their worded main button ("Add the first deck") |
| Link | `kit-link` | no fill, `--strong`, 15 px 600, 48 px to tap | inline adds "+ Second commander", "+ New alias", "Someone else’s?", "Pick Isolde", Chronicle's "Add" and "Change", Clear |
| Icon button | `kit-icon` | 48 px circle, no fill, 20 px icon in `--soft`, `--raised` while pressed (C7) | "?" (`Help.svelte`; a server's icon with its dot on the group's page opens the same panel), pens, Clear (undo), the commander's and the search's × |
| List opener | `kit-square` | 48 px square, corners 14, `--tile`, blue while its list is open | the owner switch on New deck (et-40); the filter button (et-45) |
| Chip | `kit-chip` | drawn 40 px, corners 14, 15 px 600, `--soft` on `--tile` (`--raised` on a card); chosen `--strong`; a 48 px tap area through a clear border; off: 38 % | filters, the winning move's type, Settings' choices, who won at the end of a game |
| Circle chip | `kit-chip circle` | a 40 × 40 circle for a value of one or two characters | brackets 1 to 5, Settings' Players 3 to 6, the filter window's brackets and table sizes |
| Chosen filter | `kit-chip chosen` | a blue chip (corners 14) with its name and an 18 px × at the end; a tap lets go of it | the chosen filters on Atlas's and Chronicle's pages (et-45) |
| Switch | `kit-switch` | track `--tile`, 3 px, corners 14; segments 44 px, corners 11, 14 px 600; chosen `--raised` (C5) | only to change what a page shows: List \| Map, Players \| Decks \| Games. Picking a value is chips |
| Field | `kit-field` | 48 px, corners 14, no border, `--tile` (`--raised` on a card), 16 px, a 2 px blue ring while typing, a red ring when `aria-invalid` (C8); a text box grows with its text up to 40 % of the screen (`src/ui/grow.ts`) | every text field, also at the start screen and the end of a game |
| Short field | `kit-field short` | drawn 40 px among chips, corners 14, number centred; a 48 px tap area through a clear border | Settings › Battlefield's Starting life |
| Section head | `kit-head` | 14 px, `--soft`, 600 (C9) | Settings' sections; Atlas's and Chronicle's pages have the same in their own h3 |
| Step label | `step-label` | 12 px, 800, `--strong`, uppercase, letter-spacing 0.12em, above the step's button or status (see "Step label" below) | joining a group, on both phones |
| Toast | `Message.svelte` | a short line low on the screen above the way back, `--raised`, corners 14, 15 px 600, gone after 2.6 s, nothing to tap | "Saved" in Atlas; "Tobin was added" in Settings (`added.ts`), with `fixed` where the page is a whole screen |

**News** (`NewsLines.svelte`): a list of what changed. A line is 15 px 600, at most 8 words, no full stop; under it, where to find it, 13 px
`--soft` ("Settings › Battlefield"). Admin lines stand last under a section head "For the admin", on the admin's device only. At most 4 lines
and 3 for the admin. Used in the window "What’s new" (the question card with one main button, OK; once per phone, on home only) and on
Settings › About › What’s new. An entry (`src/core/whats-new.ts`) only for what people at the table notice, never for fixes.

The members screens (M6b, `src/features/settings/members.css`) add a few small kinds, built from the same colours; they are used only there:

| Kind | Class | Measures | Where |
|---|---|---|---|
| Card with rows | `adm-card`, `adm-row` | `--tile`, corners 18, padding 14; a row 48 px high with a line under it, its name in 600 and a 13 px `--soft` line under that, a button at the end | the admin panel's devices, passkeys, waiting edits, deleted games; the security keys added at the start |
| Steps of the guide | `GuideSteps.svelte` | the card with rows; before each step its number, 700 in `--strong`, 1rem wide; none where the rows are one or the other; a step at most 6 words, one short line under it | the admin's guide (Admin › Guide), the recovery page on a member's phone |
| Red line | `red-line` | filled #b4231f, white 15 px 700, corners 14, the blue main button right under it | "Admin actions: no passkey" |
| Progress bars | `steps` | one 4 px bar for each step, `--strong` where reached | starting a group |
| Recovery code | `code-groups` | `--tile`, corners 18, 20 px monospace 700, groups of four | the recovery code, shown once (`RecoveryCode.svelte`) |
| Corner button (table) | `.bonus` in `table.css` | 44 px high, corners 14, 13 px 700, in a tile's top corner, 38 px where the slim bar's orbs are; `--raised`, or `--strong` for what is on now | scry and mana; "Can't lose", a blue square with only the shield (spoken "Can't lose"); "Still in", grey, a word or its symbol (Norman, 2026-12-24) |

A card or window sets `--kit-fill: var(--raised)`, so that its fields and chips stand out from it (`confirm.css`, Chronicle's notes).

## Step label

A flow across two phones where each person needs to know whose turn it is: joining a group (`Step.svelte`, used by `Pairing.svelte`, `AddDevice.svelte`). Each phone counts its own steps from 1; the numbers are not shared between phones.

- **Look**: a small line directly above the step's main element, "STEP 1": `--strong`, 12 px, 800, letter-spacing 0.12em, uppercase, about 6 px above the element. The button under it has only its plain label ("Scan", "Next"); there is no badge or number inside it.
- **Main element**: a main button, or a status box the person waits for (a wait is a step too: "Waiting for the new device…" has its label). A screen reader reads "Step 1" and then the button or status.
- **Use** only for the actions and waits the person must do or watch, in order. Not on end screens, Cancel, Back, "Join by text" or text mode (no labels there), and not for the steps of starting a group (those are the `steps` bars).

## Top bar (C3)

`TopBar.svelte` on every inner page outside the table: "‹ Back" in blue on the left; the icons (`icons`: pen, "?", undo), then the
owner (`end`), always together at the right end of Back's line (Norman, 2026-12-18). The title, 20 px 700, sits between them where it
fits on one line, else on a line of its own under them, where it may wrap (a long deck name, Chrome's zoom); nothing lands between the
icons. Spoken: Back, the title, the icons. Icons at the end reach 10 px into the page's padding, as Back does on the left. Back says **"Cancel"** only where leaving
drops what was typed (New deck, Change the deck); everywhere else "Back", also in Settings. Where a page scrolls the bar stays at the top
(sticky, on windows at least 440 px high). `backDisabled` greys Back (the kit's off look, 38 %, `disabled`) while leaving would do harm: Add a device and Add a server while the add runs (the page's `onBack` keeps its own guard for Android's back and the way back). `--page-pad` (18 px) is
the page's side padding it reaches over, `--top-bar-top` (12 px) the room above Back, `--top-bar-gap` (8 px) the room below.

Used by: a deck's page, New deck and Change the deck, the style, merging, Chronicle's pages (a game, a player) and every Settings page. The start screen has none (et-44 gave it one, Norman took it back: its
type box goes to the New game window). The running game's table has none either: its menu orb is the way out.

## Folds

What opens in place shows **›** while closed and **⌄** while open, at the end of its line: `Fold.svelte` for "Other" in Atlas and
Chronicle and "Deleted decks"; Chronicle's nights and About's Licence do the same.

## Questions

Every confirmation (`Confirm.svelte`, `confirm.css`): a card with corners 18, the title, a line, then two buttons side by side: the safe
choice as the main button with the focus, then the action, grey, or red where it loses something or can't be undone.

## Texts

Less is more (Norman, 2026-12-19):

- Titles, buttons and sheet headings: as few words as possible and no "?". "Pick a player", "Clear seat", "Discard game", "Merge",
  "Winner", not "Who sits here?" or "Discard this game?". The one exception is the draw button's "first?".
- Help panels (the "?"): one to three short lines of keywords, only what helps; no list of every caveat, no asides.
- Placeholders: a word or an example ("Note", "Moxfield, Archidekt …"); "…" only there and while something loads ("Saving…").
- An action that changes a choice reads in blue (Change deck), one that removes reads in red (Clear seat, Clear table, K.O.); the rest
  stays grey, so they don't blend.

## Pages that scroll

A page that fits, or nearly (less than 40 px over), doesn't scroll: it is tightened. One that must scroll keeps the top bar at the top and
its main button at the bottom; on a window lower than 440 px (Chrome's 200 %, a phone held sideways) all of it scrolls
(`e2e/page-scroll.spec.ts` and `e2e/scroll-leftovers.spec.ts`, at 412 x 915, 412 x 840, 390 x 844 and 360 x 640 in CI’s wider font). See "Every page that scrolls inside
itself" in docs/atlas-design.md.

The audit's leftovers (et-44): the map and its card (S2) fit at 360 x 640, the map at least 160 px there; Chronicle's title, count and
switch stay at the top over a long ranking (S8); a game's page (S10) fits down to 390 x 844, "Change" and "Add" at the end of the text's
line; its note (S11), a player (S12), the group's page with the key (S13), Planechase and About (S14) keep their top bar; the group's page
fits at 360 x 640 (sections a little closer below 700 px high); the start screen's deck sheet (S16) fits with three decks. S1 came with the
filters (et-45): the chip rows went, and Atlas's title, search and chosen filters stay at the top of a long list.

## Filters

One filter window for Atlas and Chronicle (et-45, `src/ui/FilterButton.svelte`, `FilterChips.svelte`, `filters.ts`): the list opener
beside the search or the switch opens a window from the bottom (corners 18, `--tile`, chips `--raised`) with a section head and chips per
kind, the undo arrow and × at its top and the main button "Show 3 decks" at its foot. On the page only the chosen filters, then "3 of 18"
and the undo arrow. A new kind is one entry in the list of kinds. A kind may take several values (`many`, Chronicle's Table size), and
**Sort** is a kind too (`sort`, fb-9): its default order shows as chosen in the window only, another as a chosen chip on the page.
