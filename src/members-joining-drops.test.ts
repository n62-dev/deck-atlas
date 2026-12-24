import { afterEach, expect, it, vi } from 'vitest'
import { commitTo, joiningRoom, newJoinNonce, newPairCode, pairSuite, type PairCode } from './crypto/joining'
import { lineIdentity } from './crypto/identity'
import { publicKeysOf } from './crypto/keys'
import { wireKeys } from './crypto/list'
import { DEVICE_STOPPED, NOT_DELIVERED } from './db/admin-lock'
import { startAdminJoining } from './members-admin'
import type { PasskeySigner } from './crypto/list-accept'
import { startJoining } from './members-join'
import { fakeStorage } from './db/test-phones'
import { aWorld, NOW, type Name } from './members-test-world'
import { joinAsAdmin, joinAsNew } from './sync/joining-room'
import { readLog } from './sync/log'
import { MAX_RECEIVE } from './sync/limits'
import { message } from './sync/members-wire'
import { APP_ID, type JoinRoom, type Port } from './sync/room-port'

/** Short drops, giving up and the first wait in the one-time joining room (bug hunt H1 to H5, Norman's phone check of 2026-12-21). Made-up names only. */

type World = Awaited<ReturnType<typeof aWorld>>
const codeOf = async (w: World, name: Name): Promise<PairCode> => newPairCode(await publicKeysOf(w.phones[name].made.keys), w.phones[name].made.id)
const INTRO = { group: 'made-up-group', groupName: 'Friday table', adminName: 'Ada' }
const NOTHING = { lists: [], gift: {} }
const quiet = (promise: Promise<unknown>) => Promise.race([promise.then(() => 'came'), new Promise(resolve => setTimeout(() => resolve('waiting'), 50))])
const later = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** A phone in the one-time room that says what it likes, with the identity of `name`. It can leave and come back with the same identity, as a phone that locked does. It records what it got. */
async function byHand(w: World, name: Name, own: PairCode, scanned: PairCode) {
  const room = await joiningRoom(own, scanned)
  const { keys } = w.phones[name].made
  const publicKeys = await publicKeysOf(keys)
  const got: { action: string; body: Record<string, unknown> }[] = []
  let peers: string[] = []
  let actions: Record<string, Port> = {}
  const enter = async () => {
    const port = w.world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(keys, publicKeys), maxReceiveBytes: MAX_RECEIVE }, room.name)
    peers = []
    port.onPeerJoin(({ peerId }) => void peers.push(peerId))
    actions = Object.fromEntries(['hello', 'reveal', 'go', 'intro', 'names', 'refused', 'welcome'].map(action => [action, port.makeAction(action)]))
    for (const action of ['intro', 'names', 'refused', 'hello', 'reveal', 'welcome']) actions[action].onMessage(text => void got.push({ action, body: JSON.parse(text) as Record<string, unknown> }))
    await w.settle()
    return port
  }
  let port = await enter()
  return {
    got, keys: wireKeys(publicKeys),
    send: (action: string, body: Record<string, unknown>) => Promise.all(peers.map(peerId => actions[action].send(message(body), { target: peerId }))),
    count: (action: string) => got.filter(line => line.action === action).length,
    leave: async () => (await port.leave(), await w.settle()),
    rejoin: async () => void (port = await enter()),
  }
}

/** The new device by hand says hello, reveals its nonce and goes, up to the admin having `went` (the names come after the reveal, as nothing is compared). */
async function handshake(w: World, device: Awaited<ReturnType<typeof byHand>>, admin: PairCode, newcomer: PairCode) {
  const nonce = newJoinNonce()
  const commit = await commitTo(pairSuite(admin, newcomer), nonce)
  const hello = () => device.send('hello', { keys: device.keys, commit, text: false })
  await hello()
  await w.settle()
  await device.send('reveal', { nonce })
  await w.settle()
  await device.send('go', { rank: null })
  await w.settle()
  return { hello }
}

async function ready(w: World, options: { rejoinWait?: number; expires?: number } = {}) {
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const rawAdmin = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join, ...options })
  const adminRoom = w.world.joined.at(-1)!
  const device = await byHand(w, 'cleo', newcomer, admin)
  const { hello } = await handshake(w, device, admin, newcomer)
  await rawAdmin.went
  return { rawAdmin, device, hello, adminRoom }
}

