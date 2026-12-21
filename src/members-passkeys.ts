import { fromBase64Url, toBase64Url } from './crypto/bytes'
import { DEVICE_PASSKEY, MAX_PASSKEY_NAME, sameName, type AdminPasskey } from './crypto/list'
import type { PasskeySigner } from './crypto/list-accept'
import { askPasskey, createPasskey } from './crypto/passkey'
import { db, openPhone, type Database } from './db/database'
import { currentList } from './db/members-database'
import { adminSetPasskeys } from './members-admin'
import { session } from './members-link'

/**
 * The admin's passkeys on the screens' side (docs/members-design.md section 1): asking for one to sign an admin action, making one, and the admin panel's add and remove.
 * Each passkey is stored in the signed list with its credential id, since `residentKey` is 'discouraged': a device that was not the one that made it (after a handover or the
 * recovery code) asks for the ids on the list. Not testable in Node (WebAuthn); `e2e/passkey.spec.ts` and `e2e/admin-passkeys.spec.ts` drive Chromium's virtual authenticator.
 */

export type { AdminPasskey }

/** The page's host name: what a passkey is made for, and what the list stores. */
export const rpId = () => location.hostname

/** The longest name of a security key. */
export const MAX_KEY_NAME = MAX_PASSKEY_NAME

/** At most two passkeys are listed. */
export const MAX_PASSKEYS = 2

/** Whether another key already has this name: trimmed, without regard to case (`sameName`). The screens say "A key with this name is already listed." */
export const keyNameTaken = (name: string, listed: string[]): boolean => listed.some(other => sameName(other, name))

/** Signs an admin action with one of the list's passkeys; null if the admin went without. Throws if this device cannot name a credential of the list's. */
export async function passkeyFor(database: Database): Promise<PasskeySigner | null> {
  const list = await currentList(database)
  if (!list || list.admin.passkeys.length === 0) return null
  const ids = list.admin.passkeys.flatMap(({ id }) => (id ? [fromBase64Url(id)!] : []))
  if (ids.length === 0) throw new Error('This device holds none of the group’s passkeys')
  return askPasskey(ids, list.admin.rpId)
}

/** Asks the key just made to answer a challenge, to show that it is held (review F13): the credential id is in the entry. */
export function proofOf(key: AdminPasskey): PasskeySigner {
  const id = key.id ? fromBase64Url(key.id) : null
  if (!id) throw new Error('This passkey has no credential id')
  return askPasskey(id, rpId())
}

/** The lock of this device (fingerprint, PIN or a password manager) makes a passkey, which the list calls "Passkey on this device". Throws if the person cancels. */
export async function makeDevicePasskey(userName: string): Promise<AdminPasskey> {
  return listed(DEVICE_PASSKEY, await createPasskey(rpId(), userName))
}

/** A security key, touched, with the name the admin typed. */
export async function makeSecurityKey(name: string): Promise<AdminPasskey> {
  return listed(name.trim(), await createPasskey(rpId(), name.trim()))
}

const listed = (name: string, made: Awaited<ReturnType<typeof createPasskey>>): AdminPasskey => ({ key: toBase64Url(made.spki), name, id: toBase64Url(made.id) })

async function change(next: (listedKeys: AdminPasskey[]) => AdminPasskey[]): Promise<void> {
  const list = await currentList(db)
  if (!list) throw new Error('This phone is in no group')
  await adminSetPasskeys(db, await openPhone(), next(list.admin.passkeys), await passkeyFor(db), Date.now(), proofOf)
  await session.link?.refresh()
}

/** The admin panel's "add": the new passkey is made first (the lock or a touch), then the list is signed with one of the passkeys the list has now, if it has any. */
export async function addPasskey(made: AdminPasskey): Promise<void> {
  await change(keys => [...keys, made])
}

/** Removes the passkey with this public key. Needs one of the listed passkeys, also for the last one. */
export async function removePasskey(key: string): Promise<void> {
  await change(keys => keys.filter(other => other.key !== key))
}
