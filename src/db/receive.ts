import { readChange, type Change } from '../core/changes'
import { allows } from '../core/fields'
import { signatureCheck } from '../core/signing'
import type { Database } from './database'
import { save, type Saved } from './work-out'

export const ONE_DAY = 24 * 60 * 60 * 1000

/** What an import did, and how many changes were special. */
export interface Received extends Saved {
  /** Left out: not the shape of a change, a value that isn't allowed, or a wrong signature (also from another group). */
  broken: number
  /** Left out: dated more than a day ahead of this phone's clock. */
  tooFarAhead: number
  /** Kept and passed on, but only shown once this app is updated. */
  needUpdate: number
}

/** Takes in changes from another phone. Their order doesn't matter, and known ones are skipped. */
export async function receive(db: Database, incoming: unknown[]): Promise<Received> {
  const read = incoming.map(readChange).filter(change => change !== null)
  const fresh = await unknownOnes(db, read)

  const isSigned = signatureCheck(db.group)
  const trusted = await Promise.all(fresh.map(async change =>
    (change.schema > db.schema || allows(change.record, change.field, change.value)) && (await isSigned(change))
  ))
  const good = fresh.filter((_, index) => trusted[index])
  const latest = Date.now() + ONE_DAY
  const accepted = good.filter(change => change.time <= latest)

  // Asked again, in case another import finished since.
  const saved = await db.transaction('rw', db.tables, async () => save(db, await unknownOnes(db, accepted)))
  return {
    ...saved,
    broken: incoming.length - read.length + fresh.length - good.length,
    tooFarAhead: good.length - accepted.length,
    needUpdate: accepted.filter(change => change.schema > db.schema).length,
  }
}

async function unknownOnes(db: Database, changes: Change[]): Promise<Change[]> {
  const byId = new Map(changes.map(change => [change.id, change]))
  for (const id of await db.changes.where('id').anyOf([...byId.keys()]).primaryKeys()) byId.delete(id)
  return [...byId.values()]
}
