import { expect, it } from 'vitest'
import { userIdOf } from './crypto/identity'
import { publicKeysOf } from './crypto/keys'
import { DOOR_MS, awayDevices, currentDoor } from './db/members-doors'
import { takeEdits } from './db/members-store'
import { newestSecret } from './db/members-sync'
import { adminRemove } from './members-admin'
import { exportMembersFile, importMembersFile } from './members-file-link'
import { groupStore } from './members-link'
import { aWorld, NOW, type Name } from './members-test-world'

type World = Awaited<ReturnType<typeof aWorld>>
const userOf = async (w: World, name: Name) => (await userIdOf(await publicKeysOf(w.phones[name].made.keys)))!
const clock = { now: NOW }
const connect = (w: World, name: Name) => w.connect(name, { now: () => clock.now })
/** The rooms a phone is in now: its new one, and its door to the old one. */
const rooms = async (w: World, name: Name) => w.world.joined.filter(room => room.userId === userId.get(name) && !room.isLeft).length
const userId = new Map<Name, string>()

/** Ada (admin), Ben, Cleo, Dan and Xena are listed; Dan is away; Ada, Ben, Cleo and Xena are online; Ada removes Xena, with the clock at NOW. */
async function afterRemoval() {
  clock.now = NOW
  const w = await aWorld(['cleo', 'dan', 'xena'])
  for (const name of ['ada', 'ben', 'cleo', 'dan', 'xena'] as const) userId.set(name, await userOf(w, name))
  await takeEdits(w.phones.ada.db, [await w.makePlayer('ada', 'Ada'), await w.makeDeck('ada')], NOW)
  for (const name of ['ada', 'ben', 'cleo', 'xena'] as const) await connect(w, name)
  await w.settle()
  const before = w.world.log.length
  await adminRemove(w.phones.ada.db, w.phones.ada.phone, [w.phones.xena.made.id], w.g.keyA.assert, NOW)
  await w.phones.ada.link!.moveToNewestSecret()
  await w.settle()
  return Object.assign(w, { afterRemovalLog: () => w.world.log.slice(before) })
}
const giftsTo = (w: World, name: Name) => w.world.log.filter(line => line.to === userId.get(name) && line.action === 'gift' && line.delivered)

it('every member that moved to the new room also holds a door to the old one, and nobody else does', async () => {
  const w = await afterRemoval()
  for (const name of ['ada', 'ben', 'cleo'] as const) {
    expect(await rooms(w, name), name).toBe(2)
    expect((await currentDoor(w.phones[name].db))!).toMatchObject({ number: 1, openedAt: NOW })
  }
  // Each saw the other two in the new room; Dan, away, and Xena, removed, are not there.
  expect((await currentDoor(w.phones.ada.db))!.seen.sort()).toEqual([w.phones.ben.made.id, w.phones.cleo.made.id].sort())
  expect(await rooms(w, 'xena')).toBe(1)
  expect(await rooms(w, 'dan')).toBe(0)
})

it('gives an away device the gift when it comes back within the 30 days, and it moves to the new room and gets the data', async () => {
  const w = await afterRemoval()
  clock.now = NOW + DOOR_MS - 1000
  await connect(w, 'dan')
  await w.settle()
  // Each door that answered sent it: the phone took the secret once.
  expect(new Set(w.phones.dan.seen.secrets)).toEqual(new Set([2]))
  expect((await newestSecret(w.phones.dan.db))!.secret.number).toBe(2)
  expect(Object.keys(await w.records('dan')).sort()).toEqual([w.deck('ada'), w.player('ada')].sort())
  // It came by the door: from the members' doors in the old room, one gift for each door that answered, nothing else before it moved.
  expect(giftsTo(w, 'dan').length).toBeGreaterThan(0)
  expect(w.world.log.filter(line => line.to === userId.get('dan') && line.action === 'edits' && line.delivered && line.from === userId.get('ada')).length).toBeLessThanOrEqual(1)
  // Everyone has been seen in the new room now: the doors close.
  expect(await rooms(w, 'ada')).toBe(1)
  expect(await rooms(w, 'ben')).toBe(1)
  expect(await rooms(w, 'cleo')).toBe(1)
  // Dan opened a door of his own when he moved, and closed it again: all three were in the new room already.
  expect(await rooms(w, 'dan')).toBe(1)
  expect((await currentDoor(w.phones.ada.db))!.seen).toContain(w.phones.dan.made.id)
  expect(await awayDevices(w.phones.ada.db, w.phones.ada.made.id, clock.now + DOOR_MS * 2)).toEqual([])
})

