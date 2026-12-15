import { allows, fieldsOf, isTime, kindOf, type Kind, type Records } from './fields'
import { canonical, isFields, type Fields } from './values'

/** Which version of a field wins when two phones share. The rules are under "Which version wins" in docs/data-and-sync.md. */

/** When a field was last edited, and whether its owner did it. Nobody overrides an owner. */
export interface Edit {
  time: number
  byOwner: boolean
}

/** A record as it is stored and shared: with the last edit of each field. */
export type Stored<K extends Kind = Kind> = Records[K] & { edits: Record<string, Edit> }

const NEVER: Edit = { time: 0, byOwner: false }

/** The winning version of every field. The same on every phone, whatever came first. It is `mine` itself if nothing of theirs won. */
export function merge<K extends Kind>(mine: Stored<K>, theirs: Stored<K>): Stored<K> {
  const won = fieldsOf(kindOf(mine.id)!).filter(([name]) => beats(theirs, mine, name))
  if (won.length === 0) return mine

  const merged: Fields = { ...mine }
  const edits = { ...mine.edits }
  for (const [name] of won) {
    merged[name] = valueOf(theirs, name)
    edits[name] = theirs.edits[name]
  }
  return { ...merged, edits } as Stored<K>
}

function beats(a: Stored, b: Stored, field: string): boolean {
  const [x, y] = [a.edits[field] ?? NEVER, b.edits[field] ?? NEVER]
  if (x.byOwner !== y.byOwner) return x.byOwner
  if (x.time !== y.time) return x.time > y.time
  const [one, other] = [valueOf(a, field), valueOf(b, field)]
  // Nearly always the same, and this is much faster than `canonical` for long games.
  if (JSON.stringify(one) === JSON.stringify(other)) return false
  return canonical(one) > canonical(other)
}

function valueOf(record: Stored, field: string): unknown {
  return (record as unknown as Fields)[field]
}

/** A record from another phone, or null if this version can't use it. Fields that this version doesn't know are left out. */
export function readStored(raw: unknown): Stored | null {
  const kind = isFields(raw) && typeof raw.id === 'string' && raw.id.length <= 100 ? kindOf(raw.id) : null
  if (!kind || !isFields(raw) || !isFields(raw.edits)) return null

  const record: Fields = { id: raw.id }
  const edits: Record<string, Edit> = {}
  for (const [name, { empty }] of fieldsOf(kind)) {
    const value = raw[name] === undefined ? empty : raw[name]
    if (!allows(kind, name, value)) return null
    record[name] = value

    const edit = raw.edits[name]
    if (edit === undefined) continue
    if (!isFields(edit) || !isTime(edit.time) || typeof edit.byOwner !== 'boolean') return null
    edits[name] = { time: edit.time as number, byOwner: edit.byOwner }
  }
  return { ...record, edits } as unknown as Stored
}
