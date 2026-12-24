import { expect, it } from 'vitest'
import { lineIdentity, userIdOf } from './crypto/identity'
import { commitTo, joiningRoom, newJoinNonce, newPairCode, pairSuite, type PairCode } from './crypto/joining'
import { publicKeysOf } from './crypto/keys'
import { wireKeys } from './crypto/list'
import { makeGift } from './crypto/gift'
import { addPhone, bodyOf } from './crypto/list'
import { signList } from './crypto/list-accept'
import { joinAsAdmin, joinAsNew } from './sync/joining-room'
import { REMOVAL_LEFT } from './db/admin-lock'
import { startAdminJoining } from './members-admin'
import type { Link } from './members-link'
import { startJoining } from './members-join'
import { aWorld, NOW, type Name } from './members-test-world'
import { takeEdits } from './db/members-store'
import { MAX_RECEIVE } from './sync/limits'
import { message } from './sync/members-wire'
import { APP_ID } from './sync/room-port'

type World = Awaited<ReturnType<typeof aWorld>>

const codeOf = async (w: World, name: Name): Promise<PairCode> => newPairCode(await publicKeysOf(w.phones[name].made.keys), w.phones[name].made.id)
const INTRO = { group: 'made-up-group', groupName: 'Friday table', adminName: 'Ada' }

/** Both sides of the two scans: the admin's device (Ada) and the device `name` that joins. `byText`: which side got the other's code as text (typed or pasted), not scanned. */
async function bothScanned(w: World, name: Name, expires?: number, byText: { admin?: boolean; device?: boolean } = {}) {
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, name)]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, ada.link ?? null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join, expires, byText: byText.admin }, () => NOW)
  const side = await startJoining(w.phones[name].phone, { own: newcomer, scanned: admin, join: w.world.join, expires, byText: byText.device }, () => w.phones[name].db)
  return { admin, newcomer, adminSide, side }
}

/** A phone that talks in the one-time room by hand (a device that sends what it likes): what it got is in `got`. */
async function byHandDevice(w: World, name: Name, admin: PairCode, newcomer: PairCode) {
  const room = await joiningRoom(admin, newcomer)
  const { keys } = w.phones[name].made
  const publicKeys = await publicKeysOf(keys)
  const port = w.world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(keys, publicKeys), maxReceiveBytes: MAX_RECEIVE }, room.name)
  const peers: string[] = []
  port.onPeerJoin(({ peerId }) => void peers.push(peerId))
  const actions = Object.fromEntries(['hello', 'reveal', 'go', 'stopped'].map(action => [action, port.makeAction(action)]))
  const got: Record<string, Record<string, unknown>> = {}
  const listening = Object.fromEntries(['intro', 'names', 'refused'].map(action => [action, new Promise<Record<string, unknown>>(resolve => port.makeAction(action).onMessage(text => resolve((got[action] = JSON.parse(text) as Record<string, unknown>))))]))
  await w.settle()
  const nonce = newJoinNonce()
  return {
    got, listening, nonce, keys: wireKeys(publicKeys), commit: await commitTo(pairSuite(admin, newcomer), nonce),
    send: (action: string, body: Record<string, unknown>) => Promise.all(peers.map(peerId => actions[action].send(message(body), { target: peerId }))),
  }
}
const quiet = (promise: Promise<unknown>) => Promise.race([promise.then(() => 'came'), new Promise(resolve => setTimeout(() => resolve('waiting'), 50))])

