import { expect, it } from 'vitest'
import { bodyOf, nextList, recoveredList } from '../crypto/list'
import { signList, signListWithRecovery } from '../crypto/list-accept'
import { sent } from '../crypto/made-up-list'
import { makeRecoveryKeys, newRecoveryCode } from '../crypto/recovery'
import { wireKeys } from '../crypto/list'
import { noteRefused, outOfStep, REFUSALS } from './members-sync'
import { takeList } from './members-store'
import { aMembersGroup, NOW } from './members-test-group'

// Re-review N2: only a list signed by a former authority of this phone's own chain or held list counts as a refusal, and never on the held list's admin device.

it('lists signed by a member’s own key never count, however many and however high they rank', async () => {
  const { g, db, first } = await aMembersGroup()
  const forged = (n: number) => signList({ ...nextList(bodyOf(first), {}), version: first.version + n }, g.ben.keys, null).then(sent)
  for (let n = 1; n <= REFUSALS + 2; n++) await noteRefused(db, await forged(n), NOW, g.ben.id)
  expect(await outOfStep(db)).toBe(false)
})

it('lists signed by the held list’s own admin key and phone are not counted on the admin’s device, whatever signed them', async () => {
  const { g, db, first } = await aMembersGroup()
  const odd = sent(await g.signAsAdmin({ ...nextList(bodyOf(first), {}), version: first.version + 5 }))
  for (let n = 0; n < REFUSALS + 1; n++) await noteRefused(db, odd, NOW, g.ada.id)
  expect(await outOfStep(db)).toBe(false)
})

it('lists signed by a former recovery key (one that is in this phone’s chain, not its held list) do count: three of them make it out of step', async () => {
  const { g, db, first } = await aMembersGroup()
  // An old recovery code takes this phone over: a list at term 1 with its own new recovery key.
  const old = (await g.recoveryKeys())!
  const next = await makeRecoveryKeys(1, newRecoveryCode(), first.group)
  const taken = (await takeList(db, sent(await signListWithRecovery(recoveredList(bodyOf(first), { recovery: { keys: wireKeys(next.keys), box: next.box } }), old)), NOW))!
  expect(taken.term).toBe(1)
  // The group's own lists, at term 2, are signed with the key this phone held before: it can't take them, and it counts them.
  const real = (n: number) => signListWithRecovery({ ...recoveredList(recoveredList(bodyOf(first), {}), {}), version: taken.version + n }, old).then(sent)
  for (let n = 1; n < REFUSALS; n++) await noteRefused(db, await real(n), NOW, g.cleo.id)
  expect(await outOfStep(db)).toBe(false)
  await noteRefused(db, await real(REFUSALS), NOW, g.cleo.id)
  expect(await outOfStep(db)).toBe(true)
})
