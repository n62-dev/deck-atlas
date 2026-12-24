import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { newPairCode } from './crypto/joining'
import { publicKeysOf } from './crypto/keys'
import { devicesOf } from './db/admin-panel'
import { NOT_DELIVERED } from './db/admin-lock'
import { fakeStorage } from './db/test-phones'
import { markWithoutGroup, withoutGroup } from './db/without-group'
import { adminRemove, startAdminJoining } from './members-admin'
import { startJoining } from './members-join'
import { aWorld, NOW, type Name } from './members-test-world'

/** The leftover of a joining that broke off after the admin's Add: the admin's phone remembers it until the device is there or off the list. Made-up names only. */

beforeEach(() => void vi.stubGlobal('localStorage', fakeStorage()))
afterEach(() => void vi.unstubAllGlobals())

type World = Awaited<ReturnType<typeof aWorld>>
const codeOf = async (w: World, name: Name) => newPairCode(await publicKeysOf(w.phones[name].made.keys), w.phones[name].made.id)
const marked = async (w: World) => (await devicesOf(w.phones.ada.db, w.phones.ada.made.id, NOW)).filter(({ noGroup }) => noGroup).map(({ id }) => id)

/** Cleo scans in and both people said yes; `add` is the admin's button. */
async function waiting(w: World) {
  const [admin, newcomer] = [await codeOf(w, 'ada'), await codeOf(w, 'cleo')]
  const { ada, cleo, ben } = w.phones
  const adminSide = await startAdminJoining(ada.db, ada.phone, ada.link ?? null, { keys: ada.phone.keys, own: admin, scanned: newcomer, intro: { group: w.first.group, groupName: 'Friday table', adminName: 'Ada' }, join: w.world.join, rejoinWait: 40 }, () => NOW)
  const side = await startJoining(cleo.phone, { own: newcomer, scanned: admin, join: w.world.join }, () => cleo.db)
  await adminSide.candidate
  await side.intro
  await side.confirm()
  await adminSide.went
  const newRoom = w.world.joined.at(-1)!
  return { side, newRoom, add: () => adminSide.add({ player: ben.made.entry.player, name: 'Cleo', kind: 'device', label: '' }, w.g.keyA.assert) }
}

it('a device that got the group is not marked', async () => {
  const w = await aWorld([])
  const { add, side } = await waiting(w)
  await add()
  await side.done
  expect(await marked(w)).toEqual([])
})

it('one that dropped out before it got the group is marked, until Add again reaches it', async () => {
  const w = await aWorld([])
  const { add, newRoom, side } = await waiting(w)
  newRoom.drop()
  await expect(add()).rejects.toThrow(NOT_DELIVERED)
  expect(await marked(w)).toEqual([w.phones.cleo.made.id])
  newRoom.back()
  await add()
  await side.done
  expect(await marked(w)).toEqual([])
})

it('the mark goes when the device is seen in the group’s room', async () => {
  const w = await aWorld(['cleo'])
  markWithoutGroup(w.first.group, w.phones.cleo.made.id)
  await w.connect('ada')
  await w.connect('ben')
  await w.settle()
  expect(await marked(w)).toEqual([w.phones.cleo.made.id])
  await w.connect('cleo')
  await w.settle()
  expect(await marked(w)).toEqual([])
})

it('the mark goes when the device is removed', async () => {
  const w = await aWorld([])
  const { add, newRoom } = await waiting(w)
  newRoom.drop()
  await expect(add()).rejects.toThrow(NOT_DELIVERED)
  expect(await marked(w)).toEqual([w.phones.cleo.made.id])
  await adminRemove(w.phones.ada.db, w.phones.ada.phone, [w.phones.cleo.made.id], w.g.keyA.assert, NOW)
  expect(withoutGroup(w.first.group)).toEqual([])
})