it('adds a new device with two scans: the check codes match, the admin picks who it is, and the device types nothing', async () => {
  const w = await aWorld([])
  for (const name of ['ada', 'ben'] as const) await w.connect(name)
  await takeEdits(w.phones.ben.db, [await w.makePlayer('ben', 'Ben'), await w.makeDeck('ben')], NOW)
  await w.phones.ben.link!.share((await w.phones.ben.db.edits.toArray()).map(({ id }) => id))
  const { admin, newcomer, adminSide, side } = await bothScanned(w, 'cleo')

  const found = await adminSide.candidate
  expect(found).toMatchObject({ id: w.phones.cleo.made.id, status: 'new', compare: false })
  // Both sides worked out the same check code from both codes and both nonces, and nobody has to compare it when both scanned.
  expect(found.check).toMatch(/^[2-9A-HJ-NP-Z]{4}(-[2-9A-HJ-NP-Z]{4}){3}$/)
  expect(await side.check).toBe(found.check)
  expect(await side.compare).toBe(false)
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

  // The device sent its keys with the commitment to its nonce, then the nonce, then its rank, then that it got the group, and nothing else: no name.
  const sent = w.world.log.filter(line => line.from === found.userId)
  expect(sent.map(line => [line.action, Object.keys(JSON.parse(line.text)).sort()])).toEqual([['hello', ['commit', 'confirms', 'keys', 'protocol', 'text']], ['reveal', ['nonce']], ['go', ['rank']], ['got', []]])
  // The admin's side sent its keys with its nonce, then the names once, and nothing before.
  const fromAdmin = w.world.log.filter(line => line.to === found.userId && ['intro', 'names', 'welcome'].includes(line.action))
  expect(fromAdmin.map(line => [line.action, line.action === 'welcome' ? 'welcome' : Object.keys(JSON.parse(line.text)).sort()])).toEqual([['intro', ['confirms', 'keys', 'nonce', 'protocol', 'text']], ['names', ['adminName', 'group', 'groupName']], ['welcome', 'welcome']])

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
  // The admin's side is told, and doesn't take it for added.
  await expect(rawAdmin.welcome({ lists: [JSON.parse(JSON.stringify(list))], gift: JSON.parse(JSON.stringify(gift)) })).rejects.toThrow('did not say')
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

/** Both sides by hand, up to the admin having `went`: the new side has not left, the admin has not sent a welcome. */
async function readyForWelcome(w: World, options: { stay?: number; welcomeWait?: number } = {}) {
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const rawAdmin = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join, stay: options.stay })
  const rawNew = await joinAsNew({ keys: w.phones.cleo.phone.keys, own: newcomer, scanned: admin, join: w.world.join, welcomeWait: options.welcomeWait })
  await rawAdmin.candidate
  await rawNew.intro
  await rawNew.go(null)
  await rawAdmin.went
  const [adminRoom, newRoom] = w.world.joined.slice(-2)
  return { rawAdmin, rawNew, adminRoom, newRoom }
}
const NOTHING = { lists: [], gift: {} }

it('the admin’s side stays in the room after the welcome until the new device has left, so that a welcome still on its way is not lost', async () => {
  const w = await aWorld([])
  const { rawAdmin, rawNew, adminRoom, newRoom } = await readyForWelcome(w)
  await rawAdmin.welcome(NOTHING)
  expect(await rawNew.welcome).not.toBeNull()
  await w.settle()
  expect(adminRoom.isLeft).toBe(false)
  await rawNew.close()
  await w.settle()
  expect([newRoom.isLeft, adminRoom.isLeft]).toEqual([true, true])
})

it('the admin’s screen closing right after the welcome does not cut the stay short: the room is left once the new device has left', async () => {
  const w = await aWorld([])
  const { rawAdmin, rawNew, adminRoom } = await readyForWelcome(w)
  await rawAdmin.welcome(NOTHING)
  const closing = rawAdmin.close()
  await w.settle()
  expect(adminRoom.isLeft).toBe(false)
  expect(await rawNew.welcome).not.toBeNull()
  await rawNew.close()
  await closing
  expect(adminRoom.isLeft).toBe(true)
})

it('the admin’s side leaves after its time at the latest when the new device never does', async () => {
  const w = await aWorld([])
  const { rawAdmin, adminRoom } = await readyForWelcome(w, { stay: 60 })
  await rawAdmin.welcome(NOTHING)
  await new Promise(resolve => setTimeout(resolve, 20))
  expect(adminRoom.isLeft).toBe(false)
  await new Promise(resolve => setTimeout(resolve, 100))
  expect(adminRoom.isLeft).toBe(true)
})

it('a new device gives up waiting for the welcome after its time: `welcome` and `done` are null, and the room is left', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const rawAdmin = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join })
  const side = await startJoining(w.phones.cleo.phone, { own: newcomer, scanned: admin, join: w.world.join, welcomeWait: 150 }, () => w.phones.cleo.db)
  await rawAdmin.candidate
  await side.intro
  await side.confirm()
  await rawAdmin.went
  expect(await quiet(side.done)).toBe('waiting')
  expect(await side.done).toBeNull()
  expect(w.world.joined.at(-1)!.isLeft).toBe(true)
  expect(await w.phones.cleo.db.list.count()).toBe(0)
})

it('giving up ends the wait at once and tells the admin, whose side then sends no welcome', async () => {
  const w = await aWorld([])
  const { rawAdmin, rawNew } = await readyForWelcome(w)
  rawNew.giveUp()
  expect(await rawNew.welcome).toBeNull()
  await w.settle()
  expect(await quiet(rawAdmin.stopped)).toBe('came')
  await expect(rawAdmin.welcome(NOTHING)).rejects.toThrow('not in the room')
  await w.settle()
  expect(await rawNew.welcome).toBeNull()
})

