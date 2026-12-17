import { allows, fieldsOf, isTime, kindOf, type Kind, type Records } from './fields'
import { canonical, isFields, type Fields } from './values'

/** Which version of a field wins when two phones share. The rules are under "Which version wins" in docs/data-and-sync.md. */

/** When a field was last edited, and whether its owner did it. Nobody overrides an owner. */
export interface Edit {
  time: number
  byOwner: boolean
  /**
   * Only on a deck that got a new owner: when it got them. Edits made before, under an earlier owner, lose against it and against every
   * edit after it, whoever made them.
   */
  since?: number
}

/** A record as it is stored and shared: with the last edit of each field. */
export type Stored<K extends Kind = Kind> = Records[K] & { edits: Record<string, Edit> }

const NEVER: Edit = { time: 0, byOwner: false }

/** The winning version of every field. The same on every phone, whatever came first. It is `mine` itself if nothing of theirs won. */
export function merge<K extends Kind>(mine: Stored<K>, theirs: Stored<K>): Stored<K> {
  // A deck deleted for good wins whole over a version that isn't, whatever the times, so that nothing brings it back.
  if (isGone(mine) !== isGone(theirs)) return isGone(mine) ? mine : theirs
  const merged: Fields = { ...mine }
  const edits = { ...mine.edits }
  let changed = false
  for (const [name, { join, empty }] of fieldsOf(kindOf(mine.id)!)) {
    if (join) {
      // A record stored before the field existed doesn't have it.
      const [value, edit] = [join(valueOf(mine, name) ?? empty, valueOf(theirs, name)), higher(mine.edits[name], theirs.edits[name])]
      if (edit === mine.edits[name] && canonical(value) === canonical(valueOf(mine, name))) continue
      merged[name] = value
      if (edit) edits[name] = edit
    } else if (beats(theirs, mine, name)) {
      merged[name] = valueOf(theirs, name)
      edits[name] = theirs.edits[name]
    } else continue
    changed = true
  }
  return changed ? ({ ...merged, edits } as Stored<K>) : mine
}

/** Above 0 if `x` ranks higher: made under a later owner, then by the owner, then newer. 0 for the same rank. */
function rank(x: Edit, y: Edit): number {
  return (x.since ?? 0) - (y.since ?? 0) || Number(x.byOwner) - Number(y.byOwner) || x.time - y.time
}

function higher(mine: Edit | undefined, theirs: Edit | undefined): Edit | undefined {
  return theirs && (!mine || rank(theirs, mine) > 0) ? theirs : mine
}

function beats(a: Stored, b: Stored, field: string): boolean {
  const order = rank(a.edits[field] ?? NEVER, b.edits[field] ?? NEVER)
  if (order !== 0) return order > 0
  const [one, other] = [valueOf(a, field), valueOf(b, field)]
  // Nearly always the same, and this is much faster than `canonical` for long games.
  if (JSON.stringify(one) === JSON.stringify(other)) return false
  return canonical(one) > canonical(other)
}

/** Only decks can be deleted for good. */
export const isGone = (record: Stored): boolean => typeof valueOf(record, 'goneAt') === 'number'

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
    if (edit.since !== undefined && !isTime(edit.since)) return null
    edits[name] = { time: edit.time as number, byOwner: edit.byOwner, ...(edit.since !== undefined && { since: edit.since as number }) }
  }
  return { ...record, edits } as unknown as Stored
}
