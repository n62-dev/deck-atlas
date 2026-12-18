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

### (a) The name as a record in the group's data

A new kind of record, `group`, with one field, `name`. There is only ever one, with a fixed id (`group/this`), so two phones that name the group at
the same time edit the same record instead of making two. It is shared and merged like players and decks: in every file, in every Wi-Fi
exchange, encrypted with the group key. The key, the group id, the room, the file head and the QR link stay exactly as they are.

### (b) The name inside the key

The invite becomes name and secret together, for example `Friday table · 3f9a 0c1d …`, and the group id, the room and the encryption key are
worked out from both. The name travels in the QR link and in the typed key, and isn't a record of its own.

A variant, **(b′)**: the name rides along in the link as a hint (`#join=<key>&name=Friday%20table`) but isn't used to work anything out. Then
a phone can say "Join Friday table?" before any data arrives.

### (c) A stable random group id, and a name that may change

The group gets a random id of its own when it starts, separate from the key, and a name record as in (a). The id would outlive a change of
key (removing someone, which is "later" in [data-and-sync.md](data-and-sync.md#group)).

### How they compare

| | (a) name in the data | (b) name in the key | (c) random id + name |
|---|---|---|---|
| **Room name** (relays) | a hash of a hash of the key, nothing about the name | the same, now also from the name; still nothing readable | as (a) |
| **QR code, link** | only the key | the name is readable by anyone who sees the link: the messenger it goes through, the iPhone camera's banner, a photo of the code | as (a), or the id as well |
| **File name** | date only | date only | date only |
| **File head** | group id from the key | group id from key and name | could carry the random id; also readable |
| **Backup contents** | name inside, encrypted | name not in the file; the file is useless without the key that holds it | name inside, encrypted |
| **Strangers on the same Wi-Fi** | learn nothing | nothing, unless they see the QR code | nothing |
| **Rename** | one edit; it reaches everyone like any other | a new key: a new room, old files can't be opened with it, every phone has to enter it. In practice a new group | one edit |
| **Two groups with the same name** | fine: different keys, nothing collides | fine, the secrets differ | fine |
| **Typo in the name** | fix it by renaming | permanent; a typo while typing the key to join opens an empty group unless the check covers the name | fix it by renaming |
| **Who may change it** | a rule, like for decks | nobody, without a new key | a rule |
| **Two phones rename at once** | the newer edit wins, as for every field | can't happen; each "rename" is a new group | the newer edit wins |
| **Name shown before the data arrives** | no: "waiting for the group's data" | yes | no |
| **Typing the key** | as today, 36 characters | 36 characters and the name, exactly (case, spaces, accents) | as today |
| **App versions from before** | they skip the new record and say "update the app" (the designed path, see below) | they can't read the new key at all and can't join until updated | as (a) |
| **The group the script made** | gets a name record whenever someone names it | its key has no name; the app needs two kinds of key forever | needs an id record as well |
| **Stored apart from the key?** | yes, as a shared record | still stored on every phone, inside the key in `own` | yes, twice |

**Why not (b).** A name is a label: people want to change it, it may have a typo, and it isn't secret. The key is a secret. Building one from the
other turns a change of label into a change of secret, which every phone has to repeat by hand. It also puts the name where the key goes:
into messengers and camera previews. And it doesn't save storing the name: every phone still keeps it, only inside the key. What (b) gives, the
name before the data arrives, (b′) gives too, without the rest. (b′) isn't needed for the first step; see "Later, only if needed".

**Why not (c), now.** A separate id only helps once a group changes its key, and that isn't built. When it is, the phone can swap the key inside
the group's own database (section 3), so the database is the identity that survives. Nothing has to travel for it. A record with a fixed id,
as in (a), is enough to carry the name.

**Can the name be the group's identifier?** For people, yes: it is what they see, at home and in the list of groups. For the app, no. Two groups
can be called "Friday table", a name can change, and anyone can guess one. The key stays what tells groups apart and lets phones in; on the
phone, the database is the group.

### Details of (a)

- **The record:** kind `group`, id `group/this`, field `name`: 1 to 40 characters, not only spaces, any letters (the same rule as a player's
  name). It has `edits` like every record.
- **Who may change it: everyone.** There is no admin, and whoever started the group may leave it. Never "by owner", so the newest edit
  always wins. That is the rule for decks of people who don't use the app.
- **Two phones rename at once:** on the next exchange the newer edit wins on both, and the other is gone without a message. Same millisecond:
  every phone picks the same one (`merge` in `src/core/merge.ts` already does this).
- **Storage:** a new table `group` in the database, so Dexie version 2. The upgrade adds the table and changes nothing else. A test opens a
  version-1 database and finds its players, decks and games, and no name.
- **Older app versions** don't know the kind `group`. `readStored` gives null for it, the record is left out, and the app says that something
  couldn't be read and suggests updating: "1 entry couldn't be read" after opening a file, the update hint in Settings over Wi-Fi. This is how
  [data-and-sync.md](data-and-sync.md#sharing) wants new things to arrive. `FORMAT` stays 1: an older app doesn't misunderstand anything, it only
  misses the name. After the update the name comes with the next exchange.
- **Old data:** a group without the record has no name. Home shows only "Deck Atlas", and Settings offers "Name the group". Old files open as
  before.
- **Joining** doesn't change: the key, then the data, then "Who are you?". Once the data is there, Settings can say "You joined Friday table.
  Who are you?".
- **The moving script** writes the record too. The name is given when it runs: `node tools/move-old-data/run.mjs backup.json "Friday table"`,
  so the real name never enters this repo. It is printed with the numbers. The script builds its records by hand, so the record gets
  `edits.name` with the time of the run and `byOwner: false`, as its other records do.

## 3. Several groups on one phone

Not needed for the first step. This is how it would go, so that the first step doesn't block it.

### Keeping groups apart: a database per group

Two ways, both inside the browser's IndexedDB:

| | **A database per group** | **One database, a group id on every record** |
|---|---|---|
| How | `deck-atlas` stays the first group's; another group gets `deck-atlas-<group id>`. Each holds `players`, `decks`, `games`, `group`, `own` | a `groupId` field and index on every record; every read filters by it |
| Kept apart | by construction: a query can only see the open group | only if every query, every `everything()` and every file remembers the filter. One forgotten filter sends Tuesday pod's games to Friday table's phones |
| Code that changes | little. Every function in `src/db/` already takes the database as a parameter, because tests use several phones | every function in `src/db/`, `receive`, the merge of ids, the tests |
| Fixed id `group/this` | fine, one per database | collides between groups; it would need the group id in it |
| Existing data | stays where it is, no upgrade | an upgrade writes the group id into every record |
| Leaving a group | delete its database (`Dexie.delete`) | delete its records, table by table |
| The settled "one database" | becomes "one database per group". Inside a group nothing changes: players, decks and games stay together, which is why it was decided | kept to the letter |

**Recommended: a database per group.** It is the smaller change, and it makes mixing two groups impossible instead of unlikely. It needs
Norman's OK, because "one database" is a settled decision.

- **The list of groups** is the list of databases whose name starts with `deck-atlas`, read from the browser (`Dexie.getDatabaseNames`), so
  there is no second list to keep right. Trystero's own small database is called `trystero_identity_v1` and isn't caught by that. For each,
  the switcher opens it and reads the name and `me`. A phone has a few groups, so that is quick.
- **Which group is open** is kept in `localStorage`, next to the preferences.
- **Switching reloads the app.** `db` in `src/db/database.ts` is chosen once at start, from that setting. Everything that follows it (the
  Wi-Fi connection in `src/nearby.svelte.ts`, the screens' live queries, the start table) starts fresh. The app already reloads for "Search
  again". Swapping the database while the app runs would touch every screen.
- **No switching during a game.** The running game belongs to the group it started in: its seats are ids from that database. The switcher
  isn't offered while a game runs, as the tab bar isn't.
- **"Last table"** gets the group's database name in its `localStorage` key, so each group has its own.
- **Starting or joining** a second group makes `deck-atlas-<group id>` and opens it. Joining a group this phone already has (same key, so the
  same group id) opens that group instead of making a second copy.
- **Leaving** deletes that group's database and opens another one, or none. The running game and "Last table" of that group go too, as
  they do today; leaving isn't offered while a game runs.

### A person in two groups

Isolde plays in Friday table and in Tuesday pod. She is **two separate players**, one in each database, and her phone has a `me` in each.
Nothing links them, so neither group learns anything about the other, and her decks are entered once per group. If copying a deck to another
group is ever wanted, it is a feature of its own.

### Sharing

- **Over Wi-Fi only the open group shares.** Its room comes from its key, so a phone with Tuesday pod open never meets a phone with Friday table
  open, even on the same Wi-Fi and even if both phones are in both groups. Settings says so. Keeping a room per group open in the background
  is possible with Trystero, but it is more connections, more relay traffic and harder to explain.
- **A file carries one group,** as now: the open group's records, encrypted with its key. Opening a file compares its group id with every
  group on the phone: if it belongs to another one, "This file is from Tuesday pod. Switch to it, then open the file again." If none matches,
  "from another group", as today.
- **A QR link** on a phone that already has groups: if it is one of them, "You're already in Friday table"; otherwise it fills in "Join another
  group". Today a phone with a group ignores such links.

### What changes, folder by folder

| Folder | First step: the name | Later: several groups |
|---|---|---|
| `src/core` | the kind `group` (`records.ts`, `fields.ts`), with tests | nothing |
| `src/db` | Dexie version 2 with the table `group` and its test; `group` in `KINDS` in `receive.ts`; `edit` lets everyone change it; `startGroup` takes the group's name and the person's | which database `db` is; a small `groups.ts` (list, open, start or join another, leave); "Last table" per group |
| `src/sync` | nothing | a function that reads a file's group id without opening it |
| `src/features/settings` | starting in two steps; the name with "Rename" | the list of groups, switching, "Add another group", the messages above |
| `src/ui/Home.svelte` | the name under "Deck Atlas" | with several groups, a tap on the name opens the list |
| `tools/move-old-data` | the name as an argument | nothing |
| `e2e` | `startGroup` in `e2e/phones.ts` fills in both names; a test for the flow and for a rename reaching another phone | two groups on one phone stay apart; two phones in different groups don't connect |
| Folder rules in PLAN.md | unchanged | unchanged |

What stays: the key, its check, the group id, the room, the encryption, the file format, the QR code, the merge rules, who may change what.

## 4. Recommendation

**Option (a): the name is a record in the group's data. Later, one database per group.**

**First step, buildable now** (one package):

1. The kind `group` with `name`, Dexie version 2, sharing it like any record, everyone may rename it.
2. **Starting a group in two steps**, in Settings where it is today:
   - "Start a new group", a field "The group's name" (placeholder "Friday table"), and **Next**.
   - Then "Friday table" as the heading, a field "Your name" (placeholder "Wren"), the line "You are the group's first player", and
     **Start**. Back goes to the name.
   - Then "Friday table is ready", with **Add your decks** (opens Atlas's form for a new deck) and **Invite the others** (opens "Show the key").
   This separates the group's name from the person's, which today's single field "Your name" under "Or start a new group" mixes up.
3. **Home** shows the name under "Deck Atlas", as in `mockups/3-atlas.html`. Without a name, only "Deck Atlas".
4. **Settings** shows the name at the top of the group, with Rename, or "Name the group" for a group without one.
5. **The moving script** takes the name as its second argument.

Done: Wren starts "Friday table" on one phone and adds a deck in the same flow; home shows "Friday table". Tobin joins on a second phone and
sees the name once the data is there. Tobin renames it, and Wren's phone shows the new name after the next exchange. An app from before
says "update" instead of failing.

**Second step, when someone really is in a second group:** a database per group, the list and switching in Settings (and from the name at home),
switching by reload, Wi-Fi for the open group only, files and links that recognise the phone's other groups, leaving deletes the database.
The first group's database stays `deck-atlas`, so nothing has to move.

**Later, only if needed:**
- (b′), the name as a hint in the QR link, to show "Join Friday table?" before the data arrives. An app from before would refuse such a link
  ("isn't a complete key"), since it reads everything after `#join=` as the key, so it waits until every phone has a newer version.
- A new key for a group (removing someone): the phone swaps the key in the same database. The name and the data stay.

**What this avoids:** no change to the key or the room, so no phone, file or QR code of today stops working; no group id on records, so nothing
has to be rewritten later; no list of groups that can disagree with the databases.

## 5. Decisions for Norman

| # | Question | Recommended | Why |
|---|---|---|---|
| 1 | Where does the name live: in the shared data, or inside the key? | **In the shared data** (option a) | It can be renamed and fixed, stays out of QR codes and messengers, and old keys, files and phones keep working. In the key, a rename is a new group |
| 2 | Who may rename the group? | **Everyone in the group; the newest change wins** | There is no admin, and whoever started it may leave. Same rule as for the decks of people who don't use the app |
| 3 | Must a new group have a name? | **Yes, 1 to 40 characters, when starting.** A group without one (made before) shows only "Deck Atlas" until someone names it in Settings | The name comes first in the new flow; old groups don't need a forced step |
| 4 | Does the moving script set the name? | **Yes, as an argument when it runs** | The moved group then has a name from the first day, and the real name never enters this repo |
| 5 | Where does starting a group happen? | **In Settings, as today, in two steps, ending with "Add your decks" and "Invite the others"** | The smallest change that gives the order you want: group, then you, then decks. A first-start screen can come later |
| 6 | Several groups: a database per group, instead of the settled "one database"? | **Yes: one database per group.** Inside a group it stays one database | Groups can't mix by mistake, existing data stays put, and the code already passes the database around |
| 7 | How does switching groups work? | **From Settings (and the name at home); it reloads the app; not during a game** | A reload starts everything for the new group cleanly; a running game belongs to its group |
| 8 | What does Wi-Fi share with several groups? | **Only the group that is open** | Fewer connections, and simple to say: "Open the same group on both phones" |
| 9 | Someone in two groups: one person or two? | **Two separate players, one per group, not linked** | Groups learn nothing about each other; no shared identity to merge or protect |
| 10 | Should the name appear in the QR code or the file name? | **No, neither, for now** | Both pass through messengers and camera previews. The app can recognise a file's or link's group from the key |
| 11 | Battlefield defaults (starting life, turn order balance and the like) with several groups | **Stay per phone, the same for all groups** | They are preferences of the phone today. Revisit if two groups really play with different house rules |
| 12 | When to build several groups | **Not now; when someone is in a second group** | The first step doesn't block it, and nothing has to be moved when it comes. **Changed by Norman on 2026-12-17: now** ("people will expect this"), built in et-28, section 10 |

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
- **Groups:** the phone's group as a row with its name ("Your group" until the data has brought it). Without a group: joining or starting one, as
  before (`JoinOrStart.svelte`, unchanged); after Start or Join the group's page opens, so joining still ends by asking for the alias. A second
  group would be one more row (section 3), nothing built for it.
- **The group's page** (`Group.svelte`): the name as the title ("Friday table is ready" right after Start, with **Add your decks** and **Invite the
  others**), **Rename**; **Alias: Wren** with **Change**; **Invite**: "Only for your group.", **Show the key** with the QR code; **Share**: "Same
  Wi-Fi" (found phones, Search again, the connection log), "By file" with its "?" (Send a file, Open a file); **Leave the group** (hidden during a
  game: "Leave after the game."). Once the group is gone, Groups shows joining and starting again.
- **Alias** (`Alias.svelte`, was "Who are you?" in `WhoAreYou.svelte`; what it does is unchanged): before one is chosen, "Pick your alias" with
  the group's names as chips and **+ New alias** at the end, which opens a field "New alias" with **Add** and **Cancel** (Back closes it).
  "Change" is the old "That's not me".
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

- **Invite:** **Show the key** (then **Hide the key**) opens, under it: the QR code in the middle of the page, black on white with its quiet
  zone of four modules as a rounded white card, three quarters of the page wide up to 20rem; the line "Scan with the other phone's camera or
  with this app."; the key in a calm monospace box, with **Copy** beside it. `Invite.svelte`, was `KeyQrCode.svelte`. Norman: a tap or a long
  press on the key copies it too ("Copied."), so the key box is itself the button "Copy the key" (Enter and Space too); its words can't be
  selected and the phone shows no callout. It copies as the finger lifts, since a phone allows writing to the clipboard only after a release;
  a scroll that starts on it copies nothing. The Copy beside it does the same and is hidden from screen readers, which have the key.
- **A "?" that belongs to a row** stands beside the row's label, not at its end, so the switch or chips line up with the other rows
  (`Switch.svelte`'s `help`; then only the switch itself toggles, since a button can't hold the "?"). The title of a page has no "?" any more.
- **One set of rules** (the style in `Settings.svelte`): after the title 0.75rem; a section (h2, 1.125rem) 2rem above it, a part of one (h3,
  1rem) 1.5rem; hint lines 0.875rem in white at 70 %, right under what they explain; messages in the accent colour, problems in the second one;
  buttons one style and 44 px high (48 px tap areas), side by side in `.settings-actions`; rows ("›", switches, chips, the starting life) 48 px
  with a line under each, labels 1rem, chips 0.875rem. **Leave the group** stands a section's distance below Share.
- **Share:** "Same Wi-Fi" and "By file" are its parts (h3). The connection log is a small part of Same Wi-Fi: the line "Connection log: 17
  lines" and Copy, Send, Clear.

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
  is no way back to "no alias" any more; nobody needed it.
- **Leaving** asks for the group's name to be typed (as GitHub does before deleting a repository), the name shown in the dialog: **Leave**
  is greyed out until it matches, then Enter leaves too. Letter for letter, capitals and accents included (Norman: "the letters must match
  1:1, otherwise it's pointless"); only spaces at the ends and the kind of apostrophe (' and ’, which an iPhone swaps by itself) don't count.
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
- **Polish (et-34)**, from the polish audit (`mockups/polish-audit.html`, P8 and P9), with Norman's "use good default decisions"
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
- **Hardened (et-35, 2026-12-18)**, from the night tester's findings E4-1 to E4-8 (E4-9, Back at the table, stays a question for Norman).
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
