import { db, openPhone } from './db/database'
import { hasHeard } from './db/members-sync'
import { adminFreshStart, adminRemove } from './members-admin'
import { adminHandOver, changeRecoveryCode, codeIsRight, newCode, recoverAdmin, removedDevices, settleAdmin } from './members-handover'
import { session } from './members-link'
import { passkeyFor, rpId } from './members-passkeys'

/**
 * What the admin panel's buttons call (docs/members-design.md sections 4 and 5): each is an admin action, so each asks for the passkey the list has, then signs and takes the new list,
 * and tells the others (`session.link`). The actions themselves are in `members-admin.ts`, which tests drive with a made-up passkey.
 */

/** Removes devices: a Fresh start of today's data without them, a new group secret for the others. The admin's own device can't go. */
export async function removeDevices(ids: string[]): Promise<void> {
  const list = await adminRemove(db, await openPhone(), ids, await passkeyFor(db))
  if (!list) throw new Error('Nothing was removed')
  await session.link?.moveToNewestSecret()
}

/** A Fresh start from today's data, or from the snapshot taken at this time. */
export async function startFresh(snapshot?: number): Promise<void> {
  const list = await adminFreshStart(db, await openPhone(), snapshot === undefined ? {} : { snapshot }, await passkeyFor(db))
  if (!list) throw new Error('Nothing to start from')
  await session.link?.refresh()
}

/** The admin hands the role to another device of the list. */
export async function handOver(to: string): Promise<void> {
  await adminHandOver(db, await openPhone(), to, await passkeyFor(db))
  await session.link?.refresh()
}

/** A new recovery code, shown and pasted back before `takeOver` or `makeNewCode` uses it. */
export const freshCode = newCode

/** Whether the typed recovery code opens this group's recovery key. */
export const recoveryCodeIsRight = (code: string): Promise<boolean> => codeIsRight(db, code)

/** Whether this device has not met the group since its newest list: a recovery from here may undo what the others took since (review F5), so the screen warns. */
export async function behindTheGroup(): Promise<boolean> {
  return !(await hasHeard(db))
}

/** The removed devices the recovery can bring back, by id and name. */
export const removedToBringBack = (): Promise<{ id: string; name: string }[]> => removedDevices(db)

/** This device takes the admin role with the recovery code (and `next` as the new one), leaving off the security keys with the public keys in `drop` and bringing back the removed devices in `bring`. False if the code is wrong. */
export async function takeOver(code: string, next: string, drop: string[] = [], bring: string[] = []): Promise<boolean> {
  const phone = await openPhone()
  const list = await recoverAdmin(db, phone, code, next, location.origin, rpId(), Date.now(), drop, bring)
  if (!list) return false
  await settleAdmin(db, phone)
  await session.link?.refresh()
  return true
}

/** The admin replaces the recovery code with `code`. */
export async function makeNewCode(code: string): Promise<void> {
  await changeRecoveryCode(db, await openPhone(), code, await passkeyFor(db))
  await session.link?.refresh()
}
