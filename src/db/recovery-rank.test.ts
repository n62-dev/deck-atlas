import { expect, it } from 'vitest'
import { MAX_AHEAD } from '../core/replay'
import { bodyOf, recoveredList, removePhones } from '../crypto/list'
import { signListWithRecovery } from '../crypto/list-accept'
import { sent } from '../crypto/made-up-list'
import { takeList } from './members-store'
import { aMembersGroup, at, NOW } from './members-test-group'

// Review F2 (2026-12-21): the recovery code ranks above everything. A list at a higher term is exempt from the cutoff and `removed` checks; one whose cutoff is far ahead of
// this phone's clock is held back (not taken yet), so a wrong clock can't stop every edit. The group and the lowest suite stay as they were, also for a higher term.

type World = Awaited<ReturnType<typeof aMembersGroup>>
const recovered = async ({ g, db }: World, changes: Parameters<typeof recoveredList>[1], over = {}) =>
  sent(await signListWithRecovery({ ...recoveredList(bodyOf((await db.list.get('current'))!.list), changes), ...over }, (await g.recoveryKeys())!))

it('holds back a list whose cutoff is more than a day ahead of this phone’s clock, and takes it once the clock has caught up', async () => {
  const { g, takeNext, makePlayer, take } = await aMembersGroup()
  expect(await takeNext({ cutoff: Number.MAX_SAFE_INTEGER })).toBeNull()
  expect(await takeNext({ cutoff: NOW + MAX_AHEAD + 1 })).toBeNull()
  // The group goes on: edits still count.
  expect(await take([await makePlayer(g.ben, 'Ben', NOW)])).toBe(1)
  expect((await takeNext({ cutoff: NOW + MAX_AHEAD }))!.cutoff).toBe(NOW + MAX_AHEAD)
})

it('a list at a higher term can lower a cutoff that was set far ahead, and the group works again', async () => {
  const w = await aMembersGroup()
  const { g, db, take, makePlayer, first } = w
  const far = sent(await g.signAsAdmin({ ...bodyOf(first), version: 2, cutoff: Number.MAX_SAFE_INTEGER }))
  // A phone whose own clock was as wrong took it (before this fix, or by a wrong clock of its own).
  expect(await takeList(db, far, Number.MAX_SAFE_INTEGER - MAX_AHEAD)).not.toBeNull()
  expect(await take([await makePlayer(g.ben, 'Ben', NOW)])).toBe(0)
  const list = await takeList(db, await recovered(w, { cutoff: NOW }), NOW)
  expect(list?.cutoff).toBe(NOW)
  expect(await take([await makePlayer(g.ben, 'Ben', NOW)])).toBe(1)
})

it('a list at a higher term may leave out a removed device or lower the cutoff, but a list at the same term may not', async () => {
  const w = await aMembersGroup()
  const { g, db, takeNext, first } = w
  await takeList(db, sent(await g.signAsAdmin(removePhones(bodyOf(first), [g.ben.id], [], at(1)))), NOW)
  await takeNext({ cutoff: at(5) })
  const held = bodyOf((await db.list.get('current'))!.list)
  expect(await takeNext({ removed: [] })).toBeNull()
  expect(await takeNext({ cutoff: at(2) })).toBeNull()
  const list = (await takeList(db, await recovered(w, { removed: [], cutoff: at(2) }), NOW))!
  expect([list.removed, list.cutoff, list.term]).toEqual([[], at(2), held.term + 1])
})

it('a list at a higher term still has to keep the group and never lowers the lowest suite', async () => {
  const w = await aMembersGroup()
  expect(await takeList(w.db, await recovered(w, {}, { group: 'another-group' }), NOW)).toBeNull()
  expect(await takeList(w.db, await recovered(w, {}, { lowestSuite: 0 }), NOW)).toBeNull()
  expect(await takeList(w.db, await recovered(w, {}), NOW)).not.toBeNull()
})

it('two lists signed from the same version split the phones, and a recovery at a higher term brings them together again (review F5)', async () => {
  const { addPhone, listHash } = await import('../crypto/list')
  const { makeUpGroup } = await import('../crypto/made-up-list')
  const { MembersDatabase } = await import('./members-database')
  const { firstList } = await import('./members-store')
  const g = await makeUpGroup()
  const first = sent(await g.signAsAdmin(g.body))
  const [one, two] = [new MembersDatabase(crypto.randomUUID()), new MembersDatabase(crypto.randomUUID())]
  await firstList(one, first, NOW)
  await firstList(two, first, NOW)
  const removal = removePhones(g.body, [g.ben.id], [], at(10))
  // The adding one is varied until its hash ranks above the removal's, so each side refuses the other's.
  let adding = addPhone(g.body, { ...g.cleo.entry, added: at(10) })
  for (let n = 0; (await listHash(adding)) < (await listHash(removal)); n++) adding = addPhone(g.body, { ...g.cleo.entry, label: `x${n}`, added: at(10) })
  const [A, B] = [sent(await g.signAsAdmin(removal)), sent(await g.signAsAdmin(adding))]
  await takeList(one, A, NOW)
  await takeList(one, B, NOW)
  await takeList(two, B, NOW)
  await takeList(two, A, NOW)
  const hashOf = async (db: typeof one) => (await db.list.get('current'))!.hash
  expect(await hashOf(one)).not.toBe(await hashOf(two))
  const keys = (await g.recoveryKeys())!
  const heal = sent(await signListWithRecovery(recoveredList(removal, {}), keys))
  expect(await takeList(one, heal, NOW)).not.toBeNull()
  expect(await takeList(two, heal, NOW)).not.toBeNull()
  expect(await hashOf(one)).toBe(await hashOf(two))
})
