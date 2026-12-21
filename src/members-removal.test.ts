import { expect, it } from 'vitest'
import { userIdOf } from './crypto/identity'
import { newPairCode } from './crypto/joining'
import { publicKeysOf } from './crypto/keys'
import { openGiftAsRecovery } from './crypto/gift'
import { bodyOf } from './crypto/list'
import { openRecoveryKeys } from './crypto/recovery'
import { takeEdits } from './db/members-store'
import { newestSecret } from './db/members-sync'
import { adminRemove, startAdminJoining } from './members-admin'
import { exportMembersFile, importMembersFile } from './members-file-link'
import { startJoining } from './members-join'
import { aWorld, NOW, type Name } from './members-test-world'
import { FileProblem } from './sync/limits'

type World = Awaited<ReturnType<typeof aWorld>>
const userOf = async (w: World, name: Name) => (await userIdOf(await publicKeysOf(w.phones[name].made.keys)))!

/** Ada (admin), Ben, Cleo, Dan and Xena are listed; Ada, Ben, Cleo and Xena are online, Dan is away. Ada and Cleo have edits; then Ada removes Xena. */
async function afterRemoval() {
  const w = await aWorld(['cleo', 'dan', 'xena'])
  await takeEdits(w.phones.ada.db, [await w.makePlayer('ada', 'Ada'), await w.makeDeck('ada')], NOW)
  for (const name of ['ada', 'ben', 'cleo', 'xena'] as const) await w.connect(name)
  await w.settle()
  const removed = (await adminRemove(w.phones.ada.db, w.phones.ada.phone, [w.phones.xena.made.id], w.g.keyA.assert, NOW))!
  await w.phones.ada.link!.moveToNewestSecret()
  await w.settle()
  return { w, removed }
}

it('removes a phone: the others get the new list and the new secret in the old room and move to the new one, the removed phone is left alone in the old one', async () => {
  const { w, removed } = await afterRemoval()
  expect(removed.version).toBeGreaterThan(1)
  expect(removed.removed).toEqual([{ id: w.phones.xena.made.id, name: 'Xena', at: NOW, keys: w.phones.xena.made.entry.keys, player: w.phones.xena.made.entry.player }])
  for (const name of ['ada', 'ben', 'cleo'] as const) {
    expect((await w.phones[name].db.list.get('current'))!.list.version).toBe(removed.version)
    expect((await newestSecret(w.phones[name].db))!.secret.number).toBe(2)
  }
  expect(w.phones.ben.seen.secrets).toEqual([2])
  expect(w.phones.cleo.seen.secrets).toEqual([2])
  // Everything the removed phone's games and decks were stays: Ada's records are on every phone that stays.
  expect(Object.keys(await w.records('ben')).sort()).toEqual([w.deck('ada'), w.player('ada')].sort())
  // The removed phone, still in the old room, got the newest list from the members' doors (and so knows it was removed), and no secret: no gift came to it.
  const xena = await userOf(w, 'xena')
  expect((await w.phones.xena.db.list.get('current'))!.list.version).toBe(removed.version)
  expect((await newestSecret(w.phones.xena.db))!.secret.number).toBe(1)
  const afterSecret = w.world.log.filter(line => line.to === xena && line.action === 'gift' && line.from !== xena)
  expect(afterSecret).toEqual([])
  expect(w.phones.xena.seen.removed).toBe(1)

  // The phones that stay meet in the room of the new secret and exchange edits; Xena, still in the old room, hears nobody.
  await takeEdits(w.phones.cleo.db, [await w.makePlayer('cleo', 'Cleo')], NOW)
  await w.phones.cleo.link!.share((await w.phones.cleo.db.edits.toArray()).map(({ id }) => id))
  await takeEdits(w.phones.xena.db, [await w.makePlayer('xena', 'Xena late')], NOW)
  await w.phones.xena.link!.share((await w.phones.xena.db.edits.toArray()).map(({ id }) => id))
  await w.settle()
  expect(Object.keys(await w.records('ada'))).toContain(w.player('cleo'))
  expect(Object.keys(await w.records('ada'))).not.toContain(w.player('xena'))
  expect(w.phones.ada.seen.online.at(-1)!.sort()).toEqual([w.phones.ben.made.id, w.phones.cleo.made.id].sort())
})

it('seals the new secret for every phone that is left and for the recovery key, and for nobody removed', async () => {
  const { w, removed } = await afterRemoval()
  const { gift } = (await newestSecret(w.phones.ada.db))!
  expect(Object.keys(gift!.boxes).sort()).toEqual(removed.phones.map(({ id }) => id).sort())
  expect(Object.keys(gift!.boxes)).not.toContain(w.phones.xena.made.id)
  const recovery = (await openRecoveryKeys(w.g.code, removed.group, removed.recovery.box))!
  expect((await openGiftAsRecovery(recovery, bodyOf(removed), gift))!.number).toBe(2)
})