it('gives the removed device nothing and takes nothing from it, and nothing from anyone in the old room', async () => {
  const w = await afterRemoval()
  const [xena, dan] = [userId.get('xena')!, userId.get('dan')!]
  // Xena is still in the old room, and her phone says hello to the doors: no gift, no list, nothing came back.
  const since = w.afterRemovalLog()
  expect(since.filter(line => line.to === xena && line.from !== xena && line.delivered)).toEqual([])
  expect(since.filter(line => line.from === xena && line.action === 'hello' && !line.delivered).length).toBeGreaterThan(0)

  // Someone talks in the old room by hand with Dan's identity, and then with Xena's: only Dan's hello is read; edits, lists, have and a gift are refused at the gate.
  const held = await w.phones.ben.db.edits.count()
  const hand = await w.byHand('dan')
  await w.settle()
  const edit = await w.makePlayer('dan', 'Dan')
  for (const action of ['edits', 'lists', 'have', 'gift']) await hand.send(action, JSON.stringify({ edits: [edit], list: {}, gift: {}, rank: { term: 0, version: 1, hash: 'x' }, ids: [] }))
  await w.settle()
  expect(w.world.log.filter(line => line.from === dan && ['edits', 'lists', 'have', 'gift'].includes(line.action) && line.to !== dan && line.delivered && line.to !== xena)).toEqual([])
  expect(await w.phones.ben.db.edits.count()).toBe(held)
  expect(await w.phones.cleo.db.edits.count()).toBe(held)

  const gifts = giftsTo(w, 'dan').length
  await hand.send('hello', JSON.stringify({ rank: null, secret: 1 }))
  await w.settle()
  expect(giftsTo(w, 'dan').length).toBeGreaterThan(gifts)
  const xenaHand = await w.byHand('xena')
  await w.settle()
  await xenaHand.send('hello', JSON.stringify({ rank: null, secret: 1 }))
  await w.settle()
  expect(giftsTo(w, 'xena').filter(line => line.from !== dan)).toEqual([])
})

it('closes the doors when the last away device is seen in the new room, also when it came by a file', async () => {
  const w = await afterRemoval()
  const file = await exportMembersFile(w.phones.ben.db)
  clock.now = NOW + 5 * 24 * 3600 * 1000
  expect(await importMembersFile(w.phones.dan.db, w.phones.dan.phone, file, clock.now)).toMatchObject({ secret: 2 })
  expect(await rooms(w, 'ben')).toBe(2)
  await connect(w, 'dan')
  await w.settle()
  expect(await rooms(w, 'ada')).toBe(1)
  expect(await rooms(w, 'ben')).toBe(1)
  expect(await rooms(w, 'cleo')).toBe(1)
  expect(await awayDevices(w.phones.ada.db, w.phones.ada.made.id, clock.now)).toEqual([])
  // The door of the phone that came by the file: it moved by itself nowhere (it started in the new room), so it has none.
  expect(await currentDoor(w.phones.dan.db)).toBeNull()
  expect(await rooms(w, 'dan')).toBe(1)
})