it('H1: a drop of the new device before the welcome does not make the admin leave; the welcome goes to it when it is back', async () => {
  const w = await aWorld([])
  const { rawAdmin, device, hello, adminRoom } = await ready(w)
  await device.leave()
  expect(adminRoom.isLeft).toBe(false)
  const sending = rawAdmin.welcome(NOTHING)
  await w.settle()
  expect(device.count('welcome')).toBe(0)
  await device.rejoin()
  await hello()
  await sending
  await w.settle()
  expect(device.count('welcome')).toBe(1)
  expect(adminRoom.isLeft).toBe(false)
  // Only now, with the welcome through and the device gone, is the admin's room left.
  await device.leave()
  expect(adminRoom.isLeft).toBe(true)
})

it('J1: a drop while the welcome is on its way, then Add again once the device is back: the room stays until the device has the welcome and leaves', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  // As Trystero's exitPeer: the device's leave is seen first, then the send fails.
  let drop: (() => Promise<void>) | undefined
  const join: JoinRoom = (config, roomId) => {
    const room = w.world.join(config, roomId)
    const make = room.makeAction
    room.makeAction = name => {
      const port = make(name)
      if (name !== 'welcome') return port
      return { ...port, send: async (data, options) => {
        const now = drop
        drop = undefined
        if (!now) return port.send(data, options)
        await now()
        throw new Error('disconnected')
      } }
    }
    return room
  }
  const rawAdmin = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join, rejoinWait: 40 })
  const adminRoom = w.world.joined.at(-1)!
  const device = await byHand(w, 'cleo', newcomer, admin)
  const { hello } = await handshake(w, device, admin, newcomer)
  await rawAdmin.went
  drop = () => device.leave()
  await expect(rawAdmin.welcome(NOTHING)).rejects.toThrow('disconnected')
  await device.rejoin()
  await hello()
  await w.settle()
  await rawAdmin.welcome(NOTHING)
  await w.settle()
  expect(device.count('welcome')).toBe(1)
  // Not left at once (a welcome still on its way to a slow phone would be cut off): only when the device leaves.
  expect(adminRoom.isLeft).toBe(false)
  await device.leave()
  expect(adminRoom.isLeft).toBe(true)
})

it('J6: closing the admin side while an add is signing: nothing is taken, and the add says the device stopped', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join }, () => NOW)
  const device = await byHand(w, 'cleo', newcomer, admin)
  await handshake(w, device, admin, newcomer)
  await adminSide.went
  const pick = { player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '' }
  // The person taps Back while the lock's sheet is up.
  const passkey: PasskeySigner = async challenge => {
    await adminSide.close()
    return w.g.keyA.assert(challenge)
  }
  await expect(adminSide.add(pick, passkey)).rejects.toThrow(DEVICE_STOPPED)
  expect((await ada.db.list.get('current'))!.list.version).toBe(1)
  expect(device.count('welcome')).toBe(0)
})

it('H2: a device that is not in the room is sent nothing, the room stays, and asking again once it is back sends the welcome', async () => {
  const w = await aWorld([])
  const { rawAdmin, device, adminRoom } = await ready(w, { rejoinWait: 40 })
  await device.leave()
  await expect(rawAdmin.welcome(NOTHING)).rejects.toThrow('not in the room')
  expect(adminRoom.isLeft).toBe(false)
  await device.rejoin()
  await rawAdmin.welcome(NOTHING)
  await w.settle()
  expect(device.count('welcome')).toBe(1)
})

it('H2: the admin signs nothing for a device that gave up after Join, and says why', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join }, () => NOW)
  const side = await startJoining(w.phones.cleo.phone, { own: newcomer, scanned: admin, join: w.world.join }, () => w.phones.cleo.db)
  await adminSide.candidate
  await side.intro
  await side.confirm()
  await adminSide.went
  // The person pressed Cancel after Join.
  side.giveUp()
  await side.close()
  await w.settle()
  expect(await quiet(adminSide.stopped)).toBe('came')
  const pick = { player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '' }
  await expect(adminSide.add(pick, w.g.keyA.assert)).rejects.toThrow(DEVICE_STOPPED)
  expect((await ada.db.list.get('current'))!.list.version).toBe(1)
})

it('H2: the new device that timed out tells the admin, which then signs nothing either', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join }, () => NOW)
  const side = await startJoining(w.phones.cleo.phone, { own: newcomer, scanned: admin, join: w.world.join, welcomeWait: 60 }, () => w.phones.cleo.db)
  await adminSide.candidate
  await side.intro
  await side.confirm()
  await adminSide.went
  expect(await side.done).toBeNull()
  await w.settle()
  expect(await quiet(adminSide.stopped)).toBe('came')
  const pick = { player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '' }
  await expect(adminSide.add(pick, w.g.keyA.assert)).rejects.toThrow(DEVICE_STOPPED)
  expect((await ada.db.list.get('current'))!.list.version).toBe(1)
})

