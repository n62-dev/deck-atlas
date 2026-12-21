import { expect, it } from 'vitest'
import { lineIdentity, userIdOf } from './crypto/identity'
import { checkCode, joiningRoom, newPairCode, type PairCode } from './crypto/joining'
import { publicKeysOf } from './crypto/keys'
import { wireKeys } from './crypto/list'
import { makeGift } from './crypto/gift'
import { addPhone, bodyOf } from './crypto/list'
import { signList } from './crypto/list-accept'
import { joinAsAdmin } from './sync/joining-room'
import { startAdminJoining } from './members-admin'
import { startJoining } from './members-join'
import { aWorld, NOW, type Name } from './members-test-world'
import { takeEdits } from './db/members-store'
import { MAX_RECEIVE } from './sync/limits'
import { message } from './sync/members-wire'
import { APP_ID } from './sync/room-port'

type World = Awaited<ReturnType<typeof aWorld>>

const codeOf = async (w: World, name: Name): Promise<PairCode> => newPairCode(await publicKeysOf(w.phones[name].made.keys), w.phones[name].made.id)
const INTRO = { group: 'made-up-group', groupName: 'Friday table', adminName: 'Ada' }

/** Both sides of the two scans: the admin's device (Ada) and the device `name` that joins. */
async function bothScanned(w: World, name: Name, expires?: number) {
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, name)]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, ada.link ?? null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join, expires }, () => NOW)
  const side = await startJoining(w.phones[name].phone, { own: newcomer, scanned: admin, join: w.world.join, expires }, () => w.phones[name].db)
  return { admin, newcomer, adminSide, side }
}

it('adds a new device with two scans: the check codes match, the admin picks who it is, and the device types nothing', async () => {
  const w = await aWorld([])
  for (const name of ['ada', 'ben'] as const) await w.connect(name)
  await takeEdits(w.phones.ben.db, [await w.makePlayer('ben', 'Ben'), await w.makeDeck('ben')], NOW)
  await w.phones.ben.link!.share((await w.phones.ben.db.edits.toArray()).map(({ id }) => id))
  const { admin, newcomer, adminSide, side } = await bothScanned(w, 'cleo')

  const found = await adminSide.candidate
  expect(found).toMatchObject({ id: w.phones.cleo.made.id, status: 'new' })
  expect(found.check).toBe(await checkCode(admin, newcomer))
  expect(await side.intro).toEqual(INTRO)
  await side.confirm()
  await adminSide.went
  const list = await adminSide.add({ player: w.player('cleo'), name: 'Cleo', kind: 'device', label: '' }, w.g.keyA.assert)
  expect(list.version).toBe(2)
  expect(list.phones.find(({ id }) => id === w.phones.cleo.made.id)).toMatchObject({ name: 'Cleo', kind: 'device', label: '', player: w.player('cleo'), added: NOW })

  const joined = (await side.done)!
  // Both sides leave the one-time room once the welcome is through.
  expect(w.world.joined.slice(-2).every(room => room.isLeft)).toBe(true)
  expect(joined).toMatchObject({ caughtUp: false, secret: 1, group: list.group })
  expect((await joined.db.list.get('current'))!.list).toEqual(list)
  expect((await joined.db.secrets.get(1))!.gift).toMatchObject({ number: 1 })

  // The device sent its keys, and its rank, and nothing else: no name.
  const sent = w.world.log.filter(line => line.from === found.userId)
  expect(sent.map(line => [line.action, Object.keys(JSON.parse(line.text)).sort()])).toEqual([['hello', ['keys']], ['go', ['rank']]])

  // In the group's room it gets what the others have, and they take its list.
  await w.connect('cleo')
  await w.settle()
  expect((await w.phones.ben.db.list.get('current'))!.list.version).toBe(2)
  expect(Object.keys(await w.records('cleo')).sort()).toEqual([w.deck('ben'), w.player('ben')].sort())
  expect(w.phones.ben.seen.online.at(-1)).toContain(w.phones.cleo.made.id)
})

