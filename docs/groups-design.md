# The group's name, and several groups

A design to decide from, written on 2026-12-16 for "A name for the group" in [BACKLOG.md](../BACKLOG.md). The first step is built (section 7);
several groups are built too (section 10, et-28).
Made-up names only: the group "Friday table" with Wren, Tobin, Isolde, Caspian and Fenn, and a second group "Tuesday pod".

**In short:** the name is a label inside the group's shared, encrypted data, not part of the key. Everyone in the group may change it, and the
newest change wins, as with every other field. Later each group gets a database of its own on the phone, so that two groups can't mix. The
first step (the name and the new way to start a group) needs no change to the key, the room, the file or the QR code, and it doesn't stand in
the way of several groups.

## 1. What a group is today

A group is its **key** and nothing else. Everything else is worked out from the key (`src/sync/group-key.ts`).

| What | How it is made | Where it is used | Who can see it |
|---|---|---|---|
| **Key** | 128 random bits and a 16-bit check, shown as 36 characters in groups of four | `own.key` in the database; the QR link `#join=…`; typed to join; Trystero's `password` | whoever has it is in the group |
| **Group id** | first 16 characters of SHA-256 of `group <key>` | readable in the head of every file (`group`), so the app can say "from another group" | anyone who has a file |
| **Room** | first 32 characters of SHA-256 of `room <key>` | where phones meet over Wi-Fi (`connect` in `src/sync/connection.ts`) | only the group; the relays see Trystero's hash of it |
| **Encryption key** | SHA-256 of `encryption <key>`, used with AES-GCM | every file and every Wi-Fi message | nobody, it never leaves the phone |

Where the group shows up:

- **The database.** One IndexedDB database, `deck-atlas`, with the tables `players`, `decks`, `games` and `own`. `own` holds one row: the key,
  who this phone's owner is (`me`) and this phone's entry in that player's `phones` (`answer`). It is never shared. The records carry **no group id**: the database is the
  group, because a phone has only one.
- **Records.** Ids are random, `players/…`, `decks/…`, `games/…`. Nothing in a record names the group.
- **Files.** `{ app, format, group, iv, data }`: the group id readable, the records encrypted. The file name is `deck-atlas-<date>.txt`
  (since et-26 `deck-atlas-<the group's name>-<date>.txt`, section 9).
  The file is also the backup.
- **Wi-Fi.** Trystero joins the room with the key as password. The relays see a hash of app and room and an encrypted connection offer, plus
  IP addresses. Every message is packed like a file.
- **QR code and links.** `https://atlas.n62.dev/#join=<key>`. Only the key; after `#`, so the host never gets it.
- **On the phone only, outside the database** (`localStorage`): the running game and "Last table" (player and deck ids, no names), the
  preferences, and the commander art (by card name, not group data).
- **Leaving** clears the four tables, the running game and "Last table" (a-1, 2026-12-16). Settings offers it only while no game runs, and
  `create` refuses on a phone in no group, so a game finished after leaving can't go to the next group.
- **The moving script** makes a new key, packs the records with it into a file and shows the key. It writes no `own` row; Norman joins.

So a group has a stable identity today: the key. A name exists nowhere.

## 2. Three ways to give a group a name

