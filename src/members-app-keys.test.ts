import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { userIdOf } from './crypto/identity'
import { newPairCode, pairLink } from './crypto/joining'
import { deleteGroupKeys, loadGroupKeys } from './crypto/keys'
import { makeGift } from './crypto/gift'
import { addPhone, bodyOf, wireKeys } from './crypto/list'
import { signList } from './crypto/list-accept'
import Dexie from 'dexie'
import { MembersDatabase, membersDatabaseName } from './db/members-database'
import { keepGroupPhone, loadGroupPhone } from './db/own-phone'
import { newGroupId, startGroup } from './db/start-group'
import { fakeStorage } from './db/test-phones'
import { joinGroup, newJoinCode } from './members-app'
import { startAdminJoining } from './members-admin'
import { aWorld, NOW } from './members-test-world'
import { joinAsAdmin } from './sync/joining-room'

const GROUP = 'made-up-group'

/** Keys for each phone and group (docs/members-round2-plan.md WP-A): what a joining keeps, and where. The world's group is `made-up-group`. */

type World = Awaited<ReturnType<typeof aWorld>>

beforeEach(() => void vi.stubGlobal('localStorage', fakeStorage()))
afterEach(async () => {
  vi.unstubAllGlobals()
  // The world's group is always the same one.
  await deleteGroupKeys(GROUP)
})

const introOf = (group: string) => ({ group, groupName: 'Friday table', adminName: 'Ada' })

/** A device that joins (its code from `newJoinCode`, as the screen makes it), the admin's side that scanned it, and the joining. `named` is the group the admin says. */
async function aJoining(w: World, group?: string, named = GROUP, viaText = false) {
  const own = await newJoinCode(group)
  const admin = newPairCode(w.phones.ada.phone.publicKeys, w.phones.ada.phone.id)
  const db = new MembersDatabase(crypto.randomUUID())
  const adminSide = await startAdminJoining(w.phones.ada.db, w.phones.ada.phone, null, { keys: w.phones.ada.phone.keys, own: admin, scanned: own.pair, intro: introOf(named), join: w.world.join }, () => NOW)
  const joining = (await joinGroup(own, pairLink(admin), viaText, { join: w.world.join, openDb: () => db }))!
  return { own, admin, db, adminSide, joining }
}

it('a link counts as text on the new device: both sides are to compare the check code, and the names wait for the admin', async () => {
  const w = await aWorld([])
  const { adminSide, joining } = await aJoining(w, undefined, GROUP, true)
  const found = await adminSide.candidate
  expect(await joining.compare).toBe(true)
  expect(found.compare).toBe(true)
  expect(await joining.check).toBe(found.check)
  expect(await Promise.race([joining.intro.then(() => 'names'), new Promise(resolve => setTimeout(() => resolve('waiting'), 50))])).toBe('waiting')
  await adminSide.introduce()
  expect((await joining.intro).group).toBe(GROUP)
})

const wentLog = (w: World) => w.world.log.filter(line => line.action === 'go')

it('makes new keys for each joining from "+", and the keys of the group itself for "Scan in with the admin"', async () => {
  const [one, two] = [await newJoinCode(), await newJoinCode()]
  expect([one.group, one.phone.id === two.phone.id]).toEqual([null, false])
  const kept = newGroupId()
  expect(await keepGroupPhone(kept, one.phone)).toBe(true)
  const again = await newJoinCode(kept)
  expect([again.group, again.phone.id]).toEqual([kept, one.phone.id])
  await expect(newJoinCode('a-group-with-no-keys')).rejects.toThrow('no keys')
})

it('keeps new keys under the group the intro names, right before the device says go (so a list is never taken without them), and nowhere else', async () => {
  const w = await aWorld([])
  const { own, db, adminSide, joining } = await aJoining(w)
  await joining.intro
  expect(await joining.problem).toBeNull()
  expect(await loadGroupKeys(GROUP, 1)).toBeUndefined()
  const confirmed = joining.confirm()
  await adminSide.went
  expect(await loadGroupKeys(GROUP, 1)).toBeDefined()
  await adminSide.add({ player: w.player('cleo'), name: 'Cleo', kind: 'device', label: '' }, w.g.keyA.assert)
  expect(await confirmed).toBe(true)
  await db.open()
  expect((await db.list.get('current'))?.list.phones.some(({ id }) => id === own.phone.id)).toBe(true)
  expect((await loadGroupPhone(GROUP))?.id).toBe(own.phone.id)
  expect(fakeStorageOf().getItem('deck-atlas-open-group')).toBe(`deck-atlas-members-${GROUP}`)
})