it('closes the doors after 30 days if a device is still away, gives it no gift then, and the admin’s panel names it with the day the door opened', async () => {
  const w = await afterRemoval()
  const { ada } = w.phones
  expect(await awayDevices(ada.db, ada.made.id, clock.now + 1000)).toEqual([])
  clock.now = NOW + DOOR_MS
  await connect(w, 'dan')
  await w.settle()
  expect(giftsTo(w, 'dan')).toEqual([])
  expect(w.phones.dan.seen.secrets).toEqual([])
  expect((await newestSecret(w.phones.dan.db))!.secret.number).toBe(1)
  // The doors that were asked have closed by themselves: only the new room is left on each phone.
  for (const name of ['ada', 'ben', 'cleo'] as const) expect(await rooms(w, name), name).toBe(1)
  const away = await awayDevices(ada.db, ada.made.id, clock.now)
  expect(away.map(({ phone, since }) => [phone.id, since])).toEqual([[w.phones.dan.made.id, NOW]])
  // A file brings it back, and it is not away any more once the others see it in the new room.
  await importMembersFile(w.phones.dan.db, w.phones.dan.phone, await exportMembersFile(w.phones.ben.db), clock.now)
  await w.phones.dan.link!.moveToNewestSecret()
  await w.settle()
  expect(await awayDevices(ada.db, ada.made.id, clock.now)).toEqual([])
})

it('keeps the door over a restart, and closes it by the 30 days on the clock of the new start', async () => {
  const w = await afterRemoval()
  for (const name of ['ada', 'cleo'] as const) await w.phones[name].link!.leave()
  await w.phones.ben.link!.leave()
  expect(await rooms(w, 'ben')).toBe(0)
  // Ben's app starts again, alone: the record in the database has him join both rooms.
  await connect(w, 'ben')
  expect(await rooms(w, 'ben')).toBe(2)
  clock.now = NOW + 1000
  await connect(w, 'dan')
  await w.settle()
  expect(giftsTo(w, 'dan').length).toBeGreaterThan(0)
  expect((await newestSecret(w.phones.dan.db))!.secret.number).toBe(2)

  // Another start after the 30 days: no door, only the new room.
  await w.phones.ben.link!.leave()
  clock.now = NOW + DOOR_MS
  await connect(w, 'ben')
  expect(await rooms(w, 'ben')).toBe(1)
})

it('replaces the door when the secret changes again: one door at a time, the room of the secret just left', async () => {
  const w = await afterRemoval()
  // Dan is still away when Cleo is removed too: Ada and Ben leave room 2 for room 3 and hold the door to room 2 only.
  await adminRemove(w.phones.ada.db, w.phones.ada.phone, [w.phones.cleo.made.id], w.g.keyA.assert, NOW + 1000)
  await w.phones.ada.link!.moveToNewestSecret()
  await w.settle()
  expect((await newestSecret(w.phones.ben.db))!.secret.number).toBe(3)
  for (const name of ['ada', 'ben'] as const) {
    expect(await w.phones[name].db.doors.toArray(), name).toMatchObject([{ number: 2 }])
    expect(await rooms(w, name), name).toBe(2)
  }
})

it('takes a gift on the away device’s side only if it is newer than the secret it holds', async () => {
  const w = await afterRemoval()
  const store = groupStore(w.phones.dan.db, w.phones.dan.phone, () => NOW)
  const gift2 = (await newestSecret(w.phones.ada.db))!.gift
  const gift1 = (await newestSecret(w.phones.dan.db))!.gift
  expect(await store.takeGift(gift1)).toBeNull()
  expect(await store.takeGift(gift2)).toBe(2)
  expect(await store.takeGift(gift2)).toBeNull()
  expect(await store.takeGift(gift1)).toBeNull()
  expect((await newestSecret(w.phones.dan.db))!.secret.number).toBe(2)
  // Xena has no box in it.
  expect(await groupStore(w.phones.xena.db, w.phones.xena.phone, () => NOW).takeGift(gift2)).toBeNull()
})
