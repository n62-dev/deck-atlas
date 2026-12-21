import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { joiningRoom, newJoinNonce, newPairCode, commitTo, pairSuite, type PairCode } from './crypto/joining'
import { lineIdentity } from './crypto/identity'
import { publicKeysOf } from './crypto/keys'
import { wireKeys } from './crypto/list'
import { takeEdits } from './db/members-store'
import { startAdminJoining } from './members-admin'
import { startJoining } from './members-join'
import { aWorld, NOW, type Name } from './members-test-world'
import { readLog } from './sync/log'
import { MAX_RECEIVE } from './sync/limits'
import { message, readHello } from './sync/members-wire'
import { olderOf, PROTOCOL, readProtocol } from './sync/protocol'
import { APP_ID, type Port } from './sync/room-port'

/** The protocol version (src/sync/protocol.ts): sent in every hello, checked on every hello, and a mismatch is refused. Made-up names only. */

type World = Awaited<ReturnType<typeof aWorld>>
const codeOf = async (w: World, name: Name): Promise<PairCode> => newPairCode(await publicKeysOf(w.phones[name].made.keys), w.phones[name].made.id)
const INTRO = { group: 'made-up-group', groupName: 'Friday table', adminName: 'Ada' }
const quiet = (promise: Promise<unknown>) => Promise.race([promise.then(() => 'came'), new Promise(resolve => setTimeout(() => resolve('waiting'), 50))])

// The connection log is kept in localStorage: a small one, to read what was noted.
beforeEach(() => {
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) })
})
afterEach(() => void vi.unstubAllGlobals())

it('reads a version: missing is 1, a whole number from 1 on is itself, anything else is no version', () => {
  expect([undefined, 1, 2, 17].map(readProtocol)).toEqual([1, 1, 2, 17])
  for (const garbage of [0, -1, 1.5, NaN, Infinity, '1', null, true, {}, [1]]) expect(readProtocol(garbage), String(garbage)).toBeNull()
  expect(PROTOCOL).toBe(1)
})

it('tells which device is the older one', () => {
  expect([olderOf(1, 1), olderOf(2, 1), olderOf(1, 2)]).toEqual([null, 'this', 'other'])
})

it('a hello says its version: the same, missing (1), higher, lower, and garbage that is no hello', () => {
  const hello = (extra: Record<string, unknown>) => readHello(message({ rank: null, secret: 1, ...extra }))
  expect(hello({ protocol: 1 })?.protocol).toBe(1)
  expect(hello({})?.protocol).toBe(1)
  expect(hello({ protocol: 3 })?.protocol).toBe(3)
  expect(hello({ protocol: 0 })).toBeNull()
  expect(hello({ protocol: 'new' })).toBeNull()
  expect(hello({ protocol: null })).toBeNull()
})

it('the group connection: a phone of another version is not gone on with (neither sends nor reads), the older one is told to update, and the log says so', async () => {
  const w = await aWorld([])
  await takeEdits(w.phones.ada.db, [await w.makePlayer('ada', 'Ada')], NOW)
  await w.connect('ada')
  await w.connect('ben', { protocol: 2 })
  await w.settle()
  // Ada is the older one: her screen is told another phone sent something newer; Ben's is not.
  expect([w.phones.ada.seen.problems, w.phones.ben.seen.problems]).toEqual([1, 0])
  expect(readLog().filter(line => line.includes('protocol mismatch')).map(line => line.replace(/^\S+ /, '')).sort()).toEqual(['protocol mismatch 1 2', 'protocol mismatch 2 1'])
  // Nobody is online for the other, and nothing but the hellos went between them.
  expect([w.phones.ada.seen.online.at(-1), w.phones.ben.seen.online.at(-1)]).toEqual([[], []])
  expect(Object.keys(await w.records('ben'))).toEqual([])
  const actions = new Set(w.world.log.filter(line => line.delivered).map(line => line.action))
  expect([...actions]).toEqual(['hello'])
  // Edits made now do not go to it either.
  await w.phones.ada.link!.share((await w.phones.ada.db.edits.toArray()).map(({ id }) => id))
  await w.settle()
  expect(Object.keys(await w.records('ben'))).toEqual([])
})

it('the group connection: the same version, and a hello without one (a phone of 23 Dec), go on as before; a garbage version is a problem and no hello', async () => {
  const w = await aWorld([])
  await takeEdits(w.phones.ada.db, [await w.makePlayer('ada', 'Ada')], NOW)
  await w.connect('ada')
  await w.settle()
  const hand = await w.byHand('ben')
  await w.settle()
  await hand.send('hello', JSON.stringify({ rank: null, secret: 1 }))
  await w.settle()
  expect(w.world.log.some(line => line.action === 'lists' && line.delivered)).toBe(true)
  expect(w.phones.ada.seen.problems).toBe(0)
  await hand.send('hello', JSON.stringify({ rank: null, secret: 1, protocol: 'x' }))
  await w.settle()
  expect(w.phones.ada.seen.problems).toBe(1)
  expect(readLog().some(line => line.includes('protocol'))).toBe(false)
})

/** The two sides of a joining, with the version each speaks. */
async function sides(w: World, admin: number | undefined, newcomer: number | undefined) {
  const [adminCode, newCode] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada, cleo } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: adminCode, scanned: newCode, intro: INTRO, join: w.world.join, protocol: admin }, () => NOW)
  const side = await startJoining(cleo.phone, { own: newCode, scanned: adminCode, join: w.world.join, protocol: newcomer }, () => cleo.db)
  await w.settle()
  return { adminSide, side }
}

