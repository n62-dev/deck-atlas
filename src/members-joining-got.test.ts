import { expect, it } from 'vitest'
import { newPairCode, type PairCode } from './crypto/joining'
import { publicKeysOf } from './crypto/keys'
import { NOT_DELIVERED } from './db/admin-lock'
import { startAdminJoining } from './members-admin'
import { startJoining } from './members-join'
import type { Link } from './members-link'
import { aWorld, NOW, type Name } from './members-test-world'
import type { JoinRoom } from './sync/room-port'

/**
 * The new device says that it got the group, and only then is it added for the admin (Norman's move, 23 Dec 2026): the welcome went into a connection that was dead and had not
 * noticed, the admin's phone took that for delivered and left, and the new device never got it. Made-up names only.
 */

type World = Awaited<ReturnType<typeof aWorld>>
const codeOf = async (w: World, name: Name): Promise<PairCode> => newPairCode(await publicKeysOf(w.phones[name].made.keys), w.phones[name].made.id)
const INTRO = { group: 'made-up-group', groupName: 'Friday table', adminName: 'Ada' }
const later = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** A room whose first `lost` messages of `action` are sent without an error and never arrive, as on a dead connection. */
const losing = (w: World, action: string, lost: number): { join: JoinRoom; sent: () => number } => {
  let sent = 0
  const join: JoinRoom = (config, roomId) => {
    const room = w.world.join(config, roomId)
    const make = room.makeAction
    room.makeAction = name => {
      const port = make(name)
      return name === action ? { ...port, send: async (data, options) => (++sent <= lost ? undefined : port.send(data, options)) } : port
    }
    return room
  }
  return { join, sent: () => sent }
}

/** Both scanned, and the new device waits for the group. */
async function waiting(w: World, options: { adminJoin?: JoinRoom; newJoin?: JoinRoom; link?: Link; rejoinWait?: number; stay?: number; lookAgain?: number; onMissing?: (missing: boolean) => void } = {}) {
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada, cleo, ben } = w.phones
  const { rejoinWait, stay } = options
  const adminSide = await startAdminJoining(ada.db, ada.phone, options.link ?? null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: INTRO, join: options.adminJoin ?? w.world.join, rejoinWait, stay }, () => NOW)
  const side = await startJoining(cleo.phone, { own: newcomer, scanned: admin, join: options.newJoin ?? w.world.join, lookAgain: options.lookAgain, onMissing: options.onMissing }, () => cleo.db)
  await adminSide.candidate
  await side.intro
  await side.confirm()
  await adminSide.went
  const [adminRoom, newRoom] = w.world.joined.slice(-2)
  const add = () => adminSide.add({ player: ben.made.entry.player, name: 'Ben', kind: 'device', label: '' }, w.g.keyA.assert)
  return { adminSide, side, adminRoom, newRoom, add }
}

it('a welcome lost in a dead connection is not taken for delivered: it is sent again when the device is back, and only then is it added', async () => {
  const w = await aWorld([])
  const { join, sent } = losing(w, 'welcome', 1)
  const { side, adminRoom, newRoom, add } = await waiting(w, { adminJoin: join })
  let added = false
  const adding = add().then(list => ((added = true), list))
  await expect.poll(sent).toBe(1)
  // The connection notices that it is dead only now.
  newRoom.drop()
  await later(30)
  expect([added, adminRoom.isLeft]).toEqual([false, false])
  newRoom.back()
  const list = await adding
  expect((await side.done)?.caughtUp).toBe(false)
  expect(sent()).toBe(2)
  // Signed once, and both have left.
  expect(list.version).toBe(2)
  await w.settle()
  expect([adminRoom.isLeft, newRoom.isLeft]).toEqual([true, true])
})

it('a device that does not come back is said to be without the group; Add again sends it once it is back, and signs nothing more', async () => {
  const w = await aWorld([])
  const { join, sent } = losing(w, 'welcome', 1)
  const { side, adminRoom, newRoom, add } = await waiting(w, { adminJoin: join, rejoinWait: 40 })
  const adding = expect(add()).rejects.toThrow(NOT_DELIVERED)
  await expect.poll(sent).toBe(1)
  newRoom.drop()
  await adding
  expect(adminRoom.isLeft).toBe(false)
  newRoom.back()
  expect((await add()).version).toBe(2)
  expect(await side.done).not.toBeNull()
})

it('a new device that lost the admin enters the room again by itself, and gets the group in the same Add; then it stops looking', async () => {
  const missing: boolean[] = []
  const w = await aWorld([])
  const { side, newRoom, add } = await waiting(w, { lookAgain: 40, onMissing: now => void missing.push(now) })
  // Dropped for good on this connection: nobody calls `back`.
  newRoom.drop()
  expect(missing).toEqual([true])
  expect((await add()).version).toBe(2)
  expect(await side.done).not.toBeNull()
  expect(missing).toEqual([true, false])
  const rooms = w.world.joined.length
  await later(150)
  expect(w.world.joined.length).toBe(rooms)
})

it('a device that stays silent on a connection that seems fine is said to be without the group', async () => {
  const w = await aWorld([])
  const { add, side } = await waiting(w, { adminJoin: losing(w, 'welcome', 1).join, stay: 400 })
  await expect(add()).rejects.toThrow(NOT_DELIVERED)
  await add()
  expect(await side.done).not.toBeNull()
})

it('a lost "got" is said again when the welcome comes again: the device joins once', async () => {
  const w = await aWorld([])
  const { join, sent } = losing(w, 'got', 1)
  const { add, side } = await waiting(w, { newJoin: join, stay: 400 })
  await expect(add()).rejects.toThrow(NOT_DELIVERED)
  await add()
  expect(sent()).toBe(2)
  expect(await side.done).not.toBeNull()
})

it('a device whose "got" was lost for good but that is in the group\u2019s own room counts as added', async () => {
  const w = await aWorld([])
  let online: string[] = []
  const link = { refresh: async () => {}, connection: () => ({ online: () => online }) } as unknown as Link
  const { add, side, newRoom } = await waiting(w, { newJoin: losing(w, 'got', 9).join, link, rejoinWait: 40 })
  const adding = add()
  await expect.poll(() => w.phones.cleo.db.secrets.count()).toBe(1)
  newRoom.drop()
  online = [w.phones.cleo.made.id]
  expect((await adding).version).toBe(2)
  expect(await side.done).not.toBeNull()
})

it('a connection of the group that fails to tell the others does not stop the new device from getting the group', async () => {
  const w = await aWorld([])
  const link = { refresh: async () => Promise.reject(new Error('offline')), connection: () => ({ online: () => [] }) } as unknown as Link
  const { add, side } = await waiting(w, { link })
  await add()
  expect(await side.done).not.toBeNull()
})

it('an admin\u2019s device of an older build, which doesn\u2019t know "got", is told nothing, and the device joins as before', async () => {
  const w = await aWorld([])
  // Its intro doesn't say that it knows, and neither does the new device's hello as it hears it.
  const older = (action: string): JoinRoom => (config, roomId) => {
    const room = w.world.join(config, roomId)
    const make = room.makeAction
    room.makeAction = name => {
      const port = make(name)
      const strip = (data: string) => JSON.stringify({ ...(JSON.parse(data) as object), confirms: undefined })
      return name === action ? { ...port, send: (data, options) => port.send(strip(data), options) } : port
    }
    return room
  }
  const { add, side } = await waiting(w, { adminJoin: older('intro'), newJoin: older('hello') })
  await add()
  expect(await side.done).not.toBeNull()
  expect(w.world.log.some(({ action }) => action === 'got')).toBe(false)
})
