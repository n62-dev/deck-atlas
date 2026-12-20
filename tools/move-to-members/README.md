# move-to-members

The reading half of moving the group to the members version (section 7 of `docs/members-design.md`). It opens the old backup file with
the old group key and writes the group's records to one plain JSON file. It is run once, by Norman, on his own laptop.

## Run it

```
npm run move-to-members -- <old backup file> <output file>
```

1. It checks that the output file doesn't exist. It never overwrites; choose a new name.
2. It asks for the old group key at a prompt that shows nothing while you type. The key is never an argument or an environment variable, so it
   doesn't end up in the shell history or in a log. Paste it or type it, then Enter. (It needs a real terminal.)
3. It says plainly if the text isn't a key, or if the key and the file don't fit (the file is from another group), or if the file is
   damaged.
4. It prints only counts: records read, kept per kind, unreadable ones by reason, and what was dropped. Never a name, a note, the key or
   anything worked out from it.

## What it writes

`{ format: "move-to-members/1", from, madeAt, players, decks, games, group }`:

- `from` is the old group's id, `madeAt` the time it was made (milliseconds since 1970, like every time in a record), `group` the
  group's record or `null` if the file has none.
- Each record keeps its `id`, its values and `edits`: for each field only the time of its last edit.
- Dropped: `byOwner` and `since` of every edit, a player's `phones`, and anything that isn't a field of the record.
- The file has mode 0600 (only you can read it).

**The output holds the group's data unencrypted. Delete it after the move** (and the old backup file, if it isn't needed any more). Don't
commit it, send it or leave it in a synced folder.

The new format doesn't exist yet, so nothing here invents it. The second half, turning this file into the new starting file, waits until
it does.

## How it reuses the app's code

The app is TypeScript with imports that have no `.ts` ending, which Node can't run as it is. `run.mjs` loads `move.ts` with Vite's
`runnerImport`: no new dependency, nothing built or copied. `readStored` and `merge` (`src/core/merge.ts`) are the app's own files, kept for this script only since the
switch-over (M6a); `unpack` and `readKey` are the old app's `file.ts` and `group-key.ts`, which moved here as `old-file.ts` and `old-key.ts` when the app stopped using them.

Every record goes through `readStored`, so it is checked exactly as the app checks it. One it turns down is counted, with a reason that
says nothing of its content, and left out; the rest goes on. A record whose id comes twice is joined with `merge`, as the app would.

## Tests

`npm test` runs `move.test.ts` on a made-up group and a made-up key. Never run the script on the group's real backup anywhere but on
Norman's own laptop, by Norman.