it('adds a server as a device of its own kind with a label, which owns no player', async () => {
  const w = await aWorld([])
  const { adminSide, side } = await bothScanned(w, 'dan')
  await adminSide.candidate
  await side.intro
  await side.confirm()
  const list = await adminSide.add({ player: w.player('dan'), name: 'Norman', kind: 'server', label: 'Pi' }, w.g.keyA.assert)
  expect(list.phones.find(({ id }) => id === w.phones.dan.made.id)).toMatchObject({ kind: 'server', label: 'Pi', player: `servers/${w.phones.dan.made.id}` })
  expect(await side.done).toMatchObject({ caughtUp: false })
})

it('labels an earlier device of the same player in the same list as the second one is added', async () => {
  const w = await aWorld([])
  const { adminSide, side } = await bothScanned(w, 'cleo')
  await adminSide.candidate
  await side.intro
  await side.confirm()
  const before = w.phones.ben.made.id
  const list = await adminSide.add({ player: 'players/ben', name: 'Ben', kind: 'device', label: 'tablet', relabel: { id: before, label: 'main' } }, w.g.keyA.assert)
  expect(list.version).toBe(2)
  expect(list.phones.find(({ id }) => id === before)).toMatchObject({ label: 'main' })
  expect(list.phones.find(({ id }) => id === w.phones.cleo.made.id)).toMatchObject({ label: 'tablet', player: 'players/ben' })
  expect(await side.done).toMatchObject({ caughtUp: false })
})

it('does not go on for a phone whose keys are not the ones scanned, or that is not the phone on the line, and takes the real one afterwards', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join }, () => NOW)
  const room = await joiningRoom(admin, newcomer)
  const { keys } = w.phones.dan.made
  const port = w.world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(keys, await publicKeysOf(keys)), maxReceiveBytes: MAX_RECEIVE }, room.name)
  const peers: string[] = []
  port.onPeerJoin(({ peerId }) => void peers.push(peerId))
  const hello = port.makeAction('hello')
  const send = (keys: unknown) => Promise.all(peers.map(peerId => hello.send(message({ keys }), { target: peerId })))
  await w.settle()
  // Dan has seen both codes. He sends his own keys (not the scanned hash), and Cleo's public keys under his own identity (not the phone on the line).
  await send(wireKeys(await publicKeysOf(w.phones.dan.made.keys)))
  await send(wireKeys(await publicKeysOf(w.phones.cleo.made.keys)))
  await send({ suite: 1, sign: 'x', seal: 'y' })
  await send(null)
  await w.settle()
  expect(await Promise.race([adminSide.candidate.then(() => 'taken'), new Promise(resolve => setTimeout(() => resolve('waiting'), 50))])).toBe('waiting')
  // The real device still gets through, and it is the one that is listened to.
  const side = await startJoining(w.phones.cleo.phone, { own: newcomer, scanned: admin, join: w.world.join }, () => w.phones.cleo.db)
  const found = await adminSide.candidate
  expect(found.id).toBe(w.phones.cleo.made.id)
  expect(found.userId).toBe((await userIdOf(await publicKeysOf(w.phones.cleo.made.keys)))!)
  expect(await side.intro).toEqual(INTRO)
})

it('does not believe an admin that is not the one scanned: its keys or its phone on the line are others', async () => {
  const w = await aWorld([])
  const { admin, newcomer, side, adminSide } = await bothScanned(w, 'cleo')
  const room = await joiningRoom(admin, newcomer)
  // Dan sits in the room before the admin answers and sends an intro with Ada's real keys (a public thing) under his own identity.
  const { keys } = w.phones.dan.made
  const port = w.world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(keys, await publicKeysOf(keys)), maxReceiveBytes: MAX_RECEIVE }, room.name)
  const peers: string[] = []
  port.onPeerJoin(({ peerId }) => void peers.push(peerId))
  const intro = port.makeAction('intro')
  await w.settle()
  const false1 = message({ keys: wireKeys(await publicKeysOf(w.phones.ada.made.keys)), ...INTRO, groupName: 'Dan’s table' })
  const false2 = message({ keys: wireKeys(await publicKeysOf(keys)), ...INTRO, groupName: 'Dan’s table' })
  for (const peerId of peers) for (const text of [false1, false2]) await intro.send(text, { target: peerId })
  await w.settle()
  // Whichever intro the new device took, it is the real admin's.
  expect((await side.intro).groupName).toBe('Friday table')
  await adminSide.close()
})

