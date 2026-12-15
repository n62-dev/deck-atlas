import { canonical, type Change } from '../core/changes'
import { kindOf } from '../core/fields'
import { isUsable, workOut, type Conflict } from '../core/merge'
import type { Database } from './database'

/** What saving changes did, for the summary after an import. Records are given by id. */
export interface Saved {
  added: string[]
  changed: string[]
  /** Known records that are deleted and got an edit: deleted elsewhere, or deleted here and edited elsewhere. */
  deleted: string[]
  /** Only those that the new changes are part of. */
  conflicts: Conflict[]
}

/** Adds changes and brings their records up to date. Call it inside a transaction, so that both happen or neither. */
export async function save(db: Database, changes: Change[]): Promise<Saved> {
  await db.changes.bulkAdd(changes)
  return workOutRecords(db, [...new Set(changes.map(change => change.record))], changes)
}

export async function workOutAll(db: Database): Promise<void> {
  await workOutRecords(db, (await db.changes.orderBy('record').uniqueKeys()) as string[], [])
}

/** Every change this version can show, by record. */
export async function usableChanges(db: Database, records: string[]): Promise<Map<string, Change[]>> {
  const byRecord = new Map<string, Change[]>(records.map(record => [record, []]))
  for (const change of await db.changes.where('record').anyOf(records).toArray()) {
    if (isUsable(change, db.schema)) byRecord.get(change.record)!.push(change)
  }
  return byRecord
}

async function workOutRecords(db: Database, ids: string[], added: Change[]): Promise<Saved> {
  const saved: Saved = { added: [], changed: [], deleted: [], conflicts: [] }
  const isNew = new Set(added.map(change => change.id))
  const edited = new Set(added.filter(change => !change.imported).map(change => change.record))

  for (const [id, changes] of await usableChanges(db, ids)) {
    const { record, conflicts } = workOut(id, changes)
    if (!record) continue
    const table = db.table(kindOf(id)!)
    const before: unknown = await table.get(id)
    await table.put(record)

    if (!before) saved.added.push(id)
    else if (canonical(before) !== canonical(record)) saved.changed.push(id)
    if (before && record.deletedAt !== null && edited.has(id)) saved.deleted.push(id)
    saved.conflicts.push(...conflicts.filter(({ open }) => open.some(change => isNew.has(change.id))))
  }
  return saved
}