it('H2: when the welcome fails after the list was signed, asking again signs nothing more and only sends the welcome', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join, rejoinWait: 40 }, () => NOW)
  const device = await byHand(w, 'cleo', newcomer, admin)
  const { hello } = await handshake(w, device, admin, newcomer)
  await adminSide.went
  // The device drops out while the admin picks.
  await device.leave()
  const pick = { player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '' }
  await expect(adminSide.add(pick, w.g.keyA.assert)).rejects.toThrow(NOT_DELIVERED)
  // Signed and taken, once, and the device is on the list.
  const list = (await ada.db.list.get('current'))!.list
  expect(list.version).toBe(2)
  expect(list.phones.map(({ id }) => id)).toContain(w.phones.cleo.made.id)
  expect(device.count('welcome')).toBe(0)
  // The device is back: the same Add sends the welcome, and the list is not signed again.
  await device.rejoin()
  await hello()
  expect(await adminSide.add(pick, w.g.keyA.assert)).toEqual(list)
  await w.settle()
  expect(device.count('welcome')).toBe(1)
  expect((await ada.db.list.get('current'))!.list.version).toBe(2)
})

it('J3: asked again after a failed welcome with another player picked, the add is refused and nothing is removed; the same pick, with its own removal, goes on', async () => {
  const w = await aWorld(['dan'])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join, rejoinWait: 40 }, () => NOW)
  const device = await byHand(w, 'cleo', newcomer, admin)
  const { hello } = await handshake(w, device, admin, newcomer)
  await adminSide.went
  await device.leave()
  const [ben, dan] = [w.phones.ben, w.phones.dan]
  const pick = { player: ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '' }
  await expect(adminSide.add(pick, w.g.keyA.assert)).rejects.toThrow(NOT_DELIVERED)
  const version = (await ada.db.list.get('current'))!.list.version
  await device.rejoin()
  await hello()
  // The admin picked Dan instead and ticked his old device: that is Dan's device, so the N3 check alone lets it through.
  await expect(adminSide.add({ ...pick, player: dan.made.entry.player, name: 'Dan', remove: [dan.made.id] }, w.g.keyA.assert)).rejects.toThrow('another player')
  const held = (await ada.db.list.get('current'))!.list
  expect([held.version, held.removed.length]).toEqual([version, 0])
  expect(held.phones.map(({ id }) => id)).toContain(dan.made.id)
  expect(device.count('welcome')).toBe(0)
  // A removal of another player's device with the same pick is refused as well, on this call too.
  await expect(adminSide.add({ ...pick, remove: [dan.made.id] }, w.g.keyA.assert)).rejects.toThrow('another device of the player')
  expect((await ada.db.list.get('current'))!.list.version).toBe(version)
  // The same pick goes on: only the welcome.
  await adminSide.add(pick, w.g.keyA.assert)
  await w.settle()
  expect(device.count('welcome')).toBe(1)
})

/** A room where the welcome's last chunk comes `delay` ms after its start is seen (never, with `delay` null). */
function slowWelcome(w: Awaited<ReturnType<typeof aWorld>>, delay: number | null): JoinRoom {
  return (config, roomId) => {
    const room = w.world.join(config, roomId)
    const make = room.makeAction
    room.makeAction = name => {
      const port = make(name)
      if (name !== 'welcome') return port
      return { ...port, onMessage: handler => port.onMessage((text, from) => (delay === null ? undefined : later(delay).then(() => handler(text, from)))) }
    }
    return room
  }
}

it('J4: a welcome that has started arriving is not cut off by the new device\u2019s own wait for it', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  // A bulk welcome: its start is seen after 40 ms and its last chunk 40 ms later, 80 ms after `go`: more than the wait (60 ms), less than the fresh wait the start brings.
  const hand = await byHand(w, 'ada', admin, newcomer)
  const side = await joinAsNew({ keys: w.phones.cleo.phone.keys, own: newcomer, scanned: admin, join: slowWelcome(w, 40), welcomeWait: 60 })
  await w.settle()
  await hand.send('intro', { keys: hand.keys, nonce: newJoinNonce(), text: false })
  await side.check
  await hand.send('names', INTRO)
  await side.intro
  await side.go(null)
  await later(40)
  await hand.send('welcome', NOTHING)
  expect(await side.welcome).toEqual(NOTHING)
  await side.close()
})

