import { expect, it, vi } from 'vitest'
import { openGift, openGiftAsRecovery } from './crypto/gift'
import { bodyOf } from './crypto/list'
import { signList } from './crypto/list-accept'
import { ORIGIN, RP_ID, sent } from './crypto/made-up-list'
import { openRecoveryKeys } from './crypto/recovery'
import { renameGroup } from './db/group'
import { NotOwner } from './db/edit'
import { currentList } from './db/members-database'
import { takeList } from './db/members-store'
import { newestSecret, putSecret } from './db/members-sync'
import { freshStart } from './db/fresh-start'
import { addDevice, aPhone, at, group, send } from './db/test-phones'
import { adminRemove, adminSetPasskeys } from './members-admin'
import { adminHandOver, changeRecoveryCode, codeIsRight, newCode, recoverAdmin, settleAdmin } from './members-handover'
import { aWorld, NOW } from './members-test-world'

/** Handing the role on, the recovery code, and a new code (docs/members-design.md sections 1, 3, 4). Made-up phones and keys only. */

it('hands the role to another device: it signs with the same security keys, the old admin no longer can, and the new admin writes the group record and the gift again', async () => {
  at('12:00')
  const { ben, anna, gorge } = await group()
  const [benPhone, annaPhone] = [(await ben.phone)!, (await anna.phone)!]
  await send(ben, anna)
  await send(ben, gorge)
  const mine = (await newestSecret(ben))!
  for (const db of [anna, gorge]) await putSecret(db, mine.secret, mine.gift!)
  // The old admin's group record counts only because it is kept; after the handover the new admin writes it again, with its own signature.
  await expect(adminHandOver(ben, benPhone, benPhone.id, null)).rejects.toThrow('can’t be the admin')
  const list = await adminHandOver(ben, benPhone, annaPhone.id, null)
  expect(list.admin.phone).toBe(annaPhone.id)
  await send(ben, anna)
  await send(ben, gorge)
  expect(await settleAdmin(ben, benPhone)).toBe(false)
  expect(await settleAdmin(anna, annaPhone)).toBe(true)
  expect(await settleAdmin(anna, annaPhone)).toBe(false)
  await renameGroup(anna, 'Friday table, again')
  await expect(renameGroup(ben, 'Mine')).rejects.toBeInstanceOf(NotOwner)
  // The gift Anna made opens for a phone that holds the new list, and is signed by the admin of it.
  const have = (await newestSecret(anna))!
  const held = bodyOf((await currentList(gorge))!)
  expect(await openGift((await gorge.phone)!.keys, (await gorge.phone)!.id, held, sent(have.gift))).not.toBeNull()
  // The old gift is the old admin's, and a phone that holds the new list refuses it.
  expect(await openGift((await gorge.phone)!.keys, (await gorge.phone)!.id, held, sent((await newestSecret(ben))!.gift))).toBeNull()
})

it('refuses to hand the role to a server, and to a device that is not on the list', async () => {
  const w = await aWorld(['cleo'])
  const { ada } = w.phones
  await expect(adminHandOver(ada.db, ada.phone, 'nobody', w.g.keyA.assert, NOW)).rejects.toThrow('can’t be the admin')
  // The passkeys go on with the new admin: the security keys of the list sign for it.
  const list = await adminHandOver(ada.db, ada.phone, w.phones.ben.made.id, w.g.keyA.assert, NOW)
  expect(list.admin.passkeys.map(({ name }) => name)).toEqual(['YubiKey A', 'YubiKey B'])
  for (const name of ['ben', 'cleo'] as const) expect(await takeList(w.phones[name].db, sent(list), NOW)).not.toBeNull()
  await expect(adminSetPasskeys(ada.db, ada.phone, [], w.g.keyA.assert, NOW)).rejects.toThrow('not taken')
  expect((await adminSetPasskeys(w.phones.ben.db, w.phones.ben.phone, [list.admin.passkeys[0]], w.g.keyB.assert, NOW)).version).toBe(list.version + 1)
})