it('in text mode the names are sent only once the admin says the codes match, and both sides show the same check code', async () => {
  for (const byText of [{ admin: true }, { device: true }, { admin: true, device: true }]) {
    const w = await aWorld([])
    const { adminSide, side } = await bothScanned(w, 'cleo', undefined, byText)
    const found = await adminSide.candidate
    expect(found.compare, JSON.stringify(byText)).toBe(true)
    expect(await side.compare).toBe(true)
    expect(await side.check).toBe(found.check)
    // What the admin sent so far: its keys, its nonce and whether it got the code as text. No names.
    await w.settle()
    expect(await quiet(side.intro)).toBe('waiting')
    const toDevice = w.world.log.filter(line => line.to === found.userId)
    expect(toDevice.map(line => line.action)).toEqual(['intro'])
    expect(JSON.parse(toDevice[0].text)).toMatchObject({ text: byText.admin === true })
    await adminSide.introduce()
    expect(await side.intro).toEqual(INTRO)
    expect(w.world.log.filter(line => line.to === found.userId && line.action === 'names')).toHaveLength(1)
    // Said twice, sent once.
    await adminSide.introduce()
    expect(w.world.log.filter(line => line.to === found.userId && line.action === 'names')).toHaveLength(1)
    await adminSide.close()
    await side.close()
  }
})

it('takes no `go` before the names were sent: the admin does not go on for a device that skipped the comparison', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join, byText: true }, () => NOW)
  const device = await byHandDevice(w, 'cleo', admin, newcomer)
  await device.send('hello', { keys: device.keys, commit: device.commit, text: true })
  await device.listening.intro
  await device.send('reveal', { nonce: device.nonce })
  expect((await adminSide.candidate).compare).toBe(true)
  await device.send('go', { rank: null })
  await w.settle()
  expect(await quiet(adminSide.went)).toBe('waiting')
  await adminSide.introduce()
  await device.listening.names
  await device.send('go', { rank: null })
  expect(await quiet(adminSide.went)).toBe('came')
  await adminSide.close()
})

it('gives no candidate for a reveal that does not match the commitment, ends there, and blocks the sender', async () => {
  for (const reveal of [() => ({ nonce: newJoinNonce() }), () => ({ nonce: 'short' }), () => ({}), () => ({ nonce: 5 })]) {
    const w = await aWorld([])
    const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
    const { ada } = w.phones
    const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join }, () => NOW)
    const device = await byHandDevice(w, 'cleo', admin, newcomer)
    await device.send('hello', { keys: device.keys, commit: device.commit, text: false })
    await device.listening.intro
    await device.send('reveal', reveal())
    expect(await quiet(adminSide.stopped)).toBe('came')
    expect(await quiet(adminSide.candidate)).toBe('waiting')
    // Even the right nonce now is not heard, nor anything else from that phone: it was blocked.
    const mark = w.world.log.length
    await device.send('reveal', { nonce: device.nonce })
    await device.send('go', { rank: null })
    await w.settle()
    expect(await quiet(adminSide.candidate)).toBe('waiting')
    expect(await quiet(adminSide.went)).toBe('waiting')
    expect(w.world.log.slice(mark).filter(line => line.delivered && line.to !== line.from && ['reveal', 'go'].includes(line.action))).toEqual([])
    await adminSide.close()
  }
})

it('does not take a hello without a valid commitment, and does not take two reveals', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join }, () => NOW)
  const device = await byHandDevice(w, 'cleo', admin, newcomer)
  await device.send('hello', { keys: device.keys, text: false })
  await device.send('hello', { keys: device.keys, commit: 'x', text: false })
  await w.settle()
  expect(await quiet(device.listening.intro)).toBe('waiting')
  await device.send('hello', { keys: device.keys, commit: device.commit })
  expect((await device.listening.intro).nonce).toMatch(/^[A-Za-z0-9_-]{43}$/)
  await device.send('reveal', { nonce: device.nonce })
  const found = await adminSide.candidate
  // A second reveal (any) changes nothing.
  await device.send('reveal', { nonce: newJoinNonce() })
  await w.settle()
  expect(await adminSide.candidate).toBe(found)
  expect(await quiet(adminSide.stopped)).toBe('waiting')
  await adminSide.close()
})