it('brings a listed device that was away up to date by the same two scans, with no passkey, and not a removed one', async () => {
  const { w } = await afterRemoval()
  const { dan } = w.phones
  const adminCode = newPairCode(await publicKeysOf(w.phones.ada.made.keys), w.phones.ada.made.id)
  const danCode = newPairCode(await publicKeysOf(dan.made.keys), dan.made.id)
  const adminSide = await startAdminJoining(w.phones.ada.db, w.phones.ada.phone, w.phones.ada.link!, { keys: w.phones.ada.phone.keys, own: adminCode, scanned: danCode, intro: { group: w.first.group, groupName: 'Friday table', adminName: 'Ada' }, join: w.world.join }, () => NOW)
  const side = await startJoining(dan.phone, { own: danCode, scanned: adminCode, join: w.world.join }, () => dan.db)
  expect(await adminSide.candidate).toMatchObject({ status: 'listed' })
  await side.intro
  await side.confirm()
  await expect(adminSide.add({ player: 'x', name: 'x', kind: 'device', label: '' }, w.g.keyA.assert)).rejects.toThrow('listed')
  await adminSide.catchUp()
  const joined = (await side.done)!
  expect(joined).toMatchObject({ caughtUp: true, secret: 2 })
  expect((await dan.db.list.get('current'))!.list.removed.map(({ id }) => id)).toEqual([w.phones.xena.made.id])
  await w.connect('dan')
  await w.settle()
  expect(Object.keys(await w.records('dan')).sort()).toEqual([w.deck('ada'), w.player('ada')].sort())

  // The removed phone scans in the same way and is told it was removed: it has to join with new keys.
  const xenaCode = newPairCode(await publicKeysOf(w.phones.xena.made.keys), w.phones.xena.made.id)
  const again = await startAdminJoining(w.phones.ada.db, w.phones.ada.phone, w.phones.ada.link!, { keys: w.phones.ada.phone.keys, own: adminCode, scanned: xenaCode, intro: { group: w.first.group, groupName: 'Friday table', adminName: 'Ada' }, join: w.world.join }, () => NOW)
  const xenaSide = await startJoining(w.phones.xena.phone, { own: xenaCode, scanned: adminCode, join: w.world.join }, () => w.phones.xena.db)
  expect(await again.candidate).toMatchObject({ status: 'removed' })
  // The removed phone is told it was refused (not shown the group), so that its screen can say so and offer new keys.
  await xenaSide.refused
  expect(await Promise.race([xenaSide.intro.then(() => 'intro'), new Promise(resolve => setTimeout(() => resolve('none'), 50))])).toBe('none')
  await expect(again.add({ player: 'x', name: 'x', kind: 'device', label: '' }, w.g.keyA.assert)).rejects.toThrow('removed')
  await expect(again.catchUp()).rejects.toThrow('removed')
  await again.close()
  await xenaSide.close()
})

it('a removed phone that scans in by text gets the check code like any device, and is told it was removed only after its reveal (re-review N5)', async () => {
  const { w } = await afterRemoval()
  const adminCode = newPairCode(await publicKeysOf(w.phones.ada.made.keys), w.phones.ada.made.id)
  const xenaCode = newPairCode(await publicKeysOf(w.phones.xena.made.keys), w.phones.xena.made.id)
  const again = await startAdminJoining(w.phones.ada.db, w.phones.ada.phone, w.phones.ada.link!, { keys: w.phones.ada.phone.keys, own: adminCode, scanned: xenaCode, intro: { group: w.first.group, groupName: 'Friday table', adminName: 'Ada' }, join: w.world.join, byText: true }, () => NOW)
  const xenaSide = await startJoining(w.phones.xena.phone, { own: xenaCode, scanned: adminCode, join: w.world.join, byText: true }, () => w.phones.xena.db)
  const found = await again.candidate
  expect(found).toMatchObject({ status: 'removed', compare: true })
  expect(found.check).not.toBe('')
  // Both people can compare: the codes are the same, and the screen of the removed device shows the refusal only after "Matches".
  expect(await xenaSide.compare).toBe(true)
  expect(await xenaSide.check).toBe(found.check)
  await xenaSide.refused
  await again.close()
  await xenaSide.close()
})

it('catches a device that was away up from a file made after the removal, and a removed phone can’t open it', async () => {
  const { w } = await afterRemoval()
  const file = await exportMembersFile(w.phones.ben.db)
  expect(JSON.parse(file)).toMatchObject({ app: 'deck-atlas', format: 'members/1', number: 2, gift: { number: 2 } })
  expect(file).not.toContain('Made-up Commander')

  const { dan, xena } = w.phones
  const imported = await importMembersFile(dan.db, dan.phone, file, NOW)
  expect(imported).toMatchObject({ secret: 2, forged: 0 })
  expect(imported.lists).toBeGreaterThan(0)
  expect((await dan.db.list.get('current'))!.list.removed.map(({ id }) => id)).toEqual([xena.made.id])
  expect((await newestSecret(dan.db))!.secret.number).toBe(2)
  expect(Object.keys(await w.records('dan')).sort()).toEqual([w.deck('ada'), w.player('ada')].sort())
  // Again: nothing new.
  expect(await importMembersFile(dan.db, dan.phone, file, NOW)).toMatchObject({ secret: null, forged: 0 })

  // The removed phone has no box in the header: the file can't be opened. A file of another group, an old file and damage are told apart.
  const held = await xena.db.edits.count()
  await expect(importMembersFile(xena.db, xena.phone, file, NOW)).rejects.toThrow(FileProblem)
  await expect(importMembersFile(xena.db, xena.phone, file, NOW)).rejects.toThrow('taken off the list')
  expect(await xena.db.edits.count()).toBe(held)
  expect((await newestSecret(xena.db))!.secret.number).toBe(1)
  await expect(importMembersFile(dan.db, dan.phone, file.replace('"group":"made-up-group"', '"group":"another"'), NOW)).rejects.toThrow('another group')
  await expect(importMembersFile(dan.db, dan.phone, JSON.stringify({ ...JSON.parse(file), format: 1 }), NOW)).rejects.toThrow('old version')
  await expect(importMembersFile(dan.db, dan.phone, file.slice(0, -10), NOW)).rejects.toThrow(FileProblem)
  await expect(importMembersFile(dan.db, dan.phone, JSON.stringify({ ...JSON.parse(file), body: JSON.parse(file).body.slice(0, -4) + 'AAAA' }), NOW)).rejects.toThrow('damaged')
  await expect(importMembersFile(dan.db, dan.phone, 'not a file', NOW)).rejects.toThrow('Deck Atlas')
})
