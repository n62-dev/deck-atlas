import { expect, vi } from 'vitest'
import type { GameResult } from '../core/records'
import { Database } from './database'
import { create } from './edit'
import { chooseMe, joinGroup, startGroup } from './group'
import { everything, receive, type Received } from './receive'

/** Simulated phones for tests: each is a database of its own. */

export const aPhone = () => new Database(crypto.randomUUID())

/** Sets the clock that the next actions see, on a Friday in December 2026 unless a date is given. */
export function at(clock: string, date = '2026-12-18') {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${date}T${clock}`) })
}

/** Like a file or a connection: the other phone gets copies, not the same objects. */
export async function send(from: Database, to: Database): Promise<Received> {
  return receive(to, JSON.parse(JSON.stringify(await everything(from))))
}

export async function exchange(a: Database, b: Database) {
  await send(a, b)
  await send(b, a)
}

/** The phones of Ben, Anna and Gorge, who are all in the group and know of each other. */
export async function group() {
  const [ben, anna, gorge] = [aPhone(), aPhone(), aPhone()]
  await startGroup(ben, 'key', 'Friday table', 'Ben')
  const ids = {
    ben: (await ben.own.get('own'))!.me!,
    anna: await create(ben, 'players', { name: 'Anna' }),
    gorge: await create(ben, 'players', { name: 'Gorge' }),
  }
  for (const [db, me] of [[anna, ids.anna], [gorge, ids.gorge]] as const) {
    await joinGroup(db, 'key')
    await send(ben, db)
    await chooseMe(db, me)
    await send(db, ben)
  }
  await send(ben, anna)
  return { ben, anna, gorge, ids }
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
  const all = await Promise.all(phones.map(async db => (await everything(db)).sort((a, b) => (a.id < b.id ? -1 : 1))))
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
