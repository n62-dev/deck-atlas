import { db, ownPhone } from './db/database'
import { adminFreshStart, adminRemove, adminSettleEdits } from './members-admin'
import { session } from './members-link'
import { passkeyFor } from './members-passkeys'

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
