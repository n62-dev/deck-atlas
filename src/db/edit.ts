import { allows, fieldsOf, kindOf, type Kind, type Records } from '../core/fields'
import { onlyDecksDiffer } from '../core/game-decks'
import { mergeFinder } from '../core/merged-into'
import { mayEdit, ownerOf, usesApp } from '../core/permission'
import { GROUP_ID, type GameResult } from '../core/records'
import { newRecordId } from '../core/record-ids'
import type { Fields } from '../core/values'
import { signEdit } from '../crypto/edit'
import type { Database } from './database'
import { currentList } from './members-database'
import { replayEdits, takeEditsChecked } from './members-store'
import { replay } from '../core/replay'
import { replayListOf } from '../crypto/list-views'

type Values<K extends Kind> = Partial<Omit<Records[K], 'id' | 'phones'>>

/** `edit` refused: the record belongs to someone who uses the app, on another phone. Trying again won't help. */
export class NotOwner extends Error {
  /** The owner's name. */
  constructor(readonly owner: string) {
    super('Only the owner can change this.')
  }
}

/** What can still change later. A finished game is final, except for how it was won, its description and, by the admin's device, its decks (`changeDecks`). */
export interface Editable {
  players: Values<'players'>
  decks: Values<'decks'>
  games: Pick<Values<'games'>, 'winningMove' | 'winningMoveType' | 'note' | 'deletedAt' | 'goneAt' | 'result'>
  group: Values<'group'>
}
const EDITABLE_IN_GAMES = ['winningMove', 'winningMoveType', 'note']
/** And these, by the admin's device only (the replay says so too): to the bin, back out of it, and for good. */
const ADMIN_IN_GAMES = ['deletedAt', 'goneAt', 'result']

/**
 * Adds a player, a deck, a finished game or the group's name and returns its id: a signed edit by this phone (docs/members-design.md section 3), taken in
 * like one from another phone, so only what the replay counts is kept. Fields that aren't given start empty. A record's id names its phone (`newRecordId`);
 * `id` is only for the starting of a group, which has to name the player before the list is made.
 */
export async function create<K extends Kind>(db: Database, kind: K, values: Values<K>, id?: string): Promise<string> {
  const phone = await db.phone
  // No keys in this group: nothing this phone makes would count.
  if (!phone) throw new NotOwner('')
  const record = id ?? (kind === 'group' ? GROUP_ID : newRecordId(kind, phone.id))
  const fields: Fields = {}
  for (const [name, { empty }] of fieldsOf(kind)) if (name !== 'phones') fields[name] = (values as Fields)[name] ?? empty
  check(kind, fields)
  const players = await db.players.toArray()
  // A deck for someone who uses the app is theirs to make (the replay says so, too); a guest's is everyone's.
  if (kind === 'decks' && !isMe(fields.player as string, (await db.getOwn())?.me ?? null, players) && usesApp(fields.player as string, players)) {
    throw new NotOwner(players.find(player => player.id === fields.player)?.name ?? '')
  }
  await sign(db, record, fields, true)
  return record
}

/**
 * Sets fields of a record, as one signed edit with the others unchanged. Pass only what the person changed. A deck that gets a new owner is an edit of its
 * `player`, which the replay allows only to whoever may change that player.
 */
export async function edit<K extends Kind>(db: Database, id: string, values: Editable[K]): Promise<void> {
  const kind = kindOf(id)
  if (!kind) throw new Error(`${id} isn't a record.`)
  check(kind, values)
  const record = (await db.records.get(id)) as (Fields & { kind: Kind }) | undefined
  if (!record) throw new Error(`${id} doesn't exist.`)
  if (typeof record.goneAt === 'number') throw new Error('This deck was deleted for good.')
  await allowed(db, record, values as Fields)
  await sign(db, id, values as Fields, false)
}

/** Is this player (after merges) the one this phone's person is? */
const isMe = (player: string, me: string | null, players: Records['players'][]) => me !== null && mergeFinder(players)(player) === mergeFinder(players)(me)

