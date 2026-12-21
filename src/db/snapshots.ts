import { replay } from '../core/replay'
import { replayListOf } from '../crypto/list-views'
import { currentList, type MembersDatabase, type Snapshot } from './members-database'
import { replayEdits } from './members-store'

/**
 * A snapshot is the set of ids of the edits that counted (section 5 of docs/members-design.md): about 74 KiB for 10 years, so 26 are about
 * 2 MiB. Each phone takes one a week by itself, and keeps them for about six months. A Fresh start from a snapshot makes its ids the new `kept`
 * (see `freshStart`).
 */

export const SNAPSHOT_EVERY = 7 * 24 * 60 * 60 * 1000
export const KEEP_SNAPSHOTS = 26

/** Takes a snapshot of what counts now unless the newest is less than a week old (a clock set back only delays it; one dated over a week ahead is dropped); returns whether it did. Never a throw. */
export async function takeSnapshot(db: MembersDatabase, now = Date.now()): Promise<boolean> {
  try {
    const list = await currentList(db)
    // A snapshot dated more than a week ahead was taken with a clock set ahead: dropped, else it would hold back the next one until that date.
    await db.snapshots.where('at').above(now + SNAPSHOT_EVERY).delete()
    const newest = await db.snapshots.orderBy('at').last()
    if (!list || (newest && now - newest.at < SNAPSHOT_EVERY)) return false
    const ids = [...replay(await replayEdits(db), replayListOf(list), now).winners].sort()
    await db.transaction('rw', db.snapshots, async () => {
      await db.snapshots.put({ at: now, ids })
      const old = await db.snapshots.orderBy('at').reverse().offset(KEEP_SNAPSHOTS).primaryKeys()
      await db.snapshots.bulkDelete(old)
    })
    return true
  } catch {
    return false
  }
}

/** The snapshots, newest first, to pick from; without their ids. */
export async function listSnapshots(db: MembersDatabase): Promise<Pick<Snapshot, 'at'>[]> {
  const all = await db.snapshots.orderBy('at').reverse().toArray()
  return all.map(({ at }) => ({ at }))
}
