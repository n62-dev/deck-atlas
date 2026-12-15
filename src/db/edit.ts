import { allows, fieldsOf, kindOf, type Kind, type Records } from '../core/fields'
import type { Edit, Stored } from '../core/merge'
import { isOwner, mayEdit } from '../core/permission'
import type { Fields } from '../core/values'
import type { Database } from './database'

type Values<K extends Kind> = Partial<Omit<Records[K], 'id'>>

/** What can still change later. A finished game is final, except for how it was won and its description. */
export interface Editable {
  players: Values<'players'>
  decks: Values<'decks'>
  games: Pick<Values<'games'>, 'winningMove' | 'winningMoveType' | 'note'>
}
const EDITABLE_IN_GAMES = ['winningMove', 'winningMoveType', 'note']

/** Adds a player, a deck or a finished game and returns its id. Fields that aren't given start empty. */
export async function create<K extends Kind>(db: Database, kind: K, values: Values<K>): Promise<string> {
  const record: Fields = { id: `${kind}/${crypto.randomUUID()}` }
  for (const [name, { empty }] of fieldsOf(kind)) record[name] = (values as Fields)[name] ?? empty
  check(kind, record)

  await db.transaction('rw', db.tables, async () => {
    const byOwner = kind === 'decks' && isOwner(record as unknown as Records['decks'], await me(db), await db.players.toArray())
    const edit: Edit = { time: Date.now(), byOwner }
    const edits = Object.fromEntries(fieldsOf(kind).map(([name]) => [name, edit]))
    await db.records(kind).add({ ...record, edits } as unknown as Stored)
  })
  return record.id as string
}

/** Sets fields of a record. Pass only what the person changed, because each of these wins over what others set before. */
export async function edit<K extends Kind>(db: Database, id: string, values: Editable[K]): Promise<void> {
  const kind = kindOf(id)
  if (!kind) throw new Error(`${id} isn't a record.`)
  check(kind, values)

  await db.transaction('rw', db.tables, async () => {
    const record = await db.records(kind).get(id)
    if (!record) throw new Error(`${id} doesn't exist.`)
    const byOwner = await allowedAsOwner(db, record, Object.keys(values))

    const edits = { ...record.edits }
    for (const name of Object.keys(values)) {
      const before = edits[name]
      // Never below what it replaces, in time or rank, or the next exchange would undo it.
      edits[name] = { time: Math.max(Date.now(), (before?.time ?? 0) + 1), byOwner: byOwner || (before?.byOwner ?? false) }
    }
    await db.records(kind).put({ ...record, ...values, edits } as Stored)
  })
}

/** Whether this phone's person edits it as the owner. Throws if they may not edit it at all. */
async function allowedAsOwner(db: Database, record: Stored, names: string[]): Promise<boolean> {
  if ('result' in record) {
    if (names.some(name => !EDITABLE_IN_GAMES.includes(name))) throw new Error('A finished game is final.')
    return false
  }
  const [person, players] = [await me(db), await db.players.toArray()]
  if (!mayEdit(record, person, players)) throw new Error('Only the owner can change this.')
  return isOwner(record, person, players)
}

function check(kind: Kind, values: Fields | object) {
  const wrong = Object.entries(values).find(([name, value]) => name !== 'id' && !allows(kind, name, value))
  if (wrong) throw new Error(`${kind} can't have this ${wrong[0]}.`)
}

async function me(db: Database): Promise<string | null> {
  return (await db.own.get('own'))?.me ?? null
}
