# Moving day

Norman's checklist for moving the group from the old page into Deck Atlas, once, in order. Why it goes this way is in "Moving over from the
old page" in [data-and-sync.md](data-and-sync.md#moving-over-from-the-old-page). Made-up names here: the group "Friday table" with Wren, Tobin,
Isolde, Caspian and Fenn.

**Never** put the old backup, the file the script writes or the group key into this repo, a commit, an issue, a chat with an agent or a group
chat. The script's messages quote names too.

## Before

- [ ] The phone checks in "Norman's part" of [PLAN.md](../PLAN.md) have passed, and the rest of step 8 is done (the "unofficial fan content"
      notice). The last CI run on `main` is green, so `atlas.n62.dev` has the version to move with.
- [ ] Everyone's phone has that version: open the app with internet, and if "New version" shows, tap **Update** (it isn't
      offered during a game).
- [ ] Every phone that is in a test group leaves it: Settings → the group → **Leave the group** (red), then type the group's name exactly as
      shown, capitals included, and tap **Leave**. Leaving deletes the test group's decks and games from that phone, so first check that
      every game played in the app is also on the old page. (A phone can be in several groups since et-28, but a test group left on it
      only gets in the way.)
- [ ] Everything is entered on the old page, and every game there has a winner or is a draw (the script stops on one that hasn't). Then make
      **a last backup** on the old page. From now on nobody enters anything there.
- [ ] A private folder for the day on the computer, outside this repo and not synced anywhere shared, for example `~/moving-day/`. The backup
      goes there. The group key goes into your password manager, nowhere else.

## The run

On the computer, in this repo's folder (after `npm ci`):

```sh
node tools/move-old-data/run.mjs ~/moving-day/old-backup.json "The group's name"
```

- The group's name in double quotes, 1 to 40 characters. Everyone sees it under "Deck Atlas", and anyone can rename it later in Settings.
- It prints the name with the numbers of players, decks and games, "Games and wins match the old standings.", what was left behind (deleted or
  cancelled games, Planechase marks, who went first: expected), then **File:** and **Group key:**, and what to do next.
- "Stopped, no file was written." names the game and the seat. Fix it on the old page, make a new backup, run again.
- The file is in your home folder (`deck-atlas-moved-….txt`). Copy the key into the password manager, then close the terminal.
- File and key belong together: every run makes a new group. If you ran it twice, use the newest file with the key printed with it, and
  delete the other file.

## On your phone

Do it on the Fairphone: an iPhone opens files less easily (see below).

1. Bring the file to the phone: a USB cable, or send it to yourself. It is encrypted with the key, so never send the key with it.
2. In the app: Settings → the **+** at the top right → **Type a key**, type the key into "The group's key", **Join**. Spaces and capitals
   don't matter; a typo is caught.
3. Under **Pick your alias**: **Open a file** and pick the file. It says right under the button "New: … games, … decks, … players, the
   group's name."
4. **Pick your alias** → tap your name, then **That's me**. Never "+ New alias" for someone who is in the list, and never "Start a new
   group".

## Checking

In Chronicle on your phone, next to the old page's standings:

- "N games on M nights": N is the old page's number of finished games, draws included.
- **Players:** each "wins of games" (for example "2 of 6") is the old page's, less the draws that player was in. The app leaves draws out of the
  ranking ([chronicle-design.md](chronicle-design.md)), the old page counted them as games.
- **Decks:** the app counts only the owner's games with a deck. Compare with the old page's "owner only", less the draws in which the owner
  played that deck.
- Percentages and places differ on purpose: the app ranks by the win rate at a table of 4, and only from 5 games; below "Fewer than 5 games"
  there is only the record. The old "+/−" is gone.

The script compared all of this before it wrote the file. This check is that the app shows the same. If it doesn't, stop here and don't invite
anyone (see "If something goes wrong").

## Inviting the others

Best at the table, everyone on the same Wi-Fi (or your phone's hotspot), with your app open in Settings → the group. Show the key there:
**Invite → Show the key** shows it with its QR code.

Each person:

| | Android | iPhone |
|---|---|---|
| **Install** | open `atlas.n62.dev` in the browser, menu → "Add to Home screen" or "Install app" | open `atlas.n62.dev` in Safari, Share → "Add to Home Screen" |
| **Open** | the app from the home screen | the app from the Home Screen. Everything happens inside it, never in Safari: Safari keeps its own storage |
| **Join** | Settings → the **+** at the top right → **Scan a QR code**, point it at your code; or **Type a key**, type it and tap Join | the same, inside the app. Not with the Camera app: it opens Safari |
| **Get the data** | comes over the Wi-Fi: "Local network: Connected to 1 phone"; if not, **Search again** on both, or you **Send a file** and they **Open a file** (under Pick your alias) | the same; a file has to be saved to Files first |
| **Pick your alias** | tap their own name, then **That's me** | the same |

The first start asks whether the phone has an OLED screen; either answer is fine and can be changed in Settings. Someone with two phones picks
the same name on both: the list says "on 1 other phone", and the app asks once more ("Yes, that's me"). Someone who isn't at the table gets `atlas.n62.dev` and the key in a message to them alone, and
their data from anyone over the Wi-Fi later, or a file.

## After

- [ ] Close the old page: everyone agrees to enter nothing there any more (Norman, 2026-12-17: just agree, no code).
- [ ] Send yourself a file from the app (**Send a file**) and keep it in the private folder: the first backup of the new group.
- [ ] Archive the old `../deck-atlas` folder privately: zip it (with the old backups and the file the script wrote) somewhere private,
      outside this repo, then delete the folder and the loose copies. The key stays in the password manager.
- [ ] Ask an agent to delete `tools/move-old-data/` as PLAN.md step 8 says: with it go the first test in `e2e/chronicle.spec.ts`, which runs
      the script, its line in `tsconfig.node.json` and the "Running it" part of data-and-sync.md. Then step 8 is ticked.

## If something goes wrong

- **The script stopped:** nothing was written. Fix the game it names on the old page, make a new backup, run again.
- **"This file is from another group."** The file and the key come from different runs. Use the key printed with that file.
- **Chronicle doesn't match the old page:** keep the old page as it is, invite nobody, and start over once the cause is found. Describe the
  difference to an agent without the group's data.
- **A wrong name was tapped:** Settings → the group → the pencil after the alias, then the right name and **That's me**.
- **Starting over** (only on moving day, before a game is played in the new group, since it is lost):
  1. On every phone that joined, yours included: Settings → the group → **Leave the group** (not offered during a game), type the group's
     name exactly as shown, **Leave**. On an iPhone inside the installed app. The old page and the backup still have everything.
  2. On the computer: delete the file the script wrote.
  3. Run the script again: a new file and a new key. Start again at "On your phone".

  A phone that didn't leave keeps the old group. It can't mix with the new one (another key), but its owner sees the wrong group until they
  leave and join again.
