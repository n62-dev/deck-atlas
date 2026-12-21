import { GROUP_ID } from './core/records'
import { giftIsFromAdmin, makeGift } from './crypto/gift'
import { bodyOf, DEVICE_PASSKEY, nextList, readList, recoveredList, wireKeys, type AdminPasskey, type ListPhone, type MemberList, type RemovedPhone } from './crypto/list'
import { signList, signListWithRecovery, type PasskeySigner } from './crypto/list-accept'
import { makeRecoveryKeys, newRecoveryCode, openRecoveryKeys } from './crypto/recovery'
import type { Database } from './db/database'
import { takeFrom, underAdminLock } from './db/admin-lock'
import { edit } from './db/edit'
import { freshStart } from './db/fresh-start'
import { currentList, type MembersDatabase } from './db/members-database'
import { newestSecret, replaceGift } from './db/members-sync'
import { makeNextSecret } from './members-admin'
import type { MemberPhone } from './members-link'

/**
 * Handing the admin role on, recovery with the code, and a new recovery code (docs/members-design.md sections 1, 3 and 4). All three are lists the admin (or, for the recovery,
 * the recovery key) signs; the new admin's device then settles in (`settleAdmin`): it makes the gift of the newest secret again, since a gift the old admin signed no longer
 * counts for a phone that holds the new list, and it writes the group record again, since the old admin's edits to it no longer count (Norman, 2026-12-20).
 *
 * The passkeys that go on: security keys stay (they are the admin's, not a device's, and the list holds their credential ids), the device's own passkey does not (it lives
 * with the old device). With none left, the new admin's panel shows the red line and "Add a passkey".
 */

/** A new recovery code, to be shown and pasted back before it is used (`changeRecoveryCode`, `recoverAdmin`). */
export const newCode = newRecoveryCode

/** The security keys go on; the device's own passkey does not, and nor do the `drop`ped ones (a lost key must not lock the group, review F7). */
const keepKeys = (passkeys: AdminPasskey[], drop: string[] = []): AdminPasskey[] => passkeys.filter(({ name, key }) => name !== DEVICE_PASSKEY && !drop.includes(key))

/** The admin's device names another device of the list (never a server) as the admin. Signed with the phone and a passkey of the list, as every admin action. */
export async function adminHandOver(db: MembersDatabase, phone: MemberPhone, to: string, passkey: PasskeySigner | null, now = Date.now()): Promise<MemberList> {
  return underAdminLock(db, async list => {
    const start = await freshStart(db, {}, now)
    const target = list.phones.find(({ id }) => id === to)
    if (!start || !target || target.kind !== 'device' || to === list.admin.phone) throw new RangeError('That device can’t be the admin')
    // `kept` is what counts today, so the old admin's own records stay; the new admin writes the group record again on top.
    const body = nextList(start.body, { admin: { ...list.admin, phone: to, passkeys: keepKeys(list.admin.passkeys) } })
    return takeFrom(db, list, await signList(body, phone.keys, passkey), now)
  })
}

/** Whether `code` opens the list's recovery key. */
export async function codeIsRight(db: MembersDatabase, code: string): Promise<boolean> {
  const list = await currentList(db)
  return list !== null && (await openRecoveryKeys(code, list.group, list.recovery.box)) !== null
}

/** What this device knows of removed devices: the held list's and the chain's (`removed` only grows, so the newest list has them all unless this device is behind). */
async function knownRemoved(db: MembersDatabase, list: MemberList): Promise<RemovedPhone[]> {
  const earlier = (await Promise.all((await db.chain.toArray()).map(row => readList(row.list)))).flatMap(held => held?.removed ?? [])
  return [...new Map([...earlier, ...list.removed].map(gone => [gone.id, gone])).values()]
}

/** The removed devices the recovery screen offers to bring back: the ones whose player is known (a server, or a device removed before the list said, can't be). Off by default there. */
export async function removedDevices(db: MembersDatabase): Promise<{ id: string; name: string }[]> {
  const list = await currentList(db)
  return list ? (await knownRemoved(db, list)).filter(({ player }) => player).map(({ id, name }) => ({ id, name })) : []
}

/**
 * Takes the role of admin with the recovery code, on a device that is on the list: a new term, which outranks every list of the old one. A new code takes the old one's place (it has
 * been typed in, so it is no longer a secret to this device alone). `origin` and `rpId` are for the passkeys this admin will make if the old ones leave none. `drop`: the keys (public
 * keys) of security keys that are left off the new list (review F7). `removed` is what the chain and the current list name together, and no removed device comes back unless its id is in
 * `bring` (re-review N1: the other phones refuse a list that lists a device they removed, unless it says `restored`). A cutoff set ahead of this clock comes back to it (F2). Null if the code is wrong.
 */