it('joining: the same version goes on, and neither side says anything about versions', async () => {
  const w = await aWorld([])
  const { adminSide, side } = await sides(w, 2, 2)
  await adminSide.candidate
  await side.intro
  expect([await quiet(adminSide.outdated), await quiet(side.outdated)]).toEqual(['waiting', 'waiting'])
})

for (const [admin, newcomer, onAdmin, onNew] of [[1, 2, 'this', 'other'], [2, 1, 'other', 'this']] as const) {
  it(`joining: admin on version ${admin} and new device on ${newcomer}: both are told, and say which one is the older; nothing goes on`, async () => {
    const w = await aWorld([])
    const { adminSide, side } = await sides(w, admin, newcomer)
    expect(await adminSide.outdated).toBe(onAdmin)
    expect(await side.outdated).toBe(onNew)
    expect([await quiet(adminSide.candidate), await quiet(side.check)]).toEqual(['waiting', 'waiting'])
    expect(readLog().filter(line => line.includes('protocol mismatch')).length).toBe(2)
  })
}

/** A device or an admin by hand in the joining room, with the identity of `name`, that records what it got. */
async function byHand(w: World, name: Name, own: PairCode, scanned: PairCode) {
  const room = await joiningRoom(own, scanned)
  const { keys } = w.phones[name].made
  const publicKeys = await publicKeysOf(keys)
  const got: { action: string; body: Record<string, unknown> }[] = []
  const peers: string[] = []
  const port = w.world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(keys, publicKeys), maxReceiveBytes: MAX_RECEIVE }, room.name)
  port.onPeerJoin(({ peerId }) => void peers.push(peerId))
  const actions: Record<string, Port> = Object.fromEntries(['hello', 'reveal', 'intro'].map(action => [action, port.makeAction(action)]))
  for (const action of ['intro', 'hello']) actions[action].onMessage(text => void got.push({ action, body: JSON.parse(text) as Record<string, unknown> }))
  await w.settle()
  return {
    keys: wireKeys(publicKeys), got,
    send: (action: string, body: Record<string, unknown>) => Promise.all(peers.map(peerId => actions[action].send(message(body), { target: peerId }))),
  }
}

async function deviceByHand(w: World, admin: number | undefined) {
  const [adminCode, newCode] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: adminCode, scanned: newCode, intro: INTRO, join: w.world.join, protocol: admin }, () => NOW)
  const device = await byHand(w, 'cleo', newCode, adminCode)
  const commit = await commitTo(pairSuite(adminCode, newCode), newJoinNonce())
  const hello = (extra: Record<string, unknown>) => device.send('hello', { keys: device.keys, commit, text: false, ...extra })
  return { adminSide, device, hello }
}

it('joining, admin: a hello without a version is version 1 (a phone of 23 Dec): it goes on at 1, and is a mismatch at 2', async () => {
  const same = await deviceByHand(await aWorld([]), undefined)
  await same.hello({})
  await new Promise(resolve => setTimeout(resolve, 20))
  expect(await quiet(same.adminSide.candidate)).toBe('waiting') // not revealed yet, but heard: it was sent the intro
  expect(same.device.got.map(line => line.action)).toEqual(['intro'])
  expect(same.device.got[0].body.protocol).toBe(PROTOCOL)

  const w = await aWorld([])
  const newer = await deviceByHand(w, 2)
  await newer.hello({})
  await w.settle()
  expect(await newer.adminSide.outdated).toBe('other')
  // Still told the intro, so that it finds out too.
  expect(newer.device.got.map(line => line.action)).toEqual(['intro'])
})

it('joining, admin: a garbage version is a bad hello, not a mismatch; a hello that comes again is checked again', async () => {
  const w = await aWorld([])
  const { adminSide, device, hello } = await deviceByHand(w, undefined)
  await hello({ protocol: 'x' })
  await w.settle()
  expect([await quiet(adminSide.outdated), device.got.length]).toEqual(['waiting', 0])
  // A good hello is answered; the same device saying hello again with another version (it came back as another build) is not answered and is a mismatch.
  await hello({ protocol: 1 })
  await w.settle()
  expect(device.got.map(line => line.action)).toEqual(['intro'])
  await hello({ protocol: 2 })
  await w.settle()
  expect(await adminSide.outdated).toBe('this')
  expect(device.got.length).toBe(1)
})

it('joining, new device: an intro without a version is 1; a repeated intro with another version ends it', async () => {
  const w = await aWorld([])
  const [adminCode, newCode] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const admin = await byHand(w, 'ada', adminCode, newCode)
  const side = await startJoining(w.phones.cleo.phone, { own: newCode, scanned: adminCode, join: w.world.join, protocol: 1 }, () => w.phones.cleo.db)
  await w.settle()
  const nonce = newJoinNonce()
  await admin.send('intro', { keys: admin.keys, nonce, text: false })
  await w.settle()
  expect(await side.check).toMatch(/^[2-9A-Z]{4}/)
  expect(await quiet(side.outdated)).toBe('waiting')
  await admin.send('intro', { keys: admin.keys, nonce, text: false, protocol: 2 })
  await w.settle()
  expect(await side.outdated).toBe('this')
  const garbage = await startJoining(w.phones.cleo.phone, { own: newCode, scanned: adminCode, join: w.world.join, protocol: 1 }, () => w.phones.cleo.db)
  await w.settle()
  await admin.send('intro', { keys: admin.keys, nonce: newJoinNonce(), text: false, protocol: 'x' })
  await w.settle()
  expect(await quiet(garbage.outdated)).toBe('waiting')
})