it('takes the role with the recovery code on a listed device: a new term that outranks the old admin, a new code, and the old admin’s lists stop counting', async () => {
  const w = await aWorld(['cleo'])
  const { ada, ben, cleo } = w.phones
  const next = newCode()
  expect(await codeIsRight(ben.db, w.g.code)).toBe(true)
  expect(await codeIsRight(ben.db, '0000 0000 0000 0000 0000 0000 0000 0000')).toBe(false)
  expect(await recoverAdmin(ben.db, ben.phone, '0000 0000 0000 0000 0000 0000 0000 0000', next, ORIGIN, RP_ID, NOW)).toBeNull()
  await expect(recoverAdmin(w.phones.dan.db, w.phones.dan.phone, w.g.code, next, ORIGIN, RP_ID, NOW)).rejects.toThrow()
  const list = (await recoverAdmin(ben.db, ben.phone, w.g.code.toUpperCase().replace(/ /g, '-'), next, ORIGIN, RP_ID, NOW))!
  expect([list.term, list.admin.phone]).toEqual([1, ben.made.id])
  // Another phone takes it, and the lost admin's later lists (a higher version at the lower term) are refused.
  expect(await takeList(cleo.db, sent(list), NOW)).not.toBeNull()
  const lost = await w.g.signAsAdmin({ ...bodyOf((await currentList(ada.db))!), version: 9 })
  expect(await takeList(cleo.db, sent(lost), NOW)).toBeNull()
  // The new code opens the new recovery key, the old one doesn't, and the new admin's gift is its own with the new recovery box.
  expect(await openRecoveryKeys(next, list.group, list.recovery.box)).not.toBeNull()
  expect(await openRecoveryKeys(w.g.code, list.group, list.recovery.box)).toBeNull()
  // The security keys are still the admin's.
  expect(list.admin.passkeys.map(({ name }) => name)).toEqual(['YubiKey A', 'YubiKey B'])
  expect(await adminSetPasskeys(cleo.db, cleo.phone, [], w.g.keyA.assert, NOW).catch(() => null)).toBeNull()
  expect((await adminSetPasskeys(ben.db, ben.phone, [list.admin.passkeys[0]], w.g.keyB.assert, NOW)).version).toBeGreaterThan(list.version)
})

it('changes the recovery code with the passkey: the new code opens the backups and the old one does not', async () => {
  const w = await aWorld()
  const { ada } = w.phones
  const code = newCode()
  await expect(changeRecoveryCode(ada.db, ada.phone, code, null, NOW)).rejects.toThrow('not taken')
  const list = await changeRecoveryCode(ada.db, ada.phone, code, w.g.keyA.assert, NOW)
  const keys = (await openRecoveryKeys(code, list.group, list.recovery.box))!
  expect(keys).not.toBeNull()
  expect(await openRecoveryKeys(w.g.code, list.group, list.recovery.box)).toBeNull()
  const have = (await newestSecret(ada.db))!
  expect(await openGiftAsRecovery(keys, bodyOf(list), sent(have.gift))).toEqual(have.secret)
})

it('a new device of a player is a possible admin too, and a made-up phone alone changes nothing', async () => {
  at('12:00')
  const { ben, ids } = await group()
  const newPhone = await aPhone()
  const device = await addDevice(ben, ids.ben, 'Ben’s tablet', newPhone)
  const list = await adminHandOver(ben, (await ben.phone)!, newPhone.id, null)
  expect(list.admin.phone).toBe(newPhone.id)
  expect(await settleAdmin(device, newPhone)).toBe(false)
})

it('the recovery can leave security keys off the new list, so that a lost key does not lock the group (review F7); by default they all stay', async () => {
  const w = await aWorld(['cleo'])
  const { ben, cleo } = w.phones
  const [a, b] = w.first.admin.passkeys
  const next = newCode()
  const dropped = (await recoverAdmin(ben.db, ben.phone, w.g.code, next, ORIGIN, RP_ID, NOW, [a.key]))!
  expect(dropped.admin.passkeys).toEqual([b])
  expect(await takeList(cleo.db, sent(dropped), NOW)).not.toBeNull()
  // The new admin signs with the key that is left, and the dropped one is no longer an answer.
  await expect(adminSetPasskeys(ben.db, ben.phone, [b], w.g.keyA.assert, NOW)).rejects.toThrow('not taken')
  expect((await adminSetPasskeys(ben.db, ben.phone, [b], w.g.keyB.assert, NOW)).admin.passkeys).toEqual([b])
})

