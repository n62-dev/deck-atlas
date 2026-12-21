import { expect, it } from 'vitest'
import { addPhone, bodyOf, recoveredList, removePhones } from '../crypto/list'
import { signListWithRecovery } from '../crypto/list-accept'
import { sent } from '../crypto/made-up-list'
import { newRecoveryCode } from '../crypto/recovery'
import { memberPhone } from '../members-link'
import { recoverAdmin, removedDevices } from '../members-handover'
import { MembersDatabase } from './members-database'
import { firstList, readRecords, takeList } from './members-store'
import { noteHeard } from './members-sync'
import { aMembersGroup, at, NOW } from './members-test-group'

// Re-review N1 (2026-12-21, Norman: "Refuse, unless chosen"): a list at a higher term that lists a phone this phone has removed is refused, unless it names the phone in `restored`.
// Before, a recovery from a device that missed a removal put the removed (stolen) phone back on every phone, quietly.

/** Two phones that hold version 2 (Cleo added); then the first takes the removal of Ben's phone, and the second (stale) does not hear of it. */
async function aMissedRemoval() {
  const w = await aMembersGroup()
  const { g, db } = w
  const v2 = sent(await g.signAsAdmin(addPhone(g.body, { ...g.cleo.entry, added: at(0) })))
  await takeList(db, v2, NOW)
  const stale = new MembersDatabase(crypto.randomUUID())
  await firstList(stale, sent(await g.signAsAdmin(g.body)), NOW)
  await takeList(stale, v2, NOW)
  const held = (await db.list.get('current'))!.list
  await takeList(db, sent(await g.signAsAdmin(removePhones(bodyOf(held), [g.ben.id], [], at(3)))), NOW)
  await noteHeard(stale, NOW)
  return { ...w, stale }
}

it('refuses a recovery that was made on a device that missed a removal: the removed phone stays removed, and what it signs does not count', async () => {
  const { g, db, stale, take, makePlayer } = await aMissedRemoval()
  const recovered = await recoverAdmin(stale, await memberPhone(g.cleo.keys), g.code, newRecoveryCode(), 'https://atlas.example', 'atlas.example', NOW)
  expect(recovered?.phones.some(({ id }) => id === g.ben.id)).toBe(true)
  expect(recovered?.restored).toBeUndefined()
  expect(await takeList(db, sent(recovered), NOW)).toBeNull()
  expect((await db.list.get('current'))!.list.removed.map(({ id }) => id)).toEqual([g.ben.id])
  expect(await take([await makePlayer(g.ben, 'Thief', NOW)])).toBe(0)
  expect((await readRecords(db, 'players')).some(({ name }) => name === 'Thief')).toBe(false)
})

it('takes a recovery that names the removed phone in `restored`, and then its edits count again', async () => {
  const { g, db, take, makePlayer } = await aMissedRemoval()
  const held = bodyOf((await db.list.get('current'))!.list)
  const keys = (await g.recoveryKeys())!
  const back = { ...g.ben.entry, added: NOW }
  const list = recoveredList(held, { phones: [...held.phones, back], removed: held.removed.filter(({ id }) => id !== g.ben.id), restored: [g.ben.id] })
  const taken = await takeList(db, sent(await signListWithRecovery(list, keys)), NOW)
  expect(taken?.phones.some(({ id }) => id === g.ben.id)).toBe(true)
  expect(taken?.restored).toEqual([g.ben.id])
  expect(await take([await makePlayer(g.ben, 'Ben', NOW)])).toBe(1)
})

it('a restored list does not carry `restored` on to the next version, and still refuses a removed phone that comes back without it', async () => {
  const { g, db, takeNext } = await aMissedRemoval()
  const held = bodyOf((await db.list.get('current'))!.list)
  const keys = (await g.recoveryKeys())!
  const list = recoveredList(held, { phones: [...held.phones, { ...g.ben.entry, added: NOW }], removed: [], restored: [g.ben.id] })
  await takeList(db, sent(await signListWithRecovery(list, keys)), NOW)
  expect((await takeNext({}))?.restored).toBeUndefined()
})

it('recoverAdmin leaves a removed device removed unless it was chosen, and lists it with `restored` when it was', async () => {
  const stays = await aMissedRemoval()
  const { g } = stays
  expect(await removedDevices(stays.db)).toEqual([{ id: g.ben.id, name: g.ben.entry.name }])
  const stay = (await recoverAdmin(stays.db, await memberPhone(g.cleo.keys), g.code, newRecoveryCode(), 'https://atlas.example', 'atlas.example', NOW))!
  expect(stay.phones.some(({ id }) => id === g.ben.id)).toBe(false)
  expect(stay.removed.map(({ id }) => id)).toEqual([g.ben.id])
  expect(stay.restored).toBeUndefined()
  const chosen = await aMissedRemoval()
  const back = (await recoverAdmin(chosen.db, await memberPhone(chosen.g.cleo.keys), chosen.g.code, newRecoveryCode(), 'https://atlas.example', 'atlas.example', NOW, [], [chosen.g.ben.id]))!
  expect(back.phones.map(({ id }) => id)).toContain(chosen.g.ben.id)
  expect(back.removed).toEqual([])
  expect(back.restored).toEqual([chosen.g.ben.id])
})
