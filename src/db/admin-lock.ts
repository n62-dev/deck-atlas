import { bodyOf, listHash, type MemberList } from '../crypto/list'
import { currentList, type MembersDatabase } from './members-database'
import { takeList } from './members-store'

/**
 * One admin list change at a time (review F5, docs/members-design.md section 4). Two lists signed from the same version (two tabs, or a list that arrives from another phone while the
 * passkey is asked for) split the phones for good: each side refuses the other's. So every change of the list runs under a lock of its own for the group, reads the list inside it,
 * and, before it takes what it signed, checks that the stored list is still the one it started from.
 */

/** Said when the list changed under the action; the screens show it as it is. */
export const LIST_CHANGED = 'The list changed. Try again.'

/** Said when a device was added but the removal of the old one in the same step did not go through (the second passkey ask was cancelled, say); asking again finishes it. */
export const REMOVAL_LEFT = 'The new device is in the group, but the old one is still on the list. Tap Add again to remove it.'

/** Said when the new device is on the list (the list was signed) but did not get the group: it stopped, left, or the room ended. Asking again sends it the group, if it is still there. */
export const NOT_DELIVERED = 'The new device is on the list but didn’t get the group. Try Add again, or remove it in the admin panel.'

/** Said when the new device stopped before the list was signed: nothing is signed for a device that is gone (the screen says so itself). */
export const DEVICE_STOPPED = 'The new device stopped.'

const queues = new Map<string, Promise<unknown>>()

/** `navigator.locks` where there is one (the app), else a queue of our own (tests, which run in Node). */
function exclusive<T>(name: string, work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(name, work)
  const done = (queues.get(name) ?? Promise.resolve()).then(work)
  queues.set(name, done.catch(() => {}))
  return done
}

/** Runs `work` with the group's list as it is now, alone: no other admin action of this phone runs meanwhile. Throws if the phone has no list. */
export async function underAdminLock<T>(db: MembersDatabase, work: (from: MemberList) => Promise<T>): Promise<T> {
  const named = await currentList(db)
  if (!named) throw new RangeError('This phone is not the admin of a group yet')
  return exclusive(`deck-atlas-admin-${named.group}`, async () => {
    const from = await currentList(db)
    if (!from) throw new RangeError('This phone is not the admin of a group yet')
    return work(from)
  })
}

/** Takes the signed list if the stored one is still `from`, the list the action started from; throws `LIST_CHANGED` if not, and if the list was not taken. */
export async function takeFrom(db: MembersDatabase, from: MemberList, signed: unknown, now: number): Promise<MemberList> {
  const stored = await currentList(db)
  if (!stored || await listHash(bodyOf(stored)) !== await listHash(bodyOf(from))) throw new Error(LIST_CHANGED)
  const list = await takeList(db, signed, now)
  if (!list) throw new RangeError('The list was not taken')
  return list
}