Settled in section 6; the full comparison is in git (before 2026-12-18's cleanup).
- **(a) The name as a record in the group's data**: kind `group`, the fixed id `group/this`, field `name` (1 to 40 characters), shared and
  merged like players and decks. Key, group id, room, file head and QR link unchanged. **Chosen.**
- **(b) The name inside the key**: a rename would be a new key, so in practice a new group; the name would sit in QR links, messengers and
  camera banners; a typo would be permanent. Not chosen. Its one gain, the name before the data arrives, (b′) gives without the rest: the
  name as a hint in the link (`#join=<key>&name=…`), "later, only if needed".
- **(c) A random group id and a name**: an id only helps once a group changes its key, which isn't built; then the phone swaps the key
  inside the group's own database, which stays the identity. Not now.
- The name is for people; the key tells groups apart (two groups may share a name). Everyone may rename, the newest edit wins, never "by
  owner". An older app skips the unknown kind and says to update; `FORMAT` stays 1.

## 3. Several groups on one phone

As designed, then built in section 10 (et-28):
- **A database per group**, not a group id on every record: mixing two groups is impossible instead of unlikely, existing data stays where
  it is, and `src/db/` already takes the database as a parameter. `deck-atlas` stays the first group's, another is `deck-atlas-<group id>`.
- The list of groups is the list of those databases; which one is open is in `localStorage`; switching reloads the app; no switching
  during a game; "Last table" and the running game are per group; leaving deletes the group's database.
- **A person in two groups** is two separate players, one per group, not linked.
- **Sharing:** over Wi-Fi only the open group (its room comes from its key); a file carries one group, and a file of another group on the
  phone says which and offers to switch; a QR link of a group the phone has opens it.

## 4. Recommendation

Option (a) first, as one package (built in section 7); several groups as a second step (built in section 10). Later, only if needed: (b′),
and a new key for a group (removing someone), swapped inside the same database.

## 5. Decisions for Norman

Recommended and taken on 2026-12-16 (section 6); later changes noted.
1. The name lives in the shared data (a).
2. Everyone in the group may rename it; the newest change wins.
3. A new group must have a name (1 to 40 characters) when it starts.
4. The moving script sets the name, as an argument when it runs, so the real name never enters this repo.
5. Starting a group happens in Settings, in two steps, ending with "Add your decks" and "Invite the others".
6. Several groups: one database per group instead of the settled "one database"; inside a group it stays one.
7. Switching groups from Settings (and the name at home); it reloads the app; not during a game.
8. Over Wi-Fi only the open group shares.
9. A person in two groups is two separate players.
10. The name is neither in the QR code nor in the file name. Changed for the file name in et-26 (section 9): files are named after the group.
11. Battlefield defaults (starting life, turn order balance and the like) stay per phone, the same for all groups.
12. Several groups when someone is in a second group. Changed by Norman on 2026-12-17: now ("people will expect this"), built in et-28,
    section 10.

## 6. Decided with Norman, 2026-12-16

- All twelve recommendations above are taken: the name lives in the shared data (a), everyone may rename it and the newest change
  wins, and several groups later get one database per group (this changes the settled "one database": inside a group it stays one).
- **No users yet, so no code for groups without a name.** The app has no group to keep working except Norman's own, which comes in
  through the moving script and gets its name there. So every group has a name from the start: no "Name the group" for a group without
  one, no "only Deck Atlas" case, no migration code for old data. (A schema version Dexie itself needs to open a new table is fine.)
  The moving script has other gaps with the old data anyway (games without turns, damage and the like).
- **When:** the first step is built after step 7 is pushed, as its own milestone. Several groups wait until someone is really in a second group.

## 7. Built: the first step (g-1, 2026-12-17)

Built as in sections 4 and 6, tried in Chromium with the made-up "Friday table" (`e2e/group-name.spec.ts`), also Next and Start pressed with several
fingers at once. Left: Norman tries it on the phones. Decided while building, all easy to change:

- **The record.** Kind `group`, table `group` (Dexie version 2, which only adds the table; `src/db/database.test.ts` opens a version-1 database).
  `kindOf` takes only the id `group/this`, so another phone can't add a second one. `create` gives it that id, and `edit` lets everyone change it,
  never as its owner. `startGroup(db, key, groupName, myName)` writes the key, the name and the first player in one transaction.
- **Starting, in Settings.** Under "Your group" the key to join as before, then the heading "Or start a new group", the field "The group's name"
  (placeholder "Friday table") and **Next**. Then the name as the heading, "Your name" (placeholder "Wren", with the keyboard up), **Start**
  (the line "You are the group's first player." went in tx-1), and a **Back** button below that returns to the name as it was typed. Android's back button leaves Settings as from its
  other forms; coming back starts again at the group's name.
- **Ready.** After Start the group's heading reads "Friday table is ready", with **Add your decks** (Atlas's form for a new deck, the deck yours
  unless it is for someone else) and **Invite the others** (opens "Show the key" with its QR code and scrolls to it). It stays until Settings is
  left; afterwards the heading is the name alone.
