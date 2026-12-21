import { expect, vi } from 'vitest'
import type { GameResult } from '../core/records'
import { bodyOf, addPhone, wireKeys } from '../crypto/list'
import { signList } from '../crypto/list-accept'
import { makePhoneKeys } from '../crypto/keys'
import { Database } from './database'
import { create } from './edit'
import { keptForNewDevice } from './fresh-start'
import { firstList, readRecords, storedEdits, takeEditsChecked, takeList } from './members-store'
import { currentList } from './members-database'
import { phoneOf, type Phone } from './own-phone'
import { startGroup } from './start-group'

/** Simulated phones for tests: each is a database of its own, with keys of its own. */

/** A phone of its own (made-up keys, kept in memory only). */
export const aPhone = async (): Promise<Phone> => phoneOf(await makePhoneKeys(1))

/** Sets the clock that the next actions see, on a Friday in December 2026 unless a date is given. */
export function at(clock: string, date = '2026-12-18') {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${date}T${clock}`) })
}

/** The phones start before any `at` of the test, or the edits made so far would lie more than a day ahead of a clock set earlier (A4). */
function startedBefore() {
  if (!vi.isFakeTimers()) at('12:00')
}

/** Like a file or a connection: the other phone gets copies, not the same objects. Lists first, then the edits. */
export async function send(from: Database, to: Database): Promise<void> {
  const list = await currentList(from)
  if (list && !(await currentList(to))) await firstList(to, JSON.parse(JSON.stringify(list)))
  else if (list) await takeList(to, JSON.parse(JSON.stringify(list)))
  await takeEditsChecked(to, JSON.parse(JSON.stringify(await storedEdits(from))))
}

export async function exchange(a: Database, b: Database) {
  await send(a, b)
  await send(b, a)
}

/** A member's phone: the keys and a database of its own (the tests' phones all live in one process, so a group's own name would be one database). */
export function inGroup(phone: Phone): Database {
  return new Database(crypto.randomUUID(), Promise.resolve(phone))
}

/** The admin adds a phone for this player to the list; the new phone holds the list and the data the admin has. */
export async function addDevice(admin: Database, player: string, name: string, phone?: Phone, more: { kind?: 'device' | 'server'; label?: string } = {}): Promise<Database> {
  const made = phone ?? await aPhone()
  // Later than what was made so far: a record made for the player a moment before is made before their phone was added.
  if (vi.isFakeTimers()) vi.setSystemTime(Date.now() + 1000)
  const list = (await currentList(admin))!
  const entry = { id: made.id, keys: wireKeys(made.publicKeys), player, name, kind: more.kind ?? 'device', label: more.label ?? '', added: Date.now() }
  // As the admin's add does (members-admin.ts): the player's first device keeps the winners of their records.
  await takeList(admin, await signList(addPhone(bodyOf(list), entry, more.kind === 'server' ? [] : await keptForNewDevice(admin, player)), (await admin.phone)!.keys, null))
  const db = inGroup(made)
  await send(admin, db)
  return db
}

/**
 * The phones of Ben (the admin), Anna and Gorge, who are all in the group and know of each other: Ben started it, made their players (guests, as he is the only
 * one who can) and added their phones to the list, which they then hold.
 */
export async function group() {
  startedBefore()
  const [benPhone, annaPhone, gorgePhone] = [await aPhone(), await aPhone(), await aPhone()]
  const { db: ben } = await startGroup({ phone: benPhone, groupName: 'Friday table', myName: 'Ben', origin: 'https://atlas.example', rpId: 'atlas.example', passkeys: [] })
  const ids = {
    ben: (await ben.getOwn())!.me!,
    anna: await create(ben, 'players', { name: 'Anna' }),
    gorge: await create(ben, 'players', { name: 'Gorge' }),
  }
  const anna = await addDevice(ben, ids.anna, 'Anna', annaPhone)
  const gorge = await addDevice(ben, ids.gorge, 'Gorge', gorgePhone)
  await send(ben, anna)
  return { ben, anna, gorge, ids }
}

/** Ben's phone in a group of his own, which he started: the one phone most tests need. */
export async function aStartedPhone(name = 'Ben'): Promise<Database> {
  startedBefore()
  return (await startGroup({ phone: await aPhone(), groupName: 'Friday table', myName: name, origin: 'https://atlas.example', rpId: 'atlas.example', passkeys: [] })).db
}

/** A phone in no group yet. */
export async function aPhoneInNoGroup(): Promise<Database> {
  return new Database(crypto.randomUUID(), Promise.resolve(await aPhone()))
}

/** A finished game that the first seat won. */
export function aGame(...seats: [player: string, deck: string][]): { result: GameResult; playedAt: number } {
  return {
    playedAt: Date.now(),
    result: {
      type: 'free-for-all', winners: [0], firstSeat: 0, direction: 'clockwise',
      seats: seats.map(([player, deck], side) => ({ player, deck, side })),
    },
  }
}

/** Checks that all phones hold exactly the same. */
export async function expectSame(...phones: Database[]) {
  const all = await Promise.all(phones.map(async db => (await readRecords(db)).sort((a, b) => (a.id < b.id ? -1 : 1))))
  for (const other of all) expect(other).toEqual(all[0])
}

/** Like `localStorage`, where the running game and the last table are kept, which Node doesn't have. */
export function fakeStorage(items: Record<string, string> = {}) {
  return {
    items,
    getItem: (key: string) => items[key] ?? null,
    setItem: (key: string, value: string) => { items[key] = value },
    removeItem: (key: string) => { delete items[key] },
  }
}
