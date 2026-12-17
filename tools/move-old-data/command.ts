/// <reference types="node" />
import { readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pack } from '../../src/sync/file'
import { newKey } from '../../src/sync/group-key'
import { differences } from './compare'
import { groupRecord, move, Stop } from './move'

const REPO = fileURLToPath(new URL('../..', import.meta.url))

/** Turns the backup into a file for the app, in the home folder, and tells about it. Throws a `Stop` without writing anything. */
export async function run(backup: string | undefined, groupName: string | undefined): Promise<void> {
  if (!backup || !groupName) throw new Stop('Add the path of the backup and the group’s name: node tools/move-old-data/run.mjs backup.json "Friday table"')
  const folder = homedir()
  if (isInRepo(folder)) throw new Stop(`${folder} is inside this repo, where the file could be committed.`)

  const now = new Date()
  const group = groupRecord(groupName, now.getTime())
  const moved = move(read(backup), now.getTime())
  const { players, decks, games, leftBehind } = moved
  const different = differences(moved)
  if (different.length > 0) throw new Stop(`Games and wins don't match the old standings:\n${different.join('\n')}`)

  const key = await newKey()
  const file = join(folder, `deck-atlas-moved-${now.toLocaleString('sv').replace(/\D/g, '-')}.txt`)
  writeFileSync(file, await pack([...players, ...decks, ...games, group], key), { flag: 'wx' }) // never over another file

  console.log(`${group.name}: ${players.length} players, ${decks.length} decks, ${games.length} games`)
  console.log('Games and wins match the old standings.')
  if (leftBehind.length > 0) console.log(`Left behind:\n${leftBehind.map(line => `  ${line}`).join('\n')}`)
  console.log(`\nFile:      ${file}\nGroup key: ${key}\n\nThey belong together: every run makes a new group.`)
  console.log('Next, on your phone: join with this key in Settings, then tap “Open a file” there and pick this file. See docs/moving-day.md.')
}

function read(path: string): string {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    throw new Stop(`Can't read ${path}.`)
  }
}

function isInRepo(folder: string): boolean {
  const path = relative(realpathSync(REPO), realpathSync(folder))
  return path.split('/')[0] !== '..' && !isAbsolute(path)
}