- **Rename.** A button under the name opens the field with the name in it, **Save** and **Cancel**, and the line "Others see it once they share with
  this phone." (shortened in tx-1)
- **Home.** The name in grey (14 px) under "Deck Atlas", as in `mockups/3-atlas.html`, in `src/ui/HomeTitle.svelte`. `src/home-lines.svelte.ts`
  reads it together with the last game, only while home is shown.
- **Before the data arrives** on a phone that joined, Settings and home show no name. A database from before (none exists outside tests) has no
  name and no way to get one: no code for it, as section 6 says.
- **Opening a file** that brings the name says "New: …, the group's name." (or "Changed: the group's name.").
- **The moving script** needs the name as its second argument and stops without it; the name is trimmed and checked as the app checks it, and
  printed before the numbers: `Friday table: 5 players, 8 decks, 7 games`.

## 8. Less text (tx-1, 2026-12-17)

Norman: less text in Settings too. What needs explaining is behind the one "?" (`src/ui/Help.svelte`, see "Less text (tx-1)" in
battlefield-design.md); warnings that protect data stay, shorter.
- **Help panel:** "About sharing by file", beside "Share by file": the file holds everything this phone knows and only the group can open it;
  opening one adds what is missing and loses nothing newer. Visible stays "It is also your backup."
- **Group:** the key's warning is "Only for your group."; under the QR code "Scan it with this app on the other phone."; during a game
  "Leave after the game."; leaving asks "Deletes decks and games from this phone. Those no other phone has are lost: send a file first." (or
  "No decks or games on this phone.").
- **Joining and starting:** "Key incomplete or mistyped"; "iPhone: add the app to the Home Screen first, and join there."; no "You are the
  group's first player."; renaming says "Others see it once they share with this phone."
- **Who are you** (the alias since et-19, section 9): "Already in the list"; the question for a player who uses another phone says "Only if this is their new one."
- **Same Wi-Fi:** the line "Open the app on both phones, on the same Wi-Fi." is gone; an update is asked for with "Another phone sent something
  newer. Update the app."
- **Messages:** "Couldn’t save. Try again.", "Nothing new.", "No file made, nothing sent. Try again.", "Couldn’t open it. Nothing changed. Try
  again."; the scanner says "Point it at “Show the key” on a phone in the group."

## 9. Settings as topic pages (et-19, 2026-12-17)

Norman: Settings was one long page and things were hard to find. Now a short list of topics, each opening its own page, as a phone's own
settings do (not folds). Back (Android's button, Safari's swipe, Escape, the page's own "‹") goes one level at a time, a "?" or an open form
first, as every other layer does; then home. The open page is `settingsPage` in `App.svelte` (`pageBelow` in `Settings.svelte`).

- **Settings:** Groups · Battlefield · Display · About, each a row ending in "›" (`PageRow.svelte`). A page's top is "‹ Settings" (or
  "‹ Groups"), named after the page below as on an iPhone, then its title (`Page.svelte`).
- **Groups, the group's page and the alias** of et-19 were replaced by et-26 ("The group first, one tight page", below) and by several groups
  (et-28, section 10).
- **Battlefield** and **Display:** today's rows on their own pages. Since et-20: Battlefield's "Type of game: Free-for-all ›" opens a page of its
  own, the list of every mode that can be played (`GameTypes.svelte`, from `MODES`, each with its line `about`), so it holds any number of
  them; a tap picks one and goes back. Display has "Home navigation" (Atlas · Bar with 4 tabs), "Burn-in protection" with its "?", and
  "Commander art" with its "?", greyed out while protection is on (docs/battlefield-design.md, "Built in step 5g, part 2").
- **About:** "Build" with the commit the app was built from (`__BUILD__`, as in the connection log; "local" on a computer), the credits,
  Wizards' notice unchanged (`docs/fan-content.md`), the licence. Since et-20: Credits as a short list (each link and what it gave), Notice,
  Licence as a row that opens, and the build as a small line at the end.