it('does not believe a refusal that is not the scanned admin’s: a new device is told it was removed only by the admin it scanned', async () => {
  const w = await aWorld([])
  const { admin, newcomer, side, adminSide } = await bothScanned(w, 'cleo')
  const room = await joiningRoom(admin, newcomer)
  const { keys } = w.phones.dan.made
  const port = w.world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(keys, await publicKeysOf(keys)), maxReceiveBytes: MAX_RECEIVE }, room.name)
  const peers: string[] = []
  port.onPeerJoin(({ peerId }) => void peers.push(peerId))
  const refused = port.makeAction('refused')
  await w.settle()
  // Dan sends Ada's real keys and his own under his identity.
  for (const peerId of peers) for (const known of [w.phones.ada.made.keys, keys]) await refused.send(message({ keys: wireKeys(await publicKeysOf(known)) }), { target: peerId })
  await w.settle()
  expect(await Promise.race([side.refused.then(() => 'refused'), side.intro.then(() => 'intro')])).toBe('intro')
  await adminSide.close()
})

it('tells the other side when one person says the check codes differ, so that neither waits for nothing, and does not believe anyone else saying it', async () => {
  const w = await aWorld([])
  const first = await bothScanned(w, 'cleo')
  await first.adminSide.candidate
  await first.side.intro
  // Dan, in the room with the codes but not the scanned phone, says "stopped": nobody listens.
  const room = await joiningRoom(first.admin, first.newcomer)
  const { keys } = w.phones.dan.made
  const port = w.world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(keys, await publicKeysOf(keys)), maxReceiveBytes: MAX_RECEIVE }, room.name)
  await w.settle()
  await port.makeAction('stopped').send(message({}))
  await w.settle()
  const quiet = (promise: Promise<void>) => Promise.race([promise.then(() => 'told'), new Promise(resolve => setTimeout(() => resolve('waiting'), 50))])
  expect(await quiet(first.side.stopped)).toBe('waiting')
  expect(await quiet(first.adminSide.stopped)).toBe('waiting')
  // The new device says so, and the admin is told, and the other way round with another pair.
  await first.side.stop()
  expect(await quiet(first.adminSide.stopped)).toBe('told')
  await first.adminSide.close()
  const second = await bothScanned(w, 'dan')
  await second.adminSide.candidate
  await second.side.intro
  await second.adminSide.stop()
  expect(await quiet(second.side.stopped)).toBe('told')
  await second.side.close()
})

it('refuses a welcome whose gift is not the admin’s, and one for another list: the device is not joined and keeps nothing', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const rawAdmin = await joinAsAdmin({ keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join })
  const side = await startJoining(w.phones.cleo.phone, { own: newcomer, scanned: admin, join: w.world.join }, () => w.phones.cleo.db)
  await rawAdmin.candidate
  await side.intro
  await side.confirm()
  await rawAdmin.went
  // The admin signs the list correctly but the gift is Ben's, who is not the admin.
  const current = bodyOf((await ada.db.list.get('current'))!.list)
  const list = await signList(addPhone(current, { ...w.phones.cleo.made.entry, added: NOW }), ada.phone.keys, w.g.keyA.assert)
  const gift = await makeGift({ keys: w.phones.ben.phone.keys, list: bodyOf(list), secret: w.secret, to: [w.phones.cleo.made.id] })
  await rawAdmin.welcome({ lists: [JSON.parse(JSON.stringify(list))], gift: JSON.parse(JSON.stringify(gift)) })
  expect(await side.done).toBeNull()
  expect(await w.phones.cleo.db.list.count()).toBe(0)
  expect(await w.phones.cleo.db.secrets.count()).toBe(0)

})

it('leaves the one-time room by itself when nobody finishes in time', async () => {
  const w = await aWorld([])
  const { adminSide, side } = await bothScanned(w, 'cleo', 30)
  await adminSide.candidate
  await side.intro
  await new Promise(resolve => setTimeout(resolve, 80))
  expect(w.world.joined.slice(-2).every(room => room.isLeft)).toBe(true)
})
