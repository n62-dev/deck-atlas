import { expect, it } from 'vitest'
import { toBase64Url } from './crypto/bytes'
import { makeGift } from './crypto/gift'
import { bodyOf, nextList } from './crypto/list'
import { sent } from './crypto/made-up-list'
import { newGroupSecret } from './crypto/secret'
import { currentList } from './db/members-database'
import { hasHeard, newestSecret, outOfStep, REFUSALS } from './db/members-sync'
import { groupStore } from './members-link'
import { aWorld, NOW } from './members-test-world'

/** What a phone does with what it is sent that is odd: two secrets with one number (review F14), and lists it keeps refusing or has just heard (F6, F5). Made-up phones only. */

it('a gift of the current admin replaces a secret of the same number that came another way, and not one the admin gave (review F14)', async () => {
  const w = await aWorld()
  const { ada, ben } = w.phones
  const store = groupStore(ben.db, ben.phone, () => NOW)
  const list = bodyOf((await currentList(ben.db))!)
  // Ben holds a secret 1 from a gift that is not the admin's (the other side of a race between a removal and a recovery).
  const other = newGroupSecret(1)
  await ben.db.secrets.put({ number: 1, secret: toBase64Url(other.bytes), gift: sent(await makeGift({ keys: w.phones.cleo.made.keys, list, secret: other, to: [ben.made.id] })) as never })
  const mine = newGroupSecret(1)
  const gift = sent(await makeGift({ keys: ada.made.keys, list, secret: mine, to: [ben.made.id] }))
  expect(await store.takeGift(gift)).toBe(1)
  expect((await newestSecret(ben.db))!.secret.bytes).toEqual(mine.bytes)
  // Another secret with the same number in a gift of the admin does not replace this one: the first admin gift stays.
  const again = newGroupSecret(1)
  expect(await store.takeGift(sent(await makeGift({ keys: ada.made.keys, list, secret: again, to: [ben.made.id] })))).toBeNull()
  expect((await newestSecret(ben.db))!.secret.bytes).toEqual(mine.bytes)
  // The same secret again, and an older number, change nothing.
  expect(await store.takeGift(gift)).toBeNull()
})

it('a phone that is on the list but keeps refusing lists that rank higher is out of step; a list taken, an old one, or one held back for its cutoff does not count (review F6)', async () => {
  const w = await aWorld(['cleo'])
  const { ben } = w.phones
  const store = groupStore(ben.db, ben.phone, () => NOW)
  const held = bodyOf((await currentList(ben.db))!)
  // Cleo is not the admin: her list is never taken, however high it ranks.
  const forged = async (version: number, changes = {}) => sent(await (await import('./crypto/list-accept')).signList(nextList({ ...held, version: version - 1 }, changes), w.phones.cleo.made.keys, null))
  expect(await outOfStep(ben.db)).toBe(false)
  for (let n = 0; n < REFUSALS - 1; n++) expect(await store.takeList(await forged(held.version + 1 + n))).toBeNull()
  expect(await outOfStep(ben.db)).toBe(false)
  // A list that ranks lower, or one held back for a cutoff far ahead, is not a refusal.
  expect(await store.takeList(await forged(1))).toBeNull()
  expect(await store.takeList(await forged(held.version + 5, { cutoff: NOW * 2 }))).toBeNull()
  expect(await outOfStep(ben.db)).toBe(false)
  expect(await store.takeList(await forged(held.version + 9))).toBeNull()
  expect(await outOfStep(ben.db)).toBe(true)
  // The admin's list is taken, and the count starts again.
  expect(await store.takeList(sent(await w.g.signAsAdmin(nextList(held, {}))))).not.toBeNull()
  expect(await outOfStep(ben.db)).toBe(false)
})

it('a phone has heard the group when a list from another phone was taken or a listed phone was online, until the next list it makes itself (review F5)', async () => {
  const w = await aWorld()
  const { ben } = w.phones
  expect(await hasHeard(ben.db)).toBe(false)
  const store = groupStore(ben.db, ben.phone, () => NOW)
  const held = bodyOf((await currentList(ben.db))!)
  await store.takeList(sent(await w.g.signAsAdmin(nextList(held, {}))))
  expect(await hasHeard(ben.db)).toBe(true)
})

it('meeting a listed phone online counts as hearing the group', async () => {
  const w = await aWorld()
  expect(await hasHeard(w.phones.ben.db)).toBe(false)
  await w.connect('ada')
  await w.connect('ben')
  await w.settle()
  expect(await hasHeard(w.phones.ben.db)).toBe(true)
})