it('forgets the keys again when the welcome is refused: the group is not joined, so the keys belong to no group', async () => {
  const w = await aWorld([])
  const own = await newJoinCode()
  const admin = newPairCode(w.phones.ada.phone.publicKeys, w.phones.ada.phone.id)
  const rawAdmin = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: own.pair, intro: introOf('group-refused-welcome'), join: w.world.join })
  const joining = (await joinGroup(own, pairLink(admin), false, { join: w.world.join, openDb: () => new MembersDatabase(crypto.randomUUID()) }))!
  await rawAdmin.candidate
  await joining.intro
  const confirmed = joining.confirm()
  await rawAdmin.went
  // The list is the admin's and well formed, but for another group than the one the intro named.
  const list = await signList(addPhone(bodyOf((await w.phones.ada.db.list.get('current'))!.list), { ...w.phones.cleo.made.entry, id: own.phone.id, keys: wireKeys(own.phone.publicKeys), added: NOW }), w.phones.ada.phone.keys, w.g.keyA.assert)
  const gift = await makeGift({ keys: w.phones.ada.phone.keys, list: bodyOf(list), secret: w.secret, to: [own.phone.id] })
  await expect(rawAdmin.welcome({ lists: [JSON.parse(JSON.stringify(list))], gift: JSON.parse(JSON.stringify(gift)) })).rejects.toThrow('did not say')
  expect(await confirmed).toBe(false)
  expect(await loadGroupKeys('group-refused-welcome', 1)).toBeUndefined()
  expect(await loadGroupKeys(GROUP, 1)).toBeUndefined()
})

/** A joining that said go and waits for the welcome, which the admin's side (by hand) does not send yet. */
async function waitingForWelcome(w: World, welcomeWait?: number) {
  const own = await newJoinCode()
  const admin = newPairCode(w.phones.ada.phone.publicKeys, w.phones.ada.phone.id)
  const rawAdmin = await joinAsAdmin({ keys: w.phones.ada.phone.keys, own: admin, scanned: own.pair, intro: introOf(GROUP), join: w.world.join })
  const joining = (await joinGroup(own, pairLink(admin), false, { join: w.world.join, openDb: () => new MembersDatabase(crypto.randomUUID()), welcomeWait }))!
  await rawAdmin.candidate
  await joining.intro
  await joining.problem
  return { own, rawAdmin, joining }
}

it('forgets the new keys and says it did not work when no welcome comes in time', async () => {
  const w = await aWorld([])
  const { rawAdmin, joining } = await waitingForWelcome(w, 40)
  const confirmed = joining.confirm()
  await rawAdmin.went
  expect(await loadGroupKeys(GROUP, 1)).toBeDefined()
  expect(await confirmed).toBe(false)
  expect(await loadGroupKeys(GROUP, 1)).toBeUndefined()
})

it('forgets the new keys at once when the person cancels while the device waits for the welcome, without waiting for the room', async () => {
  const w = await aWorld([])
  const { rawAdmin, joining } = await waitingForWelcome(w)
  const confirmed = joining.confirm()
  await rawAdmin.went
  expect(await loadGroupKeys(GROUP, 1)).toBeDefined()
  await joining.close()
  expect(await confirmed).toBe(false)
  expect(await loadGroupKeys(GROUP, 1)).toBeUndefined()
  expect(w.world.joined.at(-1)!.isLeft).toBe(true)
})

it('replaces keys left by a joining that did not finish when the phone holds no list for the group, so that the next joining can go on', async () => {
  const w = await aWorld([])
  const leftover = (await newJoinCode()).phone
  expect(await keepGroupPhone(GROUP, leftover)).toBe(true)
  const { own, db, adminSide, joining } = await aJoining(w)
  await joining.intro
  const confirmed = joining.confirm()
  await adminSide.went
  expect((await loadGroupPhone(GROUP))?.id).toBe(own.phone.id)
  await adminSide.add({ player: w.player('cleo'), name: 'Cleo', kind: 'device', label: '' }, w.g.keyA.assert)
  expect(await confirmed).toBe(true)
  await db.open()
  expect((await db.list.get('current'))?.list.phones.some(({ id }) => id === own.phone.id)).toBe(true)
})

