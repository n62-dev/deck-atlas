import { allows, fieldsOf, joinPhones, kindOf, type Kind, type Records } from '../core/fields'
import { GROUP_ID } from '../core/records'
import { isGone, type Edit, type Stored } from '../core/merge'
import { isOwner, mayEdit, ownerOf } from '../core/permission'
import type { Fields } from '../core/values'
import type { Database } from './database'

type Values<K extends Kind> = Partial<Omit<Records[K], 'id'>>

/** `edit` refused: the record belongs to someone who uses the app, on another phone. Trying again won't help. */
export class NotOwner extends Error {
  /** The owner's name. */
  constructor(readonly owner: string) {
    super('Only the owner can change this.')
  }
}

/** What can still change later. A finished game is final, except for how it was won and its description. */
export interface Editable {
  players: Values<'players'>
  decks: Values<'decks'>
  games: Pick<Values<'games'>, 'winningMove' | 'winningMoveType' | 'note'>
  group: Values<'group'>
}
const EDITABLE_IN_GAMES = ['winningMove', 'winningMoveType', 'note']

/** Adds a player, a deck, a finished game or the group's name and returns its id. Fields that aren't given start empty. */
export async function create<K extends Kind>(db: Database, kind: K, values: Values<K>): Promise<string> {
  const record: Fields = { id: kind === 'group' ? GROUP_ID : `${kind}/${crypto.randomUUID()}` }
  for (const [name, { empty }] of fieldsOf(kind)) record[name] = (values as Fields)[name] ?? empty
  check(kind, record)

  await db.transaction('rw', db.tables, async () => {
    const own = await db.getOwn()
    // A game finished after leaving would otherwise go to the next group the phone joins.
    if (!own) throw new Error('This phone is in no group.')
    const byOwner = kind === 'decks' && isOwner(record as unknown as Records['decks'], own.me, await db.players.toArray())
    const edit: Edit = { time: Date.now(), byOwner }
    const edits = Object.fromEntries(fieldsOf(kind).map(([name]) => [name, edit]))
    await db.records(kind).add({ ...record, edits } as unknown as Stored)
  })
  return record.id as string
}

/**
 * Sets fields of a record. Pass only what the person changed, because each of these wins over what others set before. A deck that gets a new
 * owner starts anew: every field is edited, by the owner only if that is who moved it, and wins over every edit from before.
 */
export async function edit<K extends Kind>(db: Database, id: string, values: Editable[K]): Promise<void> {
  const kind = kindOf(id)
  if (!kind) throw new Error(`${id} isn't a record.`)
  check(kind, values)

  await db.transaction('rw', db.tables, async () => {
    const record = await db.records(kind).get(id)
    if (!record) throw new Error(`${id} doesn't exist.`)
    if (isGone(record)) throw new Error('This deck was deleted for good.')
    const byOwner = await allowedAsOwner(db, record, Object.keys(values))
    const changed = { ...record, ...values } as Stored
    if ('player' in record && record.player !== (changed as Stored<'decks'>).player) {
      await db.records(kind).put({ ...changed, edits: await newOwner(db, changed as Stored<'decks'>) })
      return
    }

    const edits = { ...record.edits }
    const since = record.edits.player?.since
    for (const name of Object.keys(values)) {
      const before = edits[name]
      // Never below what it replaces, in time or rank, or the next exchange would undo it.
      edits[name] = { time: later(before?.time ?? 0), byOwner: byOwner || (before?.byOwner ?? false), ...(since !== undefined && { since }) }
    }
    await db.records(kind).put({ ...changed, edits })
  })
}

/**
 * Takes back this phone's own earlier answers to "Who are you?", given in the group before it left (et-35): also on a player it isn't any
 * more, whom it may not edit otherwise. It only takes back, so it gives nobody anything; `phones` joins entry by entry on every phone.
 */
export async function takeBackAnswers(db: Database, player: string, answers: string[]): Promise<void> {
  await db.transaction('rw', db.players, async () => {
    const record = await db.players.get(player)
    if (!record) return
    const phones = joinPhones(record.phones ?? {}, Object.fromEntries(answers.map(answer => [answer, false])))
    const before = record.edits.phones
    await db.players.put({ ...record, phones, edits: { ...record.edits, phones: { time: later(before?.time ?? 0), byOwner: before?.byOwner ?? false } } })
  })
}

/** Every field edited anew, later than any edit before, and by the owner only if this phone's person is the new one. */
async function newOwner(db: Database, deck: Stored<'decks'>): Promise<Record<string, Edit>> {
  const time = later(...Object.values(deck.edits).map(edit => Math.max(edit.time, edit.since ?? 0)))
  const edit: Edit = { time, byOwner: isOwner(deck, (await db.getOwn())?.me ?? null, await db.players.toArray()), since: time }
  return Object.fromEntries(fieldsOf('decks').map(([name]) => [name, edit]))
}

/**
 * Now, but at least 1 more than each of these times. Never above the largest time other phones take (`isTime`), which only a time raised by hand in
 * a file comes near (data-5): there an edit gets the same time, and the value decides as on any tie (merge.ts).
 */
const later = (...times: number[]) => Math.min(Number.MAX_SAFE_INTEGER, Math.max(Date.now(), ...times.map(time => time + 1)))

/** Whether this phone's person edits it as the owner. Throws if they may not edit it at all. */
async function allowedAsOwner(db: Database, record: Stored, names: string[]): Promise<boolean> {
  if ('result' in record) {
    if (names.some(name => !EDITABLE_IN_GAMES.includes(name))) throw new Error('A finished game is final.')
    return false
  }
  // Everyone may rename the group, and nobody as its owner, so the newest name wins.
  if (!hasOwner(record)) return false
  const [person, players] = [(await db.getOwn())?.me ?? null, await db.players.toArray()]
  if (!mayEdit(record, person, players)) throw new NotOwner(players.find(player => player.id === ownerOf(record, players))?.name ?? '')
  return isOwner(record, person, players)
}

/** A player or a deck. The group belongs to nobody. */
const hasOwner = (record: Stored): record is Stored<'players' | 'decks'> => record.id !== GROUP_ID

function check(kind: Kind, values: Fields | object) {
  const wrong = Object.entries(values).find(([name, value]) => name !== 'id' && !allows(kind, name, value))
  if (wrong) throw new Error(`${kind} can't have this ${wrong[0]}.`)
}