- **Ways in:** Battlefield's "Open Settings" (no group yet) and a QR code's join link open Groups; a tap on Settings (portal or tab) opens the
  list. Atlas's "Add your decks" goes from the group's page to Atlas as before.

### Details and one look (et-20, 2026-12-17)

Norman: consistency and clean design, "make it all fit"; the settings may be mundane, but finished.

- **Invite** (the QR card, the key that copies on a tap or a hold) and **Share** were replaced by et-26, below.
- **A "?" that belongs to a row** stands beside the row's label, not at its end, so the switch or chips line up with the other rows
  (`Switch.svelte`'s `help`; then only the switch itself toggles, since a button can't hold the "?"). The title of a page has no "?" any more.
- **One set of rules** (the style in `Settings.svelte`): after the title 0.75rem; a section (h2, 1.125rem) 2rem above it, a part of one (h3,
  1rem) 1.5rem; hint lines 0.875rem in white at 70 %, right under what they explain; messages in the accent colour, problems in the second one;
  buttons one style and 44 px high (48 px tap areas), side by side in `.settings-actions`; rows ("›", switches, chips, the starting life) 48 px
  with a line under each, labels 1rem, chips 0.875rem. **Leave the group** stands a section's distance below Share.

### The group first, one tight page (et-26, 2026-12-17)

Norman: the group's page felt "dumped" (Share, then "Same Wi-Fi", then "Connected …" stacked; three buttons for the log), and the group was two
taps away. From the mockup `mockups/group-page.html` he picked T2 and G1, with changes. This replaces the group's parts of section 9 and its details above.

- **Settings' first page** lists the group first (`Groups.svelte`, the list "Your groups" of group rows, one today; several groups come
  next, each one more row): its name, with "Alias: Wren" (or "Pick your alias") and "Connected to 2
  phones" under it; one tap opens its page, whose way back is "‹ Settings". Without a group the row is **Join or start a group**, a page of
  that name (`JoinOrStart.svelte`, unchanged). Several groups later: one row each. Battlefield, Display and About follow.
- **The group's page** (`Group.svelte`), one page, each part a row with what belongs to it at its end: the name as the title with a pencil after
  it (**Rename the group**, the form under the title); right after starting, **Add your decks** and **Invite the others**; **Alias** with the
  name and a pencil (**Change your alias**); **Invite** with **Show the key** (QR icon); **Share**: **Local network** with its "?" (the same
  Wi-Fi or a phone's hotspot) and where it stands ("Searching…" for the first 8 seconds, "Connected to 2 phones", "None found" with **Search
  again**, "No internet"), **By file** with its "?" and **Send a file** (send icon), **Open a file** (file icon), **Connection log** with its line
  count and **Send** (send icon); **Leave the group** in red. Icons are Lucide's, 18 px, always with their word or a spoken name.
- **The key:** no Copy button; a tap or a hold on the key copies it, "Copied." shows for two seconds, anew each time.
- **A file's result** ("New: …", "Nothing new.", "This file is from another group.") stands right under the buttons, in a box. Right after
  joining, **Open a file** is inside "Pick your alias", so its result stays in view above the names that it brought (D-1 of the move
  rehearsal). The file is named after the group: `deck-atlas-friday-table-<date>.txt` (`fileName` in `send-file.ts`). Norman, 2026-12-17:
  this changes decision 10 of section 5 for the file name, so files of several groups and phones can be told apart; the QR code still
  carries no name.
- **The alias:** the group's names in a plain list, one per line; a tap marks one (in the accent colour, with a check), **That's me** takes it.
  The current one is marked from the start and says "your alias"; **Cancel** or Back leaves it as it was. "+ New alias" stands apart, dashed,
  "only for someone not in the list". Changing goes in one step (`changeMe`): the old answer is taken back only together with the new one.
  It stays trust (whoever has the key is trusted): a name picked on other phones says so quietly ("on 1 other phone", `otherPhones` in
  `readGroup`, this phone left out), and taking it asks "Are you Ben? … Go on only if you are Ben: one person may use several phones." There
  is no way back to "no alias" any more; nobody needed it. A new alias stays a player for good; a typo is put right by merging (Norman,
  2026-12-18).