it('keeps the keys of a phone that holds a list for the group, and does not go on', async () => {
  const w = await aWorld([])
  const kept = (await newJoinCode()).phone
  expect(await keepGroupPhone(GROUP, kept)).toBe(true)
  const { rawAdmin, joining } = await waitingForWelcome(w)
  // Another window made the group here after this one was shown the intro.
  await startGroup({ phone: kept, group: GROUP, groupName: 'Here table', myName: 'Ben', origin: 'https://atlas.example', rpId: 'atlas.example', passkeys: [] })
  try {
    expect(await joining.confirm()).toBe(false)
    expect((await loadGroupPhone(GROUP))?.id).toBe(kept.id)
    expect(await Promise.race([rawAdmin.went.then(() => 'went'), new Promise(resolve => setTimeout(() => resolve('quiet'), 50))])).toBe('quiet')
  } finally {
    await Dexie.delete(membersDatabaseName(GROUP))
  }
})

it('stops a joining from "+" whose admin names a group that is on this phone already, before it says go', async () => {
  const w = await aWorld([])
  const here = newGroupId()
  const phone = (await newJoinCode()).phone
  await keepGroupPhone(here, phone)
  await startGroup({ phone, group: here, groupName: 'Here table', myName: 'Ben', origin: 'https://atlas.example', rpId: 'atlas.example', passkeys: [] })
  const { joining, adminSide } = await aJoining(w, undefined, here)
  await joining.intro
  expect(await joining.problem).toBe('already-here')
  expect(await joining.confirm()).toBe(false)
  await joining.stop()
  expect(wentLog(w)).toHaveLength(0)
  await adminSide.close()
})

it('stops a "Scan in with the admin" from one group’s page whose admin names another group: its keys never join a group they were not made for', async () => {
  const w = await aWorld([])
  const mine = newGroupId()
  await keepGroupPhone(mine, (await newJoinCode()).phone)
  const { joining, adminSide } = await aJoining(w, mine, GROUP)
  await joining.intro
  expect(await joining.problem).toBe('other-group')
  expect(await joining.confirm()).toBe(false)
  await joining.stop()
  expect(wentLog(w)).toHaveLength(0)
  expect(await loadGroupKeys(GROUP, 1)).toBeUndefined()
  await adminSide.close()
})

it('lets a "Scan in with the admin" go on when the admin names the group of the page', async () => {
  const w = await aWorld([])
  await keepGroupPhone(GROUP, (await newJoinCode()).phone)
  const { joining, adminSide } = await aJoining(w, GROUP, GROUP)
  await joining.intro
  expect(await joining.problem).toBeNull()
  await joining.stop()
  await adminSide.close()
})

it('gives a phone in two groups a different phone id and connection user id in each', async () => {
  const [first, second] = [newGroupId(), newGroupId()]
  const [one, two] = [(await newJoinCode()).phone, (await newJoinCode()).phone]
  await keepGroupPhone(first, one)
  await keepGroupPhone(second, two)
  const [inFirst, inSecond] = [(await loadGroupPhone(first))!, (await loadGroupPhone(second))!]
  expect(inFirst.id).not.toBe(inSecond.id)
  expect(await userIdOf(inFirst.publicKeys)).not.toBe(await userIdOf(inSecond.publicKeys))
})

const fakeStorageOf = () => localStorage as unknown as ReturnType<typeof fakeStorage>

it('J5: cancelled and scanned again with the same admin code, a device commits to the same nonce (the admin holds the first commitment); another admin code, another nonce', async () => {
  const w = await aWorld([])
  const own = await newJoinCode()
  const [admin, other] = [newPairCode(w.phones.ada.phone.publicKeys, w.phones.ada.phone.id), newPairCode(w.phones.ben.phone.publicKeys, w.phones.ben.phone.id)]
  const commits = () => w.world.log.filter(line => line.action === 'hello').map(line => (JSON.parse(line.text) as { commit: string }).commit)
  const join = async (scanned: typeof admin) => {
    const joining = (await joinGroup(own, pairLink(scanned), false, { join: w.world.join }))!
    await w.settle()
    await joining.close()
  }
  await startAdminJoining(w.phones.ada.db, w.phones.ada.phone, null, { keys: w.phones.ada.phone.keys, own: admin, scanned: own.pair, intro: introOf(GROUP), join: w.world.join }, () => NOW)
  await startAdminJoining(w.phones.ben.db, w.phones.ben.phone, null, { keys: w.phones.ben.phone.keys, own: other, scanned: own.pair, intro: introOf(GROUP), join: w.world.join }, () => NOW)
  await join(admin)
  await join(admin)
  expect(commits()).toHaveLength(2)
  expect(commits()[0]).toBe(commits()[1])
  await join(other)
  expect(commits()[2]).not.toBe(commits()[0])
})
