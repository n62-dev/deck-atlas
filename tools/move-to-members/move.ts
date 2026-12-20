/// <reference types="node" />
import { access, readFile, writeFile } from 'node:fs/promises'
import { isTime, kindOf, type Kind } from '../../src/core/fields'
import { merge, readStored, type Stored } from '../../src/core/merge'
import { FileProblem, unpack } from '../../src/sync/file'
import { groupId, readKey } from '../../src/sync/group-key'

/**
 * The reading half of moving the group (section 7 of docs/members-design.md): the old backup file and the old key in, a plain file of the
 * group's records out. It uses the app's own `unpack` and `readStored`. Nothing here may print what is in a record, or the key.
 */

/** What can go wrong, in words for Norman. Any other error is reported without its message, which could quote the data. */
export class Problem extends Error {}

/** A record as the new version will start from: its values, and for each field only when it was last edited. */
interface Moved {
  id: string
  edits: Record<string, number>
  [field: string]: unknown
}

export interface Output {
  format: 'move-to-members/1'
  from: string
  madeAt: number
  players: Moved[]
  decks: Moved[]
  games: Moved[]
  group: Moved | null
}

/** Fields the new version doesn't have, left out with their edit times. */
const DROPPED_FIELDS = ['phones']

export async function moveToMembers(
  inputPath: string, outputPath: string, askKey: () => Promise<string>, print: (line: string) => void,
): Promise<void> {
  // Before the key is asked for, so that nobody types it twice.
  if (await exists(outputPath)) throw new Problem('The output file exists already. This script never overwrites; choose another name or delete it.')
  const text = await readFile(inputPath, 'utf8').catch(() => {
    throw new Problem('The old backup file can’t be read. Check the path.')
  })

  const key = await readKey(await askKey())
  if (!key) throw new Problem('That is not a group key: it has a typo, or is not a key. Type it again.')

  const raw = await unpack(text, key).catch((error: unknown) => {
    if (error instanceof FileProblem) {
      throw new Problem(error.message === 'This file is from another group.'
        ? 'The key and the file do not fit: the file is from another group, or this is the key of another group.'
        : error.message)
    }
    throw error
  })

  const { output, lines } = convert(raw, await groupId(key))
  await writeFile(outputPath, JSON.stringify(output), { flag: 'wx', mode: 0o600 })
  lines.forEach(print)
}

/** Only counts in `lines`, never content. */
function convert(raw: unknown[], from: string): { output: Output; lines: string[] } {
  const stored = new Map<string, Stored>()
  const unreadable = new Map<string, number>()
  let joined = 0
  const count = (reason: string) => unreadable.set(reason, (unreadable.get(reason) ?? 0) + 1)

  for (const item of raw) {
    const record = readStored(item)
    if (!record) {
      count(why(item))
      continue
    }
    const before = stored.get(record.id)
    if (before) joined++
    stored.set(record.id, before ? merge(before, record) : record)
  }

  const output: Output = { format: 'move-to-members/1', from, madeAt: Date.now(), players: [], decks: [], games: [], group: null }
  const dropped = { byOwner: 0, since: 0, phones: 0 }
  for (const record of stored.values()) {
    const kind = kindOf(record.id) as Kind
    const moved: Moved = { id: record.id, edits: {} }
    for (const [name, value] of Object.entries(record)) {
      if (name === 'id' || name === 'edits') continue
      if (DROPPED_FIELDS.includes(name)) {
        if (Object.keys(value as object).length > 0) dropped.phones++
        continue
      }
      moved[name] = value
      const edit = record.edits[name]
      if (edit) moved.edits[name] = edit.time
    }
    for (const [name, edit] of Object.entries(record.edits)) {
      if (DROPPED_FIELDS.includes(name)) continue
      if (edit.byOwner) dropped.byOwner++
      if (edit.since !== undefined) dropped.since++
    }
    if (kind === 'group') output.group = moved
    else output[kind].push(moved)
  }

  const kept = output.players.length + output.decks.length + output.games.length + (output.group ? 1 : 0)
  const lines = [
    `Records read: ${raw.length}`,
    `Kept: ${output.players.length} players, ${output.decks.length} decks, ${output.games.length} games, ${output.group ? 'the group record' : 'no group record'} (${kept} in all)`,
    ...(joined ? [`Joined into one because their id came twice: ${joined}`] : []),
    `Unreadable and left out: ${raw.length - kept - joined}${[...unreadable].map(([reason, n]) => `\n  ${n} × ${reason}`).join('')}`,
    `Dropped from the kept records: ${dropped.byOwner} “edited by the owner” marks, ${dropped.since} “since” marks, the phones of ${dropped.phones} players`,
  ]
  return { output, lines }
}

/** Why the app's `readStored` turned a record down. It only says no, so this looks again, and tells nothing but the reason. */
function why(item: unknown): string {
  const record = typeof item === 'object' && item !== null && !Array.isArray(item) ? (item as Record<string, unknown>) : null
  if (!record) return 'not a record'
  if (typeof record.id !== 'string' || record.id.length > 100) return 'no usable id'
  if (!kindOf(record.id)) return 'a kind of record this version doesn’t know'
  if (typeof record.edits !== 'object' || record.edits === null || Array.isArray(record.edits)) return 'no edit times'
  const edits = Object.values(record.edits as Record<string, unknown>)
  if (edits.some(edit => typeof edit !== 'object' || edit === null || !isTime((edit as { time?: unknown }).time))) return 'an edit time that isn’t valid'
  return 'a field value that isn’t allowed'
}

async function exists(path: string): Promise<boolean> {
  return access(path).then(() => true, () => false)
}
