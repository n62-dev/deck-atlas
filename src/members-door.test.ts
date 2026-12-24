import { expect, it } from 'vitest'
import { lineIdentity, userIdOf } from './crypto/identity'
import { DAY, makeUpPhone } from './crypto/made-up-list'
import { roomOf } from './crypto/secret'
import { ACTIONS } from './sync/members-wire'
import { MAX_RECEIVE } from './sync/limits'
import { APP_ID } from './sync/room-port'
import { publicKeysOf } from './crypto/keys'
import { DOOR_MS, awayDevices, currentDoor } from './db/members-doors'
import { takeEdits } from './db/members-store'
import { allLists, newestSecret } from './db/members-sync'
import { adminRemove, adminSetPasskeys } from './members-admin'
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

/** Ada (admin), Ben, Cleo (the Pi, a server), Dan and Xena are listed; Dan is away; Ada, Ben, Cleo and Xena are online; Ada removes Xena, with the clock at NOW. Only Ada and Cleo hold a door. */
async function afterRemoval() {
  clock.now = NOW
  const w = await aWorld(['cleo', 'dan', 'xena'], ['cleo'])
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

it('the admin and the server hold a door to the old room, Ben (a member’s device) doesn’t, and nobody else does', async () => {
  const w = await afterRemoval()
  for (const name of ['ada', 'cleo'] as const) expect(await rooms(w, name), name).toBe(2)
  // Ben moved to the new room and left the old one; his record of the door is kept all the same.
  expect(await rooms(w, 'ben')).toBe(1)
  for (const name of ['ada', 'ben', 'cleo'] as const) expect((await currentDoor(w.phones[name].db))!, name).toMatchObject({ number: 1, openedAt: NOW })
  // Each saw the other two in the new room; Dan, away, and Xena, removed, are not there.
  expect((await currentDoor(w.phones.ada.db))!.seen.sort()).toEqual([w.phones.ben.made.id, w.phones.cleo.made.id].sort())
  // Xena, removed, was told by the doors and left the old room (it is not in the new one): she holds no door, and is in no room.
  expect(await rooms(w, 'xena')).toBe(0)
  expect(w.phones.xena.seen.removed).toBe(1)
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
  expect(new Set(giftsTo(w, 'dan').map(line => line.from))).toEqual(new Set([userId.get('ada'), userId.get('cleo')]))
  expect(w.world.log.filter(line => line.to === userId.get('dan') && line.action === 'edits' && line.delivered && line.from === userId.get('ada')).length).toBeLessThanOrEqual(1)
  // Everyone has been seen in the new room now: the doors stay open all the same, for Xena (the 30 days were not up yet).
  expect(await rooms(w, 'ada')).toBe(2)
  expect(await rooms(w, 'ben')).toBe(1)
  expect(await rooms(w, 'cleo')).toBe(2)
  expect(await rooms(w, 'dan')).toBe(1)
  expect((await currentDoor(w.phones.ada.db))!.seen).toContain(w.phones.dan.made.id)
  expect(await awayDevices(w.phones.ada.db, w.phones.ada.made.id, clock.now + DOOR_MS * 2)).toEqual([])
})

it('tells the removed device the newest list, once for each connection, and gives it nothing else; and takes nothing from it, nor from anyone in the old room', async () => {
  const w = await afterRemoval()
  const [xena, dan] = [userId.get('xena')!, userId.get('dan')!]
  // Xena is still in the old room when the doors open: each door (Ada's and the Pi's) sends her the list once. No gift, no edits, no have, no hello.
  const since = w.afterRemovalLog()
  const toXena = since.filter(line => line.to === xena && line.from !== xena && line.delivered)
  expect(new Set(toXena.map(line => line.action))).toEqual(new Set(['lists']))
  // Once she has taken the first she leaves the room, so the others' lists may find her gone.
  expect(toXena.length).toBeGreaterThanOrEqual(1)
  expect(toXena.length).toBeLessThanOrEqual(2 * (await allLists(w.phones.ada.db)).length)
  expect(w.phones.xena.seen.removed).toBe(1)
  expect(since.filter(line => line.from === xena && line.delivered && line.to !== xena)).toEqual([])

  // A hand-made phone with Xena's identity joins the old room again (a new connection): told again, once for each door, nothing more, and what it says is refused.
  const held = await w.phones.ben.db.edits.count()
  const mark = w.world.log.length
  const xenaHand = await w.byHand('xena')
  await w.settle()
  expect(w.world.log.slice(mark).filter(line => line.to === xena && line.action === 'lists' && line.from !== xena && line.delivered).length).toBe(2 * (await allLists(w.phones.ada.db)).length)
  const edit = await w.makePlayer('xena', 'Xena')
  const before = w.world.log.length
  for (const action of ['hello', 'edits', 'lists', 'have', 'gift']) await xenaHand.send(action, JSON.stringify({ edits: [edit], list: {}, gift: {}, rank: null, secret: 1, ids: [] }))
  await w.settle()
  const after = w.world.log.slice(before)
  expect(after.filter(line => line.from === xena && line.delivered && line.to !== xena)).toEqual([])
  expect(after.filter(line => line.to === xena && line.from !== xena && line.action !== 'lists')).toEqual([])
  expect(giftsTo(w, 'xena')).toEqual([])
  expect(await w.phones.ben.db.edits.count()).toBe(held)

  // Someone talks in the old room by hand with Dan's identity: only Dan's hello is read; edits, lists, have and a gift are refused at the gate.
  const hand = await w.byHand('dan')
  await w.settle()
  const lists = w.world.log.filter(line => line.to === dan && line.action === 'lists' && line.from !== dan)
  expect(lists).toEqual([])
  for (const action of ['edits', 'lists', 'have', 'gift']) await hand.send(action, JSON.stringify({ edits: [edit], list: {}, gift: {}, rank: { term: 0, version: 1, hash: 'x' }, ids: [] }))
  await w.settle()
  expect(w.world.log.filter(line => line.from === dan && ['edits', 'lists', 'have', 'gift'].includes(line.action) && line.to !== dan && line.delivered && line.to !== xena)).toEqual([])
  expect(await w.phones.ben.db.edits.count()).toBe(held)
  expect(await w.phones.cleo.db.edits.count()).toBe(held)
  const gifts = giftsTo(w, 'dan').length
  await hand.send('hello', JSON.stringify({ rank: null, secret: 1 }))
  await w.settle()
  expect(giftsTo(w, 'dan').length).toBeGreaterThan(gifts)
})

it('a removed device that was away learns it was removed when it comes back, also across a change of passkeys, and gets no gift; a stranger gets nothing', async () => {
  clock.now = NOW
  // Dan is away too, which changes nothing for her: the doors stay open for 30 days (`members-door-removed.test.ts` has the group with nobody away).
  const w = await aWorld(['cleo', 'dan', 'xena'], ['cleo'])
  const { ada } = w.phones
  for (const name of ['ada', 'ben', 'cleo', 'dan', 'xena'] as const) userId.set(name, await userOf(w, name))
  for (const name of ['ada', 'ben', 'cleo'] as const) await connect(w, name)
  await w.settle()
  // Two lists past what Xena holds, the first changing who signs the next: only the chain takes her to the newest.
  const [a] = w.first.admin.passkeys
  await adminSetPasskeys(ada.db, ada.phone, [a], w.g.keyB.assert, NOW)
  await ada.link!.refresh()
  await w.settle()
  const removed = (await adminRemove(ada.db, ada.phone, [w.phones.xena.made.id], w.g.keyA.assert, NOW))!
  await ada.link!.moveToNewestSecret()
  await w.settle()
  expect((await w.phones.xena.db.list.get('current'))!.list.version).toBe(w.first.version)
  // The admin's phone is off when she comes back: the Pi's door tells her, and nobody else's (Ben holds none).
  await ada.link!.leave()
  const mark = w.world.log.length
  await connect(w, 'xena')
  await w.settle()
  expect(new Set(w.world.log.slice(mark).filter(line => line.to === userId.get('xena') && line.from !== userId.get('xena') && line.delivered).map(line => line.from))).toEqual(new Set([userId.get('cleo')]))
  expect(w.phones.xena.seen.removed).toBe(1)
  expect((await w.phones.xena.db.list.get('current'))!.list.version).toBe(removed.version)
  expect(giftsTo(w, 'xena')).toEqual([])
  expect(await rooms(w, 'xena')).toBe(0)
  expect(w.world.log.filter(line => line.to === userId.get('xena') && line.from !== userId.get('xena') && line.delivered && line.action !== 'lists')).toEqual([])
  // The old data stays: she holds the group's database with no records of hers counted.
  expect(await w.records('xena')).toEqual({})

  // A phone that is neither listed nor removed gets nothing from the doors.
  const other = await makeUpPhone('Stranger', DAY + 9000)
  const room = await roomOf(1, w.secret, w.first.group)
  const port = w.world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(other.keys, await publicKeysOf(other.keys)), maxReceiveBytes: MAX_RECEIVE }, room.name)
  for (const action of ACTIONS) port.makeAction(action)
  await w.settle()
  const strangerId = (await userIdOf(await publicKeysOf(other.keys)))!
  expect(w.world.log.filter(line => line.to === strangerId)).toEqual([])
  await port.leave()
})

