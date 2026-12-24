import { expect, it } from 'vitest'
import { userIdOf } from './crypto/identity'
import { publicKeysOf } from './crypto/keys'
import { awayDevices, DOOR_MS } from './db/members-doors'
import { newestSecret } from './db/members-sync'
import { adminRemove } from './members-admin'
import { changeRecoveryCode, newCode, recoverAdmin } from './members-handover'
import { aWorld, NOW, type Name } from './members-test-world'

/** A removed device is told by the door in every group, also when nobody else is away: the door stays open the full 30 days after a removal (Norman, 2026-12-24). */

type World = Awaited<ReturnType<typeof aWorld>>
const userOf = async (w: World, name: Name) => (await userIdOf(await publicKeysOf(w.phones[name].made.keys)))!
const clock = { now: NOW }
const connect = (w: World, name: Name) => w.connect(name, { now: () => clock.now })
/** What this phone was sent by others, by action. */
const sentTo = async (w: World, name: Name) => {
  const user = await userOf(w, name)
  return w.world.log.filter(line => line.to === user && line.from !== user && line.delivered)
}

/** A group of two, Ada (admin) and Ben; Ada removes Ben, who is online or not. */
async function removeBen(online: boolean) {
  clock.now = NOW
  const w = await aWorld()
  await connect(w, 'ada')
  if (online) await connect(w, 'ben')
  await w.settle()
  w.world.log.length = 0
  await adminRemove(w.phones.ada.db, w.phones.ada.phone, [w.phones.ben.made.id], w.g.keyA.assert, NOW)
  await w.phones.ada.link!.moveToNewestSecret()
  await w.settle()
  return w
}

it('tells the removed device of a group of two that is online, and gives it only the lists', async () => {
  const w = await removeBen(true)
  expect(w.phones.ben.seen.removed).toBe(1)
  expect(new Set((await sentTo(w, 'ben')).map(line => line.action))).toEqual(new Set(['lists']))
  expect((await newestSecret(w.phones.ben.db))!.secret.number).toBe(1)
  // Nobody is away: the panel says nothing of the door, now or after it closed.
  for (const now of [NOW, NOW + DOOR_MS]) expect(await awayDevices(w.phones.ada.db, w.phones.ada.made.id, now)).toEqual([])
})

it('tells one that comes back within the 30 days, also after both apps were started again, and not after them', async () => {
  const w = await removeBen(false)
  clock.now = NOW + DOOR_MS - 1000
  await w.phones.ada.link!.leave()
  await connect(w, 'ada')
  await connect(w, 'ben')
  await w.settle()
  expect(w.phones.ben.seen.removed).toBe(1)

  const late = await removeBen(false)
  clock.now = NOW + DOOR_MS
  await late.phones.ada.link!.leave()
  await connect(late, 'ada')
  await connect(late, 'ben')
  await late.settle()
  expect(late.phones.ben.seen.removed).toBe(0)
  expect(await sentTo(late, 'ben')).toEqual([])
})

it('a removed device that a recovery brings back gets the new secret from the door that was open for telling it', async () => {
  const w = await removeBen(false)
  const { ada, ben } = w.phones
  await recoverAdmin(ada.db, ada.phone, w.g.code, newCode(), 'https://atlas.example', 'atlas.example', NOW, [], [ben.made.id])
  // A new gift, for him too (the app's `settleAdmin` makes it).
  await changeRecoveryCode(ada.db, ada.phone, newCode(), w.g.keyA.assert, NOW)
  await ada.link!.refresh()
  await w.settle()
  await connect(w, 'ben')
  await w.settle()
  expect(ben.seen.removed).toBe(0)
  expect((await newestSecret(ben.db))!.secret.number).toBe(2)
})