it('J4: a welcome that started but never completes ends after a fresh wait, with no welcome', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const hand = await byHand(w, 'ada', admin, newcomer)
  const side = await joinAsNew({ keys: w.phones.cleo.phone.keys, own: newcomer, scanned: admin, join: slowWelcome(w, null), welcomeWait: 60 })
  await w.settle()
  await hand.send('intro', { keys: hand.keys, nonce: newJoinNonce(), text: false })
  await side.check
  await hand.send('names', INTRO)
  await side.intro
  await side.go(null)
  await hand.send('welcome', NOTHING)
  // Its start was seen; the wait is not endless: it ends one wait later.
  expect(await Promise.race([side.welcome, later(1500).then(() => 'still waiting')])).toBeNull()
  await side.close()
})

it('H3: the new device ends its first wait when its time is up, or when it is cancelled', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  // Nobody has its code: the admin never comes.
  const waiting = await joinAsNew({ keys: w.phones.cleo.phone.keys, own: newcomer, scanned: admin, join: w.world.join, expires: 150 })
  expect(await quiet(waiting.expired)).toBe('waiting')
  await later(150)
  expect(await quiet(waiting.expired)).toBe('came')
  expect(await waiting.welcome).toBeNull()
  expect(w.world.joined.at(-1)!.isLeft).toBe(true)
  // Cancelled in the same wait: the wait ends and the room is left.
  const cancelled = await joinAsNew({ keys: w.phones.cleo.phone.keys, own: newcomer, scanned: admin, join: w.world.join })
  cancelled.giveUp()
  await cancelled.close()
  expect(await cancelled.welcome).toBeNull()
  expect(w.world.joined.at(-1)!.isLeft).toBe(true)
})

it('H3, J10: the admin’s side ends when the room’s time is up (as `expired`, not as the new device having stopped), so that nothing is signed for a device that can’t get the welcome', async () => {
  const w = await aWorld([])
  const { rawAdmin } = await ready(w, { expires: 400 })
  expect(await quiet(rawAdmin.expired)).toBe('waiting')
  await later(400)
  expect(await quiet(rawAdmin.expired)).toBe('came')
  expect(await quiet(rawAdmin.stopped)).toBe('waiting')
  await expect(rawAdmin.welcome(NOTHING)).rejects.toThrow()
})

it('J10: when the room’s time is up, an add signs nothing and the screen is told `expired`, not `stopped`', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join, expires: 1500 }, () => NOW)
  const device = await byHand(w, 'cleo', newcomer, admin)
  await handshake(w, device, admin, newcomer)
  await adminSide.went
  await adminSide.expired
  expect(await quiet(adminSide.stopped)).toBe('waiting')
  const pick = { player: w.phones.ben.made.entry.player, name: 'Ben', kind: 'device' as const, label: '' }
  await expect(adminSide.add(pick, w.g.keyA.assert)).rejects.toThrow(DEVICE_STOPPED)
  expect((await ada.db.list.get('current'))!.list.version).toBe(1)
})

it('H4: a hello again from the same device is sent the intro and the names again, a refused one the refusal again, and the intro keeps its nonce', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const rawAdmin = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join })
  const device = await byHand(w, 'cleo', newcomer, admin)
  const { hello } = await handshake(w, device, admin, newcomer)
  // The answers are signed and locked on the side, which `settle` doesn't wait for: under load they came a moment later.
  await vi.waitFor(() => expect([device.count('intro'), device.count('names')]).toEqual([1, 1]))
  await hello()
  await w.settle()
  await vi.waitFor(() => expect([device.count('intro'), device.count('names')]).toEqual([2, 2]))
  const intros = device.got.filter(line => line.action === 'intro')
  expect(intros[1].body.nonce).toBe(intros[0].body.nonce)
  await rawAdmin.close()

  const dan = await codeOf(w, 'dan')
  const refusing = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: dan, intro: INTRO, join: w.world.join, refuses: async () => true })
  const removed = await byHand(w, 'dan', dan, admin)
  const again = (await handshake(w, removed, admin, dan)).hello
  await vi.waitFor(() => expect([removed.count('intro'), removed.count('names'), removed.count('refused')]).toEqual([1, 0, 1]))
  await again()
  await w.settle()
  await vi.waitFor(() => expect([removed.count('intro'), removed.count('names'), removed.count('refused')]).toEqual([2, 0, 2]))
  await refusing.close()
})