- **Leaving** asks for the group's name to be typed (as GitHub does before deleting a repository), the name shown in the dialog: **Leave**
  is greyed out until it matches, then Enter leaves too. Letter for letter, capitals and accents included (Norman: "the letters must match
  1:1, otherwise it's pointless"); only spaces at the ends and the kind of apostrophe (', ’ and ‘, which an iPhone swaps by itself; Norman, 2026-12-18) don't count.
  The field asks the keyboard not to capitalise or correct. During a game, "Leave after the game." as before.
  Since et-36 it looks like every question ("Polish, second round (et-36)" in battlefield-design.md): Cancel first as the main button, Leave
  beside it in red; "Are you …?" for an alias on another phone the same, with "Yes, that’s me" plain.
- **A join link on a phone in a group** opens the group's page with "This phone is already in Friday table. To join another group, leave this
  one first." (D-3), once. Replaced in et-28 (section 10): a link of a group the phone has opens it, another fills in joining it.
- **Nothing under the way back** (D-2): Settings' pages end above it (`--way-room`), with a short fade where a page goes on; only a page taller
  than that scrolls.

### The design kit in Settings (et-44, 2026-12-18)

Norman's picks C1 to C10 (`docs/ui-kit.md`), looks only; what a page does is unchanged.
- **"+ Group"**, a blue pill with its words, at the top right of Settings' first page instead of the round "+" (spoken "Add a group"
  still); the hints say "Tap + Group".
- **Every Settings page has the shared top bar** (`TopBar.svelte`): "‹ Back" (not "‹ Settings" or "‹ Battlefield") and the title, the
  pencil right after the group's name. Pages are as wide and as padded as Atlas's (620 px, 18 px).
- **Buttons are the kit's:** 48 px, corners 14, grey, the main one blue (Join, Start, Next, Invite …); Back in a step-by-step form quiet;
  Leave the group dark red, filled. Headings ("Credits", "Share", "Sets") 14 px grey. Fields are the kit's (48 px, no border, a blue ring
  while typing). "+ New alias" is a blue link.
- **Choices are chips** (`Choice.svelte`): Players 3 to 6 and other numbers are 40 px circles, words round pills, blue when chosen. The
  switches keep their look, their knob dark on blue.
- **Every "Are you sure?"** is a card with corners 18; the action red and filled where it loses something (Leave, Discard), grey otherwise.

## 10. Built: several groups (et-28, 2026-12-17)

Norman, 2026-12-17 (late): build it now, so it works from the start; this changes decision 12. Built as section 3 says; Norman picked how a
group is added from `mockups/add-group.html` (A2, with a plain "+"). The moved group's database `deck-atlas` stays as it is: no upgrade, no
rename (`e2e/several-groups.spec.ts` opens a database written as before and finds the group, the alias, the decks, the games and Last table).

- **Why `deck-atlas` stays the first group's, read in place** (Norman allowed another layout if clearly better): one naming for all groups
  (`deck-atlas-<id>` for the first too) or a registry of groups would mean copying the real group's data, or a second list that can disagree
  with the databases, and a copy that a killed tab could leave half done. Reading it in place copies nothing, so an update can't lose anything;
  the only cost is that the first group's database and keys are named differently, which `keyOf` and `isGroupDatabase` handle in two lines.
- **A database per group** (`src/db/groups.ts`): `deck-atlas` is the first group's, another's `deck-atlas-<group id>`. The list of groups is
  the list of those databases that hold an `own` row (`Dexie.getDatabaseNames`; an empty `deck-atlas`, which every phone in no group has, and
  Trystero's `trystero_identity_v1` aren't groups), by name, a group without its name yet at the end. Which one is open is in `localStorage`,
  `deck-atlas-open-group`, missing means `deck-atlas`; `db` is opened from it once at the start (`src/db/database.ts`). If the open one holds
  no group but another does (left in another window, storage cleared), the app opens the first group and starts anew (`settleOpenGroup`, from
  `main.ts`).
