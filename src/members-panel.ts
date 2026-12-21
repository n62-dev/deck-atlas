import { db, ownPhone } from './db/database'
import { hasHeard } from './db/members-sync'
import { adminFreshStart, adminRemove, adminSettleEdits } from './members-admin'
import { adminHandOver, changeRecoveryCode, codeIsRight, newCode, recoverAdmin, settleAdmin } from './members-handover'
import { session } from './members-link'
import { passkeyFor, rpId } from './members-passkeys'

/**
 * What the admin panel's buttons call (docs/members-design.md sections 4 and 5): each is an admin action, so each asks for the passkey the list has, then signs and takes the new list,
 * and tells the others (`session.link`). The actions themselves are in `members-admin.ts`, which tests drive with a made-up passkey.
 */

/** Removes devices: a Fresh start of today's data without them, a new group secret for the others. The admin's own device can't go. */
export async function removeDevices(ids: string[]): Promise<void> {
  const list = await adminRemove(db, await ownPhone, ids, await passkeyFor(db))
  if (!list) throw new Error('Nothing was removed')
  await session.link?.moveToNewestSecret()
}

/** One removed device's waiting edits, all of them: kept (they count again) or dropped (for good). */
export async function settleWaiting(ids: string[], keep: boolean): Promise<void> {
  await adminSettleEdits(db, await ownPhone, ids, keep, await passkeyFor(db))
  await session.link?.refresh()
}

/** A Fresh start from today's data, or from the snapshot taken at this time. */
export async function startFresh(snapshot?: number): Promise<void> {
  const list = await adminFreshStart(db, await ownPhone, snapshot === undefined ? {} : { snapshot }, await passkeyFor(db))
  if (!list) throw new Error('Nothing to start from')
  await session.link?.refresh()
}

/** The admin hands the role to another device of the list. */
export async function handOver(to: string): Promise<void> {
  await adminHandOver(db, await ownPhone, to, await passkeyFor(db))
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

/** This device takes the admin role with the recovery code (and `next` as the new one), leaving off the security keys with the public keys in `drop`. False if the code is wrong. */
export async function takeOver(code: string, next: string, drop: string[] = []): Promise<boolean> {
  const phone = await ownPhone
  const list = await recoverAdmin(db, phone, code, next, location.origin, rpId(), Date.now(), drop)
  if (!list) return false
  await settleAdmin(db, phone)
  await session.link?.refresh()
  return true
}

/** The admin replaces the recovery code with `code`. */
export async function makeNewCode(code: string): Promise<void> {
  await changeRecoveryCode(db, await ownPhone, code, await passkeyFor(db))
  await session.link?.refresh()
}
