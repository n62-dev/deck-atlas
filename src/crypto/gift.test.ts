import { beforeAll, expect, it } from 'vitest'
import { giftBodyOf, makeGift, openGift, openGiftAsRecovery, readGift, type SecretGift } from './gift'
import { addPhone, bodyOf, type ListBody } from './list'
import { makeUpGroup, sent } from './made-up-list'
import { newGroupSecret } from './secret'
import { sign } from './sign'

let g: Awaited<ReturnType<typeof makeUpGroup>>
let list: ListBody
beforeAll(async () => {
  g = await makeUpGroup()
  list = bodyOf(await g.signAsAdmin(g.body))
})
const secret = newGroupSecret(2)
const gift = (to = [g.ada.id, g.ben.id], forRecovery = true) => makeGift({ keys: g.ada.keys, list, secret, to, forRecovery }).then(sent) as Promise<SecretGift>

it('seals the secret for the phones it names, signed by the admin phone, and each of them opens it', async () => {
  const made = await gift()
  expect(Object.keys(made.boxes).sort()).toEqual([g.ada.id, g.ben.id].sort())
  expect(made).toMatchObject({ number: 2, group: list.group, suite: 1 })
  for (const phone of [g.ada, g.ben]) {
    const opened = (await openGift(phone.keys, phone.id, list, made))!
    expect(opened.secret).toEqual(secret)
    expect(opened.gift).toEqual(made)
  }
})

it('gives nothing to a phone with no box, or one that opens another’s box, and a box can’t be moved to another phone', async () => {
  const made = await gift([g.ben.id])
  expect(await openGift(g.ada.keys, g.ada.id, list, made)).toBeNull()
  expect(await openGift(g.cleo.keys, g.cleo.id, list, made)).toBeNull()
  // Ada claiming to be Ben (the box is for Ben's keys): her keys can't open it.
  expect(await openGift(g.ada.keys, g.ben.id, list, made)).toBeNull()
  // A box moved to Cleo's id: the signature covers the boxes, so it is not the admin's any more.
  expect(await openGift(g.cleo.keys, g.cleo.id, list, { ...made, boxes: { [g.cleo.id]: made.boxes[g.ben.id] } })).toBeNull()
})

it('refuses a gift that anyone but the admin phone signed, however well it is sealed', async () => {
  const forged = (await makeGift({ keys: g.ben.keys, list, secret: newGroupSecret(9), to: [g.ben.id] })) as SecretGift
  expect(await openGift(g.ben.keys, g.ben.id, list, sent(forged))).toBeNull()
  // Sealed by hand for Ben, signed by nobody.
  const made = await gift()
  expect(await openGift(g.ben.keys, g.ben.id, list, { ...made, signature: forged.signature })).toBeNull()
  const { signature: _, ...unsigned } = made
  expect(await openGift(g.ben.keys, g.ben.id, list, unsigned)).toBeNull()
  // The admin's signature for another purpose (the list) doesn't pass as one for a gift.
  expect(await openGift(g.ben.keys, g.ben.id, list, { ...made, signature: await sign(g.ada.keys, 'list', giftBodyOf(made)) })).toBeNull()
})

it('refuses any changed part: the number, the group, the list it is for, a box, and a suite below the lowest', async () => {
  const made = await gift()
  expect(await openGift(g.ben.keys, g.ben.id, list, made)).not.toBeNull()
  for (const changed of [{ number: 3 }, { group: 'another-group' }, { list: 'another-list' }, { suite: 2 }, { boxes: { ...made.boxes, [g.cleo.id]: made.boxes[g.ben.id] } }, { recovery: made.boxes[g.ben.id] }]) {
    expect(await openGift(g.ben.keys, g.ben.id, list, { ...made, ...changed })).toBeNull()
  }
  expect(await openGift(g.ben.keys, g.ben.id, { ...list, lowestSuite: 2 }, made)).toBeNull()
  expect(await openGift(g.ben.keys, g.ben.id, { ...list, group: 'another-group' }, made)).toBeNull()
})

it('is checked against the admin of the list the phone holds, so a gift from a phone that took the admin’s place does not open', async () => {
  const made = await gift()
  const other = bodyOf(await g.signAsAdmin({ ...g.body, admin: { ...g.body.admin, phone: g.ben.id } }))
  expect(await openGift(g.ben.keys, g.ben.id, other, made)).toBeNull()
})

it('reads only a well formed gift, as a fresh object with the known fields, and never throws', async () => {
  const made = await gift()
  expect(readGift({ ...made, extra: 1 })).toEqual(made)
  for (const bad of [null, 1, 'x', [], {}, { ...made, number: 0 }, { ...made, number: 1.5 }, { ...made, suite: 99 }, { ...made, boxes: [] }, { ...made, boxes: { 'a b': 'x' } }, { ...made, boxes: { x: 5 } }, { ...made, signature: '' }, { ...made, recovery: 3 }, { ...made, group: 'a b' }]) {
    expect(readGift(bad)).toBeNull()
  }
  expect(await openGift(g.ben.keys, g.ben.id, list, 'not a gift')).toBeNull()
  const many = Object.fromEntries(Array.from({ length: 101 }, (_, at) => [`p${at}`, 'x']))
  expect(readGift({ ...made, boxes: many })).toBeNull()
})

it('seals the secret for the recovery key too, which opens backups, and not for a gift that only brings a phone in', async () => {
  const made = await gift()
  const recovery = (await g.recoveryKeys())!
  expect(await openGiftAsRecovery(recovery, list, made)).toEqual(secret)
  expect(await openGiftAsRecovery(recovery, list, { ...made, number: 5 })).toBeNull()
  const joining = await gift([g.ben.id], false)
  expect(joining.recovery).toBeUndefined()
  expect(await openGiftAsRecovery(recovery, list, joining)).toBeNull()
  expect(await openGiftAsRecovery(g.ben.keys, list, made)).toBeNull()
})

it('seals for a phone just added to the list, and refuses an id that is not on it', async () => {
  const added = bodyOf(await g.signAsAdmin(addPhone(list, g.cleo.entry)))
  const made = sent(await makeGift({ keys: g.ada.keys, list: added, secret, to: [g.cleo.id] }))
  expect((await openGift(g.cleo.keys, g.cleo.id, added, made))!.secret).toEqual(secret)
  await expect(makeGift({ keys: g.ada.keys, list, secret, to: [g.cleo.id] })).rejects.toThrow(RangeError)
})
