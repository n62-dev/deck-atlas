import { kindOf } from './fields'
import { wellFormed } from './replay'
import { isFields, type Fields } from './values'

/**
 * The starting file (section 7 of docs/members-design.md): a plain file that starts a group with the records it already has, made by the
 * moving script. No key, no signature and no group id (the app makes the group at the start). One entry for each record, with its id as it
 * was (games point at players and decks by id), all its fields in the new format, and the time of its newest edit. Deleted and merged records
 * stay (`deletedAt`, `goneAt`, `mergedInto`). `edits`, `byOwner`, `since` and a player's `phones` are not in it.
 * Everything in it is checked as the replay checks an edit, so every phone works out the same bytes and the same hashes from it.
 */

export const STARTING_FORMAT = 'deck-atlas-start/1'
/** More than any group will have; the file is read whole. */
export const MAX_START_RECORDS = 200_000

export interface StartingRecord {
  /** Its id, unchanged: `players/…`, `decks/…`, `games/…` or `group/this`. */
  id: string
  /** The newest edit time the record had, never later than the day of the move. */
  time: number
  /** All its fields, none left to a default except those the kind allows to be left out. */
  fields: Fields
}

export interface StartingFile {
  format: typeof STARTING_FORMAT
  /** The suite of the new group's keys; the app checks that it knows it. */
  suite: number
  records: StartingRecord[]
}

const isId = (value: unknown): value is string => typeof value === 'string' && value.length >= 1 && value.length <= 100

/**
 * The file, if it is a starting file; null otherwise, and never a throw. A fresh object with only the known parts, in id order, so the same
 * records are the same file. Records are turned down as a whole file: a file with one bad record is not used (it would start a group with a
 * game that points at nothing). `now` is the time of the phone reading it; a record dated after it is refused.
 */
export function readStartingFile(raw: unknown, now: number): StartingFile | null {
  if (!isFields(raw) || raw.format !== STARTING_FORMAT || !Number.isSafeInteger(raw.suite) || (raw.suite as number) < 1) return null
  if (!Array.isArray(raw.records) || raw.records.length > MAX_START_RECORDS) return null
  const ids = new Set<string>()
  const records: StartingRecord[] = []
  for (const entry of raw.records as unknown[]) {
    if (!isFields(entry) || !isId(entry.id) || ids.has(entry.id) || !kindOf(entry.id)) return null
    const { id, time, fields } = entry
    if (!Number.isSafeInteger(time) || (time as number) < 0 || (time as number) > now || !isFields(fields)) return null
    // As the replay asks of a record's first edit: only fields the kind has, with allowed values, and every one that has no default.
    if (!wellFormed({ record: id, fields, create: true })) return null
    ids.add(id)
    records.push({ id, time: time as number, fields: Object.fromEntries(Object.keys(fields).sort().map(name => [name, fields[name]])) })
  }
  return { format: STARTING_FORMAT, suite: raw.suite as number, records: records.sort((a, b) => (a.id < b.id ? -1 : 1)) }
}