it('a device ignores an intro without a nonce, and names that did not come after it', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const room = await joiningRoom(admin, newcomer)
  // A phone with the admin's identity that says what it likes sits in the room first; the device then joins and says hello to it.
  const { keys } = w.phones.ada.made
  const port = w.world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(keys, await publicKeysOf(keys)), maxReceiveBytes: MAX_RECEIVE }, room.name)
  const [intro, names] = [port.makeAction('intro'), port.makeAction('names')]
  const hello = new Promise<string>(resolve => port.makeAction('hello').onMessage(text => resolve(text)))
  await w.settle()
  const side = await joinAsNew({ keys: w.phones.cleo.phone.keys, own: newcomer, scanned: admin, join: w.world.join })
  await w.settle()
  expect(JSON.parse(await hello)).toMatchObject({ commit: expect.any(String), text: false })
  const adminKeys = wireKeys(await publicKeysOf(keys))
  // Names first, then an intro without a nonce, then one with a bad nonce: none of it starts anything.
  await names.send(message(INTRO))
  await intro.send(message({ keys: adminKeys, text: false }))
  await intro.send(message({ keys: adminKeys, nonce: 'short', text: false }))
  await w.settle()
  expect(await quiet(side.check)).toBe('waiting')
  expect(await quiet(side.intro)).toBe('waiting')
  await side.close()
})

it('a man in the middle with both codes runs one room with each side and both finish their checks, but the two check codes differ', async () => {
  const w = await aWorld([])
  // The admin scanned M's code where the device's should be, and the device scanned M's where the admin's should be. M is Dan's phone.
  const [admin, device, m1, m2] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo'), await codeOf(w, 'dan'), await codeOf(w, 'dan')]
  const { ada, cleo, dan } = w.phones
  const mNonce = newJoinNonce()
  const adminSide = await joinAsAdmin({ keys: ada.phone.keys, own: admin, scanned: m1, intro: INTRO, join: w.world.join, byText: true })
  const mAsDevice = await joinAsNew({ keys: dan.phone.keys, own: m1, scanned: admin, join: w.world.join, byText: true, nonce: mNonce })
  const mAsAdmin = await joinAsAdmin({ keys: dan.phone.keys, own: m2, scanned: device, intro: INTRO, join: w.world.join, byText: true, nonce: mNonce })
  const deviceSide = await joinAsNew({ keys: cleo.phone.keys, own: device, scanned: m2, join: w.world.join, byText: true })
  const [adminCheck, mDeviceCheck, mAdminCheck, deviceCheck] = [(await adminSide.candidate).check, await mAsDevice.check, (await mAsAdmin.candidate).check, await deviceSide.check]
  // Each pair agrees (M can make each of its two rooms work), and the two people read out different codes to each other.
  expect(mDeviceCheck).toBe(adminCheck)
  expect(mAdminCheck).toBe(deviceCheck)
  expect(adminCheck).not.toBe(deviceCheck)
  // Neither side is told the names unless its person said "Matches"; the people saw the difference first.
  expect(await quiet(deviceSide.intro)).toBe('waiting')
  expect(await quiet(mAsDevice.intro)).toBe('waiting')
  for (const side of [adminSide, mAsAdmin, mAsDevice, deviceSide]) await side.close()
})

// --- WP-C: "Remove the old device" in the same step (Norman, 2026-12-21) ---

