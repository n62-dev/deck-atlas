import { canonical, type Change } from './changes'
import { allows, fieldsOf, kindOf, type Records } from './fields'

/** Works out records from changes. The rules and examples are under "Conflict rules" in docs/data-and-sync.md. */

/** People set a field to different values without knowing of each other. */
export interface Conflict {
  record: string
  field: string
  /** One change for each value, the one in use first. */
  open: Change[]
}

/** Whether this version can show a change. Others are kept and passed on. */
export function isUsable(change: Change, schema: number): boolean {
  return change.schema <= schema && allows(change.record, change.field, change.value)
}

/** The record that these usable changes make, or null as long as a needed field is missing. */
export function workOut(id: string, changes: Change[]): { record: Records[keyof Records] | null; conflicts: Conflict[] } {
  const kind = kindOf(id)
  if (!kind) return { record: null, conflicts: [] }

  const record: Record<string, unknown> = { id }
  const conflicts: Conflict[] = []
  for (const [field, { empty }] of fieldsOf(kind)) {
    const ofField = changes.filter(change => change.field === field).sort(strongestFirst)
    record[field] = ofField.length > 0 ? ofField[0].value : empty

    const values = new Map<string, Change>()
    for (const change of openOnes(ofField)) {
      const value = comparable(change)
      if (!change.imported && !values.has(value)) values.set(value, change)
    }
    if (values.size > 1) conflicts.push({ record: id, field, open: [...values.values()] })
  }
  const complete = Object.values(record).every(value => value !== undefined)
  return { record: complete ? (record as unknown as Records[keyof Records]) : null, conflicts }
}

/**
 * What a new change to a field replaces: everything open that this phone can show. An imported value replaces only
 * imported ones, so importing a backup doesn't settle a conflict.
 */
export function replacedBy(changes: Change[], field: string, imported: boolean): string[] {
  return openOnes(changes.filter(change => change.field === field))
    .filter(change => change.imported || !imported)
    .map(change => change.id)
}

function openOnes(changes: Change[]): Change[] {
  const replaced = new Set(changes.flatMap(change => change.replaces))
  return changes.filter(change => !replaced.has(change.id))
}

/** Edits before imported values, then the newest. The rest only makes sure that every phone picks the same one. */
function strongestFirst(a: Change, b: Change): number {
  if (a.imported !== b.imported) return a.imported ? 1 : -1
  if (a.time !== b.time) return b.time - a.time
  if (a.device !== b.device) return a.device > b.device ? -1 : 1
  return a.id > b.id ? -1 : 1
}

/** Two phones that both deleted a record agree, even though each stored its own time. */
function comparable({ field, value }: Change): string {
  return canonical(field === 'deletedAt' ? value !== null : value)
}
