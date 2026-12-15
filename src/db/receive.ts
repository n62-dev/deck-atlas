import { kindOf, type Kind } from '../core/fields'
import { merge, readStored, type Stored } from '../core/merge'
import { canonical } from '../core/values'
import type { Database } from './database'

const KINDS: Kind[] = ['players', 'decks', 'games']

/** What an exchange brought: how many records of each kind are new or changed. */
export interface Received {
  added: Record<Kind, number>
  changed: Record<Kind, number>
  /** Left out, because this version can't read them. */
  unreadable: number
}

/** Everything this phone gives to others. */
export async function everything(db: Database): Promise<Stored[]> {
  return db.transaction('r', db.tables, async () => (await Promise.all(KINDS.map(kind => db.records(kind).toArray()))).flat())
}

/** Takes in records from another phone: all of them or, if something fails, none. */
export async function receive(db: Database, incoming: unknown[]): Promise<Received> {
  const records = incoming.map(readStored).filter(record => record !== null)
  const received: Received = {
    added: { players: 0, decks: 0, games: 0 },
    changed: { players: 0, decks: 0, games: 0 },
    unreadable: incoming.length - records.length,
  }
  await db.transaction('rw', db.tables, async () => {
    for (const record of records) {
      const kind = kindOf(record.id)!
      const mine = await db.records(kind).get(record.id)
      const merged = mine ? merge(mine, record) : record
      if (mine && canonical(mine) === canonical(merged)) continue
      await db.records(kind).put(merged)
      received[mine ? 'changed' : 'added'][kind]++
    }
  })
  return received
}