it('counts the last away device as seen when it came by a file, and keeps the doors open for the removed one until the 30 days are up', async () => {
  const w = await afterRemoval()
  const file = await exportMembersFile(w.phones.ben.db)
  clock.now = NOW + 5 * 24 * 3600 * 1000
  expect(await importMembersFile(w.phones.dan.db, w.phones.dan.phone, file, clock.now)).toMatchObject({ secret: 2 })
  expect(await rooms(w, 'ben')).toBe(1)
  expect(await rooms(w, 'cleo')).toBe(2)
  await connect(w, 'dan')
  await w.settle()
  expect(await rooms(w, 'ada')).toBe(2)
  expect(await rooms(w, 'ben')).toBe(1)
  expect(await rooms(w, 'cleo')).toBe(2)
  for (const now of [clock.now, NOW + DOOR_MS]) expect(await awayDevices(w.phones.ada.db, w.phones.ada.made.id, now)).toEqual([])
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
  for (const name of ['ada', 'ben'] as const) await w.phones[name].link!.leave()
  await w.phones.cleo.link!.leave()
  expect(await rooms(w, 'cleo')).toBe(0)
  // The Pi's app starts again, alone: the record in the database has it join both rooms. Ben's, started again, joins only the new one.
  await connect(w, 'cleo')
  expect(await rooms(w, 'cleo')).toBe(2)
  await connect(w, 'ben')
  expect(await rooms(w, 'ben')).toBe(1)
  await w.phones.ben.link!.leave()
  clock.now = NOW + 1000
  await connect(w, 'dan')
  await w.settle()
  expect(giftsTo(w, 'dan').length).toBeGreaterThan(0)
  expect((await newestSecret(w.phones.dan.db))!.secret.number).toBe(2)

  // Another start after the 30 days: no door, only the new room.
  await w.phones.cleo.link!.leave()
  clock.now = NOW + DOOR_MS
  await connect(w, 'cleo')
  expect(await rooms(w, 'cleo')).toBe(1)
})