it('adds a second device and removes the old one in the same step: the list has the new one only, the secret is new and sealed for it, nothing else changes', async () => {
  const w = await aWorld([])
  await w.connect('ada')
  await w.connect('ben')
  await w.settle()
  const { adminSide, side } = await bothScanned(w, 'cleo')
  await adminSide.candidate
  await side.intro
  await side.confirm()
  const [ben, cleo] = [w.phones.ben.made.id, w.phones.cleo.made.id]
  const list = await adminSide.add({ player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device', label: '', remove: [ben] }, w.g.keyA.assert)
  // The add came first (version 2), then the removal (a Fresh start without the old device), as the panel's Remove does; `add` gives the newest list.
  const held = (await w.phones.ada.db.list.get('current'))!.list
  expect(held.version).toBe(3)
  expect(list).toEqual(held)
  expect(held.phones.map(({ id }) => id).sort()).toEqual([w.phones.ada.made.id, cleo].sort())
  expect(held.removed.map(({ id }) => id)).toEqual([ben])
  const secret = (await w.phones.ada.db.secrets.orderBy('number').last())!
  expect(secret.number).toBe(2)
  expect(Object.keys((secret.gift as { boxes: Record<string, unknown> }).boxes)).toContain(cleo)
  expect(Object.keys((secret.gift as { boxes: Record<string, unknown> }).boxes)).not.toContain(ben)
  // The new device got its welcome with the list that added it, and its person's records are still there for it.
  expect(await side.done).toMatchObject({ caughtUp: false, secret: 1 })
})

it('removes nothing unless asked, and refuses to remove the admin’s own device, the new one, or a phone that is not on the list, before anything is added', async () => {
  const w = await aWorld([])
  const { adminSide, side } = await bothScanned(w, 'cleo')
  await adminSide.candidate
  await side.intro
  await side.confirm()
  const pick = { player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '' }
  for (const remove of [[w.phones.ada.made.id], [w.phones.cleo.made.id], ['not-on-the-list'], []]) {
    if (remove.length === 0) continue
    await expect(adminSide.add({ ...pick, remove }, w.g.keyA.assert)).rejects.toThrow()
    expect((await w.phones.ada.db.list.get('current'))!.list.version).toBe(1)
  }
  // Without `remove` the old device stays, as before.
  const list = await adminSide.add(pick, w.g.keyA.assert)
  expect(list.phones.map(({ id }) => id)).toContain(w.phones.ben.made.id)
  expect((await w.phones.ada.db.list.get('current'))!.list.version).toBe(2)
})

it('refuses to remove a device of another player in the same step, before anything is added (re-review N3)', async () => {
  const w = await aWorld(['dan'])
  const { adminSide, side } = await bothScanned(w, 'cleo')
  await adminSide.candidate
  await side.intro
  await side.confirm()
  const pick = { player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '' }
  const before = (await w.phones.ada.db.list.get('current'))!.list.version
  await expect(adminSide.add({ ...pick, remove: [w.phones.dan.made.id] }, w.g.keyA.assert)).rejects.toThrow('another device of the player')
  expect((await w.phones.ada.db.list.get('current'))!.list.version).toBe(before)
  // Ben's own device is still the player's: that one goes.
  const list = await adminSide.add({ ...pick, remove: [w.phones.ben.made.id] }, w.g.keyA.assert)
  expect(list.removed.map(({ id }) => id)).toEqual([w.phones.ben.made.id])
  expect(list.phones.some(({ id }) => id === w.phones.dan.made.id)).toBe(true)
})

it('when the removal after an add fails, the device is in, the message says so, and asking again only removes the old device (re-review N11)', async () => {
  const w = await aWorld([])
  const { adminSide, side } = await bothScanned(w, 'cleo')
  await adminSide.candidate
  await side.intro
  await side.confirm()
  const pick = { player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '', remove: [w.phones.ben.made.id] }
  // The second passkey ask is cancelled: the first one answers, the second does not.
  let asks = 0
  const passkey: typeof w.g.keyA.assert = async challenge => (++asks === 2 ? Promise.reject(new DOMException('cancelled', 'NotAllowedError')) : w.g.keyA.assert(challenge))
  await expect(adminSide.add(pick, passkey)).rejects.toThrow(REMOVAL_LEFT)
  const between = (await w.phones.ada.db.list.get('current'))!.list
  expect(between.phones.map(({ id }) => id)).toContain(w.phones.cleo.made.id)
  expect(between.phones.map(({ id }) => id)).toContain(w.phones.ben.made.id)
  // Again: no second add, only the removal.
  const list = await adminSide.add(pick, passkey)
  expect(list.version).toBe(3)
  expect(list.phones.map(({ id }) => id)).not.toContain(w.phones.ben.made.id)
  expect(list.phones.map(({ id }) => id)).toContain(w.phones.cleo.made.id)
})

it('when the move to the new secret fails after the removal, asking again only moves: the removal is not checked or done again', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  // A link whose first move fails (the connection dropped just then).
  let moves = 0
  const link = { refresh: async () => {}, connection: () => ({ online: () => [] }), moveToNewestSecret: async () => { if (++moves === 1) throw new Error('offline') } } as unknown as Link
  const { ada, cleo } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, link, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join }, () => NOW)
  const side = await startJoining(cleo.phone, { own: newcomer, scanned: admin, join: w.world.join }, () => cleo.db)
  await adminSide.candidate
  await side.intro
  await side.confirm()
  const pick = { player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '', remove: [w.phones.ben.made.id] }
  await expect(adminSide.add(pick, w.g.keyA.assert)).rejects.toThrow('offline')
  const held = (await w.phones.ada.db.list.get('current'))!.list
  expect(held.removed.map(({ id }) => id)).toEqual([w.phones.ben.made.id])
  const list = await adminSide.add(pick, w.g.keyA.assert)
  expect([list.version, moves]).toEqual([held.version, 2])
})
