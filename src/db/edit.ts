import { Dexie } from 'dexie'
import type { Change } from '../core/changes'
import { allows, fieldsOf, kindOf, type Kind, type Records } from '../core/fields'
import { replacedBy } from '../core/merge'
import { sign } from '../core/signing'
import type { Database } from './database'
import { save, usableChanges } from './work-out'

type Values<K extends Kind> = Partial<Omit<Records[K], 'id'>>

/** Adds a player or a deck and returns its id. Fields that aren't given start empty. */
export async function create<K extends Kind>(db: Database, kind: K, values: Values<K>): Promise<string> {
  const id = `${kind}/${crypto.randomUUID()}`
  const empty = fieldsOf(kind).flatMap(([name, field]) => (field.empty === undefined ? [] : [[name, field.empty]]))
  await edit(db, id, { ...Object.fromEntries(empty), ...values })
  return id
}

/**
 * Sets fields of a record. Pass only what the person changed: every field given here becomes an edit, settles a
 * conflict in that field, and wins over what others set before.
 */
export async function edit(db: Database, id: string, values: Values<'players'> | Values<'decks'>): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const before = (await usableChanges(db, [id])).get(id)!
    const newest = await db.changes.orderBy('time').last()
    const drafts = Object.entries(values).map(([field, value]) =>
      ({ record: id, field, value, replaces: replacedBy(before, field, false) })
    )
    // Later than everything this phone knows, also when its clock is slow.
    const time = Math.max(Date.now(), (newest?.time ?? 0) + 1)
    await save(db, await signAll(db, drafts, time, false))
    if (!(await db.table(kindOf(id)!).get(id))) throw new Error(`${id} doesn't exist or misses a field it needs.`)
  })
}

export type Draft = Pick<Change, 'record' | 'field' | 'value' | 'replaces'>

/** Makes this phone's next changes. Inside the transaction that saves them, so no number is used twice. */
export async function signAll(db: Database, drafts: Draft[], time: number, imported: boolean): Promise<Change[]> {
  const wrong = drafts.find(({ record, field, value }) => !allows(record, field, value))
  if (wrong) throw new Error(`${wrong.record} can't have this ${wrong.field}.`)

  const { device, privateKey } = (await db.own.get('own'))!
  const last = await db.changes.where('[device+seq]').between([device, Dexie.minKey], [device, Dexie.maxKey]).last()
  const changes = drafts.map((draft, index) => ({
    ...draft, id: crypto.randomUUID(), device, seq: (last?.seq ?? 0) + 1 + index, time, imported, schema: db.schema,
  }))
  // Signing isn't part of the database, so the transaction has to be kept open for it.
  return Dexie.waitFor(Promise.all(changes.map(change => sign(change, privateKey, db.group))))
}
