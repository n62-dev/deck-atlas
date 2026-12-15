import { vi } from 'vitest'
import { SCHEMA, type Change } from '../core/changes'
import { openDatabase, type Database } from './database'
import { create } from './edit'
import { receive } from './receive'

/** Simulated phones for tests: each is a database of its own, all in one group unless another is given. */

export function phone({ group = 'made-up group', schema = SCHEMA } = {}): Promise<Database> {
  return openDatabase(group, crypto.randomUUID(), schema)
}

export async function phones(count: number): Promise<Database[]> {
  return Promise.all(Array.from({ length: count }, () => phone()))
}

/** Sets the clock that the next actions see, on an evening in December 2026 unless a date is given. */
export function at(clock: string, date = '2026-12-18') {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${date}T${clock}`) })
}

/** What an exported file will hold: every change the phone knows. */
export async function fileOf(db: Database): Promise<Change[]> {
  return JSON.parse(JSON.stringify(await db.changes.toArray()))
}

export async function send(from: Database, to: Database) {
  return receive(to, await fileOf(from))
}

export async function exchange(a: Database, b: Database) {
  await send(a, b)
  await send(b, a)
}

/** A player with one deck on the first phone, which the others import. Returns the deck's id. */
export async function sharedDeck(first: Database, ...others: Database[]): Promise<string> {
  const player = await create(first, 'players', { name: 'Ada' })
  const deck = await create(first, 'decks', { player, commander: 'Cog Regent' })
  for (const other of others) await send(first, other)
  return deck
}

/** The records a phone shows. */
export async function shown(db: Database) {
  return { players: await db.players.orderBy('id').toArray(), decks: await db.decks.orderBy('id').toArray() }
}
