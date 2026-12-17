import { Dexie, RangeSet, type ObservabilitySet } from 'dexie'
import { kindOf, type Kind } from '../core/fields'
import { merge, readStored, type Stored } from '../core/merge'
import type { Database } from './database'

const KINDS: Kind[] = ['players', 'decks', 'games', 'group']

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

/**
 * The same, a few records at a time, for sharing over Wi-Fi: reading years of games at once would hold up a running game. Each piece is read
 * on its own, so a record that changes meanwhile may come in its older version; it is passed on anyway once it is saved (`onSaved`).
 */
export async function* inPieces(db: Database, size: number): AsyncGenerator<Stored[]> {
  for (const kind of KINDS) {
    for (let last: string | null = null; ; ) {
      const table = db.records(kind)
      const piece: Stored[] = await (last === null ? table.orderBy('id') : table.where('id').above(last)).limit(size).toArray()
      if (piece.length) yield piece
      if (piece.length < size) break
      last = piece[piece.length - 1].id
    }
  }
}

/** Takes in records from another phone: all of them or, if something fails, none. */
export async function receive(db: Database, incoming: unknown[]): Promise<Received> {
  const records = incoming.map(readStored).filter(record => record !== null)
  const received: Received = {
    added: { players: 0, decks: 0, games: 0, group: 0 },
    changed: { players: 0, decks: 0, games: 0, group: 0 },
    unreadable: incoming.length - records.length,
  }
  await db.transaction('rw', db.tables, async () => {
    for (const record of records) {
      const kind = kindOf(record.id)!
      const mine = await db.records(kind).get(record.id)
      const merged = mine ? merge(mine, record) : record
      if (merged === mine) continue
      await db.records(kind).put(merged)
      received[mine ? 'changed' : 'added'][kind]++
    }
  })
  return received
}

/**
 * Calls back with the records that were just saved, by an edit or from another phone, and returns how to stop it. It stays quiet when
 * nothing changed, so phones that pass on what they get don't go on forever.
 */
export function onSaved(db: Database, listener: (records: Stored[]) => void): () => void {
  const saved = async (parts: ObservabilitySet) => {
    const records: Stored[] = []
    for (const kind of KINDS) {
      const ids = parts[`idb://${db.name}/${kind}/`]
      if (!ids) continue
      for (const { from, to } of RangeSet(ids)) records.push(...(await db.records(kind).where('id').between(from, to, true, true).toArray()))
    }
    if (records.length) listener(records)
  }
  Dexie.on('storagemutated', saved)
  return () => Dexie.on.storagemutated.unsubscribe(saved)
}