it('J5: a hello again with another commitment, after the intro went out, is not answered: the admin goes on with the first one and is not stopped by it', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const rawAdmin = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join })
  const device = await byHand(w, 'cleo', newcomer, admin)
  const [first, second] = [newJoinNonce(), newJoinNonce()]
  const hello = async (nonce: string) => device.send('hello', { keys: device.keys, commit: await commitTo(pairSuite(admin, newcomer), nonce), text: false })
  await hello(first)
  await w.settle()
  expect(device.count('intro')).toBe(1)
  // The intro was lost, the person cancelled and scanned again: a new nonce, so a new commitment.
  await device.leave()
  await device.rejoin()
  await hello(second)
  await w.settle()
  expect(device.count('intro')).toBe(1)
  // The first nonce is still the one that counts: its reveal goes through, and the admin has not stopped.
  await device.send('reveal', { nonce: first })
  await w.settle()
  await device.send('go', { rank: null })
  await w.settle()
  expect(await quiet(rawAdmin.stopped)).toBe('waiting')
  expect((await rawAdmin.candidate).userId).toBeTruthy()
  expect(await quiet(rawAdmin.went)).toBe('came')
})

it('H4: the new device answers the same admin’s intro again with a reveal, keeps its check code, and takes the names twice without starting over', async () => {
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const hand = await byHand(w, 'ada', admin, newcomer)
  const side = await joinAsNew({ keys: w.phones.cleo.phone.keys, own: newcomer, scanned: admin, join: w.world.join })
  await w.settle()
  const nonce = newJoinNonce()
  await hand.send('intro', { keys: hand.keys, nonce, text: false })
  const check = await side.check
  await w.settle()
  expect(hand.count('reveal')).toBe(1)
  await hand.send('intro', { keys: hand.keys, nonce, text: false })
  await w.settle()
  expect(hand.count('reveal')).toBe(2)
  expect(hand.got.filter(line => line.action === 'reveal')[1].body).toEqual(hand.got.filter(line => line.action === 'reveal')[0].body)
  expect(await side.check).toBe(check)
  // An intro with another nonce is not the same admin's repeat: nothing is revealed for it.
  await hand.send('intro', { keys: hand.keys, nonce: newJoinNonce(), text: false })
  await w.settle()
  expect(hand.count('reveal')).toBe(2)
  await hand.send('names', INTRO)
  await hand.send('names', INTRO)
  expect(await side.intro).toEqual(INTRO)
  await side.close()
})

afterEach(() => void vi.unstubAllGlobals())
/** The connection log's lines without their times. */
const logged = () => readLog().map(line => line.replace(/^\S+ /, ''))

it('the log says each time a joining room is opened: once at the start, and again when the phone comes back to the front and enters it anew', async () => {
  vi.stubGlobal('localStorage', fakeStorage())
  let shown = () => {}
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: (_: string, handler: () => void) => void (shown = handler), removeEventListener: () => {} })
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const side = await joinAsNew({ keys: w.phones.cleo.phone.keys, own: newcomer, scanned: admin, join: w.world.join })
  expect(logged().filter(line => line === 'joining room opened')).toHaveLength(1)
  shown()
  await later(20)
  expect(logged().filter(line => line === 'joining room opened')).toHaveLength(2)
  expect(logged()).toContain('joining rejoined')
  await side.close()
})

it('a new device that gives up after it left the room itself (already on this device) sends no second stop', async () => {
  vi.stubGlobal('localStorage', fakeStorage())
  const w = await aWorld([])
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  // The new device's `stopped` sends are counted (the fake room sends nothing once left, where a real one fails with "disconnected").
  let stops = 0
  const join: typeof w.world.join = (config, room) => {
    const made = w.world.join(config, room)
    const makeAction = made.makeAction.bind(made)
    return Object.assign(made, { makeAction: (name: string) => {
      const port = makeAction(name)
      return name === 'stopped' ? { ...port, send: (...args: Parameters<typeof port.send>) => (stops++, port.send(...args)) } : port
    } })
  }
  const rawAdmin = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: w.world.join })
  const rawNew = await joinAsNew({ keys: w.phones.cleo.phone.keys, own: newcomer, scanned: admin, join })
  await rawAdmin.candidate
  await rawNew.intro
  await rawNew.stop()
  expect(stops).toBe(1)
  rawNew.giveUp()
  expect(await rawNew.welcome).toBeNull()
  expect(stops).toBe(1)
  expect(logged()).toContain('joining gave up')
})