/** Throws if this phone's person may not change the record (the replay would not count it). */
async function allowed(db: Database, record: Fields, values: Fields): Promise<void> {
  if ('result' in record) {
    const admin = (await db.list.get('current'))?.list.admin.phone === (await db.phone)?.id
    const names = Object.keys(values)
    if (names.some(name => !EDITABLE_IN_GAMES.includes(name) && !ADMIN_IN_GAMES.includes(name))) throw new Error('A finished game is final.')
    if (!admin && names.some(name => ADMIN_IN_GAMES.includes(name))) throw new NotOwner('the admin')
    if (names.includes('result') && !onlyDecksDiffer(record.result as unknown as GameResult, values.result as unknown as GameResult)) throw new Error('A finished game is final.')
    return
  }
  // The group's name: the admin's device only. `list.admin.phone` is this phone's id there.
  if (record.id === GROUP_ID) {
    const list = (await db.list.get('current'))?.list
    if (list?.admin.phone !== (await db.phone)?.id) throw new NotOwner('the admin')
    return
  }
  const [person, players] = [(await db.getOwn())?.me ?? null, await db.players.toArray()]
  const stored = (kindOf(record.id as string) === 'players' ? players.find(player => player.id === record.id) : (await db.decks.get(record.id as string)))!
  const name = (id: string) => players.find(player => player.id === ownerOf(stored, players))?.name ?? id
  if (!mayEdit(stored, person, players)) throw new NotOwner(name(''))
  // A deck given to another player: only if that player may be changed by this phone's person, as when it is made.
  const to = values.player
  if (typeof to === 'string' && !isMe(to, person, players) && usesApp(to, players)) throw new NotOwner(players.find(player => player.id === to)?.name ?? '')
}

/**
 * The edit's time: now, but after the record's last counted edit (so that an edit always beats what its author saw, also when this phone's clock is behind), and not
 * before this phone was added (an edit dated earlier would not count). Edits that don't count, a far-ahead one a member stored, steer nothing (review F3).
 */
async function timeFor(db: Database, record: string, added: number): Promise<number> {
  let last = 0
  const list = await currentList(db)
  if (list) for (const edit of replay(await replayEdits(db), replayListOf(list), Date.now()).counted) if (edit.record === record) last = Math.max(last, edit.time)
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(Date.now(), last + 1, added))
}

async function sign(db: Database, record: string, fields: Fields, create: boolean): Promise<void> {
  const [phone, list] = [await db.phone, (await db.list.get('current'))?.list]
  // A game finished after leaving would otherwise go to the next group the phone joins.
  if (!list) throw new Error('This phone is in no group.')
  if (!phone || !list.phones.some(({ id }) => id === phone.id)) throw new Error('This phone is not on the group’s list.')
  const added = list.phones.find(({ id }) => id === phone.id)!.added
  const edit = await signEdit(phone.keys, { group: list.group, record, time: await timeFor(db, record, added), fields, ...(create && { create: true as const }) })
  const taken = await takeEditsChecked(db, [JSON.parse(JSON.stringify(edit))])
  // Not stored (dated before a restore's cutoff, say), or stored and left out by the replay (its rules, or a time ahead): the screens' own checks should have said so first.
  // It is not kept, so that it can't count later by surprise (review F3).
  if (taken.stored === 0 || !taken.counted.includes(taken.ids[0])) {
    if (taken.fresh.includes(taken.ids[0])) await db.edits.delete(taken.ids[0])
    if (create && taken.stored > 0) throw new NotOwner('')
    throw new Error('The change was left out. Is this phone’s clock right?')
  }
  for (const listener of db.saved) listener(taken.ids)
}

function check(kind: Kind, values: Fields | object) {
  const wrong = Object.entries(values).find(([name, value]) => name !== 'id' && !allows(kind, name, value))
  if (wrong) throw new Error(`${kind} can't have this ${wrong[0]}.`)
}