- **Switching starts the app anew** (`location.reload()`), and what it shows next is kept for that one start in `sessionStorage`
  (`src/features/settings/next-start.ts`): Settings' first page after a tap on another group's row, the group's page after joining or
  starting one ("… is ready" survives the start anew) or after a key the phone has ("You're already in …").
- **Settings' first page:** a plain **+** at the right of "Settings" ("Add a group"), hidden during a game, opens a short menu: **Scan a QR
  code** / **Type a key** / **Start a new group** (`AddGroup.svelte`, in the app's `Overlay`, so a tap beside it, Escape and Back close it). The "+" and the items act as the finger lifts,
  each finger apart (`PressTracker`), so they work also while another finger rests on the screen.
  Type a key opens **Join a group** (`JoinGroup.svelte`: "The group's key", the scan button beside it, Join); Start a new group opens **Start a
  new group** (`StartGroup.svelte`: the group's name, Next, your name, Start), each with its field ready. The old page "Join or start a group"
  is gone. A scan or a key: a group the phone has opens (`useKey` in `add-group.ts`); a new one is joined at once (Leave undoes it); any other
  code: "That isn't a Deck Atlas key." On a phone in no group joining and starting happen in `deck-atlas` without a new start, as before.
- **The group rows:** one row per group. With several, the open one has a ✓ (spoken "Open") and opens its page; each other says **Switch**,
  and a tap switches at once; during a game it says "After the game" and can't be tapped. A joined group whose data hasn't come is "New group"
  with "Pick your alias", in the list and as its page's title (was "Your group"). Without a group a dashed placeholder, **No group yet** /
  "Tap + to join or start one", only text (Norman: people learn the "+").
- **Where "no group" used to send people:** Battlefield's **Open Settings** opens Settings' first page with the "+" in view. A QR link from the
  phone's camera fills in **Join a group** with the key, as before; a link of a group the phone has opens that group with "You're already in
  …"; while a game runs a link only opens Settings' first page.
- **Home:** with two or more groups the group's name under "Deck Atlas" is a button ("Friday table: your groups") that opens Settings' list.
  With one it is text, as before. Home isn't reached during a game.
- **Per group in `localStorage`:** "Last table" and the running game get the group's database name in their key,
  `deck-atlas-<group id>-last-table`; the first group's keys stay `deck-atlas-last-table` and `deck-atlas-running-game` (`keyOf` in
  `running-game.ts`), so the moved group keeps its Last table. Preferences, the commander art and the connection log stay per phone
  (decision 11).
- **Leaving** asks for the typed name as before, then deletes the group's database (`leaveOpenGroup`) with its running game and Last table,
  chooses the next group (or none), and starts anew on Settings' first page.
- **Sharing:** over the local network only the open group, as its room comes from its key; the "?" of Local network says "Only the open group
  shares. In several groups: open the same group on both phones." A file of another group on this phone says "This file is from Tuesday pod.
  Switch to it, then open the file again." with **Switch** (not during a game), which opens that group's page; a file of no group on the
  phone says "This file is from another group." as before (`OtherGroup` in `src/sync/file.ts` carries the file's group id). The Invite card's
  line names the "+": "Scan with the other phone's camera, or in this app with + at the top of Settings."
- **Kept simple:** no rooms for the other groups in the background, no copying of decks between groups; a person in two groups is two players.
- **Polish (et-34)**, from the polish audit (et-23, P8 and P9), with Norman's "use good default decisions"
  (2026-12-18):
  - **No group yet** is one card in Battlefield, Atlas and Chronicle (`src/ui/NoGroup.svelte`, the look of Atlas's empty card): "No group
    yet", "To join or start one, tap + at the top of Settings." and **Open Settings**, which opens Settings' first page with the "+" in view.
    It never opens the "+" menu and offers no join or start of its own: people learn the "+" (Norman). Atlas no longer offers "Add the first
    deck" without a group. In Battlefield, which has no title, the card stands in the middle of the screen.
  - **Join a group** and **Start a new group** have the field across the page, a hint under it, and the main button (Join, Next, Start)
    across the page in the app's blue, under the field; Start's Back is quiet under it. Join's hint: "The key is on any phone in the group:
    Settings › the group › Show the key."; the scan button stays beside the field. Start's hints: "Everyone in the group sees it. It can be
    renamed later." and "You are the group’s first player." The field shows focus in the app's blue (`.settings-step` in `settings.css`).
    Rename keeps its look (not in this round).
  - **One blue:** `--color-accent` is the soft blue `#86d0ee` (was the bright cyan `#22d3ee`), so Settings' switches, chosen chips, "‹
    Settings", the "New version" bar and the links are the blue of the rest of the app, with dark text on it; ConfirmDialog's main button is
    that blue too (was a teal).
- **Hardened (et-35, 2026-12-18)**, from the night tester's findings E4-1 to E4-8 (E4-9, Back at the table: stays "Press back again to exit", Norman 2026-12-18).
  Where Norman wasn't there to ask, the simplest that can't mix groups or lose data, quiet as Settings is:
  - **Start acts once** (E4-1): from the first tap Start is greyed until it failed or the group's page opens (`starting` in
    `StartGroup.svelte`), as End turn and Merge for good act once; each tap made a group with a key of its own before. At the app's start,
    databases of groups that hold nothing at all, not even an `own` row, go (`removeEmpty` in `src/db/groups.ts`): a start cut off by the
    new start leaves one, and so does a window that still had a left group open. Never `deck-atlas`, never the open one, never one with
    anything in it, so a joined group waiting for its data (only its `own` row) stays (`src/db/groups.test.ts`). Reading and removing
    databases take turns in a window (`inTurn`), as a database read while it is removed is made anew, empty.
  - **A broken key in a link** (E4-2, one letter wrong or cut short) opens **Join a group** with what the link held in the field and "Key
    incomplete or mistyped" under it, as a typed one does; there it can be mended. On a phone in no group too. During a game a link still
    only opens Settings' first page.
  - **A window still in the old group follows** (E4-3): a link from the camera opens a new tab, and the old one went on sharing the old group
    unseen. Every window listens: when another window chooses another group (`storage` event on `deck-atlas-open-group`) or deletes the open
    group's database (left there), it starts anew, with the group now open, as a switch does (`followOtherWindows`). Chosen over a message
    with sharing stopped: no second state to keep right, and groups switch only between games, so no game is cut off (a running game is kept
    anyway). Only a half-typed form in the hidden window is lost.
  - **The waiting page says why** (E4-4): under "Get the group's data first: …" the line "The other phone must have this group open."
  - **The old alias after joining again** (E4-5): a phone's answer ("That's me") stays in the group's data when it leaves, so after joining
    again its own old alias was "on 1 other phone" and asked "Are you Ada?". Leaving now keeps that answer's id on the phone
    (`deck-atlas-left-answers` in `localStorage`, ids only), which then doesn't count as another phone. Picking an alias after joining again
    takes every such answer back, for every phone, whichever player it was for (E1-1: picked Esra, left, joined again, picked Ada; Esra was
    "on 1 other phone"); `takeBackAnswers` in `src/db/edit.ts` may do that also on a player the phone isn't any more, as it only takes back.
    An alias change without leaving took the old answer back already. Other phones' answers still count (`src/db/group.test.ts`).
  - **The list keeps its rows** (E4-6): the groups as last listed in this window are kept in `sessionStorage` and shown after a switch, a
    start or a join until read again (`lastListed`), on Settings and for home's "your groups"; only if they include the open group.
  - **The field is ready** (E4-7): the "+" menu acts as the finger lifts, and the mouse events Chrome sends after a finger's tap came after
    the new page was there: a press on its hint took the focus away. The "+" and its items cancel those (`preventDefault` on `pointerdown`).
  - **The "New version" bar ends above the way back** (E4-8), by `--way-room`, while the way back is shown (`src/UpdateBar.svelte`, out of
    `App.svelte`, which had reached 300 lines).
