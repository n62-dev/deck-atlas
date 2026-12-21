import { followMerges } from '../core/merged-into'
import { replay, winnersOfPlayer } from '../core/replay'
import { canonical } from '../core/values'
import { bodyOf, nextList, removePhones, type ListBody } from '../crypto/list'
import { replayListOf } from '../crypto/list-views'
import { currentList, type MembersDatabase } from './members-database'
import { replayEdits } from './members-store'

/**
 * Fresh start (section 5 of docs/members-design.md), and removal, which is a Fresh start of today's data. This builds the next list's body for
 * the admin to sign (`signList`) and says what it would change; storing the signed list is `takeList`, which drops what the list no longer needs.
 *
 * What a Fresh start keeps (plan section 9, item 2, chosen in M4, to confirm with Norman): only the edits that count, that is `winners` of the
 * replay, or the ids of a snapshot. Not also what older snapshots name: that would put up to 26 snapshots' ids into every list that travels
 * (about 2 MiB) to keep older snapshots whole. A snapshot made before a Fresh start can then restore only what the phone still holds, and says how much is missing.
 */

export interface FreshStartOptions {
  /** Start from this snapshot (its `at`) instead of today's data: what came after it is undone. */
  snapshot?: number
  /** Phones to remove (never the admin's). */
  remove?: string[]
}

export interface FreshStart {
  /** The next list, unsigned. */
  body: ListBody
  /** What would change, to show the admin before they sign: the records that differ afterwards (or are gone), by id. */
  changed: string[]
  /** From a snapshot: how many of its edits this phone no longer holds, so that they can't come back. */
  missing: number
  /** How many devices stay on the list whose player is not in the data afterwards (a snapshot older than the device's player): they have no player until they are added again. */
  lost: number
}

const sorted = (ids: Iterable<string>) => [...new Set(ids)].sort()

/** Null if there is no list, the snapshot is unknown, or the admin's phone is to be removed. Never a throw. */
export async function freshStart(db: MembersDatabase, options: FreshStartOptions = {}, now = Date.now()): Promise<FreshStart | null> {
  try {
    const list = await currentList(db)
    if (!list) return null
    const remove = options.remove ?? []
    if (remove.includes(list.admin.phone)) return null
    const edits = await replayEdits(db)
    const before = replay(edits, replayListOf(list), now)

    let kept: string[] = [...before.winners]
    let dropped = list.dropped
    let cutoff = list.cutoff
    let missing = 0
    if (options.snapshot !== undefined) {
      const snapshot = await db.snapshots.get(options.snapshot)
      if (!snapshot || !Array.isArray(snapshot.ids)) return null
      const held = new Set(edits.map(({ id }) => id))
      kept = snapshot.ids.filter(id => typeof id === 'string' && held.has(id))
      missing = snapshot.ids.length - kept.length
      // What came after is undone, though its signer stays on the list.
      const keep = new Set(kept)
      // Norman, 2026-12-20: an edit made before this restore that isn't kept doesn't count, so a phone that was offline can't bring one back later.
      // Not further than just after the newest edit held (review F2): a clock that is wrong would otherwise set a cutoff that no later edit reaches.
      cutoff = Math.max(cutoff ?? 0, Math.min(now, edits.reduce((newest, { time }) => Math.max(newest, time), 0) + 1))
      dropped = sorted([...list.dropped, ...edits.filter(({ id, signer }) => !keep.has(id) && list.phones.some(({ id: phone }) => phone === signer)).map(({ id }) => id)])
    }

    const next = remove.length > 0 ? { ...removePhones(list, remove, kept, now), dropped, ...(cutoff !== undefined && { cutoff }) } : nextList(list, { kept, dropped, ...(cutoff !== undefined && { cutoff }) })
    const after = replay(edits, replayListOf(next), now).records
    const changed = Object.keys({ ...before.records, ...after }).filter(id => canonical(before.records[id]) !== canonical(after[id]))
    return { body: bodyOf({ ...next, signatures: {} }), changed, missing, lost: next.phones.filter(({ kind, player }) => kind === 'device' && !after[player]).length }
  } catch {
    return null
  }
}

/**
 * What goes into `kept` when a player's first device is added (review F4): the current winners of the player's records, a small Fresh start for that player. From then on
 * what others sign about them counts only if it is in `kept`, whatever its date, so honest history stays and a backdated edit can't take their decks. Nothing for a server,
 * or for a player who has a device already (their records are locked).
 */
export async function keptForNewDevice(db: MembersDatabase, player: string, now = Date.now()): Promise<string[]> {
  const list = await currentList(db)
  if (!list || player.startsWith('servers/')) return []
  const result = replay(await replayEdits(db), replayListOf(list), now)
  const find = (id: string) => followMerges(other => result.records[other]?.mergedInto as string | null | undefined, id)
  if (list.phones.some(phone => find(phone.player) === find(player))) return []
  return winnersOfPlayer(result, find(player))
}