it('replaces the door when the secret changes again: one door at a time, the room of the secret just left', async () => {
  const w = await afterRemoval()
  // Dan is still away when Ben is removed too: Ada and the Pi leave room 2 for room 3 and hold the door to room 2 only.
  await adminRemove(w.phones.ada.db, w.phones.ada.phone, [w.phones.ben.made.id], w.g.keyA.assert, NOW + 1000)
  await w.phones.ada.link!.moveToNewestSecret()
  await w.settle()
  expect((await newestSecret(w.phones.cleo.db))!.secret.number).toBe(3)
  for (const name of ['ada', 'cleo'] as const) {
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

/** Dan was away; the others are online, except `off`, whose app is closed when Dan comes back. */
async function danComesBackWithout(off: Name) {
  const w = await afterRemoval()
  await w.phones[off].link!.leave()
  clock.now = NOW + 1000
  const mark = w.world.log.length
  await connect(w, 'dan')
  await w.settle()
  return { w, from: new Set(w.world.log.slice(mark).filter(line => line.to === userId.get('dan') && line.action === 'gift' && line.delivered).map(line => line.from)) }
}

it('hands the gift to the away device from the Pi’s door with the admin offline, and from the admin’s door with the Pi offline, with Ben online either way', async () => {
  const noAdmin = await danComesBackWithout('ada')
  expect(noAdmin.from).toEqual(new Set([userId.get('cleo')]))
  expect((await newestSecret(noAdmin.w.phones.dan.db))!.secret.number).toBe(2)
  const noPi = await danComesBackWithout('cleo')
  expect(noPi.from).toEqual(new Set([userId.get('ada')]))
  expect((await newestSecret(noPi.w.phones.dan.db))!.secret.number).toBe(2)
})

it('hands nothing to the away device while only Ben, a member, is online: his device holds no door', async () => {
  const w = await afterRemoval()
  for (const name of ['ada', 'cleo'] as const) await w.phones[name].link!.leave()
  clock.now = NOW + 1000
  await connect(w, 'dan')
  await w.settle()
  expect(giftsTo(w, 'dan')).toEqual([])
  expect((await newestSecret(w.phones.dan.db))!.secret.number).toBe(1)
})

it('gives an away device nothing when its hello names another protocol version or garbage, and the gift when it names none (1) or the same', async () => {
  const w = await afterRemoval()
  const hand = await w.byHand('dan')
  await w.settle()
  const before = giftsTo(w, 'dan').length
  for (const protocol of [2, 0, 'x']) await hand.send('hello', JSON.stringify({ rank: null, secret: 1, protocol }))
  await w.settle()
  expect(giftsTo(w, 'dan').length).toBe(before)
  await hand.send('hello', JSON.stringify({ rank: null, secret: 1 }))
  await w.settle()
  const withoutVersion = giftsTo(w, 'dan').length
  expect(withoutVersion).toBeGreaterThan(before)
  // One gift for each connection: a new connection that names the same version gets one too.
  const again = await w.byHand('dan')
  await w.settle()
  await again.send('hello', JSON.stringify({ rank: null, secret: 1, protocol: 1 }))
  await w.settle()
  expect(giftsTo(w, 'dan').length).toBeGreaterThan(withoutVersion)
})