it('the recovery can drop every key: the list then holds none, with the origin and host name given, and the admin phone signs alone', async () => {
  const w = await aWorld(['cleo'])
  const { ben } = w.phones
  const [a, b] = w.first.admin.passkeys
  const list = (await recoverAdmin(ben.db, ben.phone, w.g.code, newCode(), 'https://new.example', 'new.example', NOW, [a.key, b.key]))!
  expect([list.admin.passkeys, list.admin.origin, list.admin.rpId]).toEqual([[], 'https://new.example', 'new.example'])
  const again = await changeRecoveryCode(ben.db, ben.phone, newCode(), null, NOW)
  expect(again.version).toBe(list.version + 1)
})

it('a recovery from a device that is behind a removal does not bring the removed phone back (review F5)', async () => {
  const w = await aWorld(['cleo', 'xena'])
  const { ada, ben } = w.phones
  // Ben holds the list from before the removal; the removal is in his chain (an older list that named Xena as removed).
  const removal = (await adminRemove(ada.db, ada.phone, [w.phones.xena.made.id], w.g.keyA.assert, NOW))!
  await ben.db.chain.put({ hash: 'earlier', term: 0, version: removal.version, list: removal })
  const list = (await recoverAdmin(ben.db, ben.phone, w.g.code, newCode(), ORIGIN, RP_ID, NOW))!
  expect(list.removed.map(({ id }) => id)).toEqual([w.phones.xena.made.id])
  expect(list.phones.map(({ id }) => id)).not.toContain(w.phones.xena.made.id)
})

it('a recovery brings a cutoff that is ahead of the clock back to the clock (review F2)', async () => {
  const w = await aWorld(['cleo'])
  const { ben } = w.phones
  const ahead = NOW + 10 * 24 * 3600 * 1000
  const held = bodyOf((await currentList(ben.db))!)
  // A list taken by a phone whose own clock was ten days ahead.
  await takeList(ben.db, sent(await w.g.signAsAdmin({ ...held, version: held.version + 1, cutoff: ahead })), ahead)
  expect((await currentList(ben.db))!.cutoff).toBe(ahead)
  expect((await recoverAdmin(ben.db, ben.phone, w.g.code, newCode(), ORIGIN, RP_ID, NOW))!.cutoff).toBe(NOW)
})

it('settleAdmin makes the next secret when a removal was taken but the app stopped before its secret was made (review F11), once', async () => {
  at('12:00')
  const { ben, gorge } = await group()
  const [benPhone, gorgePhone] = [(await ben.phone)!, (await gorge.phone)!]
  const later = Date.now() + 60_000
  const start = (await freshStart(ben, { remove: [gorgePhone.id] }, later))!
  const list = (await takeList(ben, sent(await signList(start.body, benPhone.keys, null)), later))!
  expect((await newestSecret(ben))!.secret.number).toBe(1)
  vi.setSystemTime(later + 1000)
  expect(await settleAdmin(ben, benPhone)).toBe(true)
  const have = (await newestSecret(ben))!
  expect(have.secret.number).toBe(2)
  expect(Object.keys(have.gift!.boxes).sort()).toEqual(list.phones.map(({ id }) => id).sort())
  expect(await settleAdmin(ben, benPhone)).toBe(false)
})

it('settleAdmin has nothing to make after a removal that went through whole', async () => {
  at('12:00')
  const { ben, gorge } = await group()
  const [benPhone, gorgePhone] = [(await ben.phone)!, (await gorge.phone)!]
  await adminRemove(ben, benPhone, [gorgePhone.id], null, Date.now() + 60_000)
  expect((await newestSecret(ben))!.secret.number).toBe(2)
  expect(await settleAdmin(ben, benPhone)).toBe(false)
  expect((await newestSecret(ben))!.secret.number).toBe(2)
})