export async function recoverAdmin(db: MembersDatabase, phone: MemberPhone, code: string, nextCode: string, origin: string, rpId: string, now = Date.now(), drop: string[] = [], bring: string[] = []): Promise<MemberList | null> {
  return underAdminLock(db, async list => {
    const start = await freshStart(db, {}, now)
    if (!start || !list.phones.some(({ id }) => id === phone.id)) throw new RangeError('This device is not on the list')
    const keys = await openRecoveryKeys(code, list.group, list.recovery.box)
    if (!keys) return null
    const recovery = await makeRecoveryKeys(keys.suite, nextCode, list.group)
    const passkeys = keepKeys(list.admin.passkeys, drop)
    const admin = { phone: phone.id, passkeys, origin: passkeys.length > 0 ? list.admin.origin : origin, rpId: passkeys.length > 0 ? list.admin.rpId : rpId }
    const known = await knownRemoved(db, list)
    const back = known.filter(({ id, player }) => bring.includes(id) && player)
    const removed = known.filter(({ id }) => !back.some(gone => gone.id === id))
    // A device behind a removal still lists the removed phone: it does not come back with the recovery, unless it was chosen.
    const returned = (gone: RemovedPhone): ListPhone => ({ id: gone.id, keys: gone.keys, player: gone.player!, name: gone.name, kind: 'device', label: '', added: now })
    const phones = [...list.phones.filter(({ id }) => !known.some(gone => gone.id === id)), ...back.map(returned)]
    if (!phones.some(({ id }) => id === phone.id)) throw new RangeError('This device is not on the list')
    const body = {
      ...recoveredList(bodyOf(list), { admin, recovery: { keys: wireKeys(recovery.keys), box: recovery.box }, kept: start.body.kept, dropped: start.body.dropped, phones, removed, ...(back.length > 0 && { restored: back.map(({ id }) => id).sort() }), ...(list.cutoff !== undefined && { cutoff: Math.min(list.cutoff, now) }) }),
      suite: keys.suite,
    }
    return takeFrom(db, list, await signListWithRecovery(body, keys), now)
  })
}

/** The admin makes a new recovery code (a leaked one can be taken back by nobody else): a new box in a new list, and a new gift so that the new code opens backups. */
export async function changeRecoveryCode(db: MembersDatabase, phone: MemberPhone, code: string, passkey: PasskeySigner | null, now = Date.now()): Promise<MemberList> {
  return underAdminLock(db, async list => {
    const recovery = await makeRecoveryKeys(phone.keys.suite, code, list.group)
    const taken = await takeFrom(db, list, await signList(nextList(bodyOf(list), { recovery: { keys: wireKeys(recovery.keys), box: recovery.box } }), phone.keys, passkey), now)
    await renewGift(db, phone, taken)
    return taken
  })
}

/** A new gift of the newest secret for every phone of the list and the recovery key, signed by this phone, which is the admin's. */
async function renewGift(db: MembersDatabase, phone: MemberPhone, list: MemberList): Promise<void> {
  const have = await newestSecret(db)
  if (!have) return
  await replaceGift(db, have.secret.number, await makeGift({ keys: phone.keys, list: bodyOf(list), secret: have.secret, to: list.phones.map(({ id }) => id), forRecovery: true }))
}

/**
 * On the device that is the admin now, after a handover or the recovery code: makes the gift again if the one it holds is the old admin's, and writes the group record again if the old
 * admin made its last edit. Does nothing on any other device, and when there is nothing to do. True if it did something.
 */
export async function settleAdmin(db: Database, phone: MemberPhone): Promise<boolean> {
  const list = await currentList(db)
  if (!list || list.admin.phone !== phone.id || !list.phones.some(({ id }) => id === phone.id)) return false
  let did = false
  // A removal whose new secret was never made (the app stopped between the two, review F11): a device was removed after this device made the newest secret.
  const stale = await underAdminLock(db, async from => {
    const newest = await newestSecret(db)
    if (newest?.madeAt == null || !from.removed.some(({ at }) => at > newest.madeAt!)) return false
    await makeNextSecret(db, phone, from)
    return true
  })
  if (stale) did = true
  const have = await newestSecret(db)
  if (have && !(have.gift && await giftIsFromAdmin(bodyOf(list), have.gift))) (await renewGift(db, phone, list), (did = true))
  const last = (await db.edits.where('record').equals(GROUP_ID).toArray()).sort((a, b) => b.time - a.time || (a.id < b.id ? -1 : 1))[0]
  const group = await db.group.get(GROUP_ID)
  if (last && last.signer !== phone.id && group) (await edit(db, GROUP_ID, { name: group.name }), (did = true))
  return did
}
