import { kindOf, type Kind } from '../core/fields'
import { MAX_AHEAD, replay, wellFormed, type Edit } from '../core/replay'
import { isFields } from '../core/values'
import { checkEdit, type StoredEdit } from '../crypto/edit'
import { bodyOf, listHash, readList, type MemberList } from '../crypto/list'
import { editCheckOf, replayListOf } from '../crypto/list-views'
import { acceptList } from '../crypto/list-accept'
import { noteChain } from './members-chain'
import { currentList, type EditRow, type ListRow, type MembersDatabase, type RecordRow } from './members-database'

/**
 * Taking in lists and edits. Nothing gets in without `acceptList` and `checkEdit` (`openEdit`); what is read back from storage is read like what a sender
 * made up, and what isn't an edit is skipped. Every function answers null, false or 0 for what it can't use and never throws for it.
 * The records are worked out again by the replay after each change, as the plan says (section 3): only the replay decides what counts.
 */

/** An edit as the replay takes it, from a row of storage; null if the row isn't one. */
export function asEdit(row: unknown): Edit | null {
  if (!isFields(row)) return null
  const { id, group, record, signer, time, create, fields } = row
  if (typeof id !== 'string' || typeof group !== 'string' || typeof record !== 'string' || typeof signer !== 'string') return null
  if (!Number.isSafeInteger(time) || (time as number) < 0 || (create !== undefined && create !== true) || !isFields(fields)) return null
  return { id, group, record, signer, time: time as number, fields, ...(create === true && { create }) }
}

/** Every stored edit the replay can use. */
export async function replayEdits(db: MembersDatabase): Promise<Edit[]> {
  return (await db.edits.toArray()).flatMap(row => asEdit(row) ?? [])
}

/** The edits as they are sent on and put in a file, with the signatures that are left. */
export async function storedEdits(db: MembersDatabase): Promise<StoredEdit[]> {
  return (await db.edits.toArray()).filter(row => asEdit(row)).map(({ id: _, ...edit }) => edit)
}

/** The records worked out from the edits, by kind or all; empty while there is no list. */
export async function readRecords(db: MembersDatabase, kind?: Kind): Promise<RecordRow[]> {
  return kind ? db.records.where('kind').equals(kind).toArray() : db.records.toArray()
}

/**
 * What to keep of the stored edits under this list: in `kept` (and then without a signature); signed by a listed phone; or signed by a removed phone, which is a waiting edit
 * (section 4: neither kept nor dropped; it counts for nothing, but is held and passed on so that it reaches the admin). Not dropped, and not dated before the cutoff.
 * `superseded`: when the list removes phones now, the edits the list before it counted that no longer decide anything (not `winners`): what a newly removed phone made of
 * those is history the admin had, since the removal's `kept` holds what still decides something, so it is not waiting and goes. What was a winner here and isn't in `kept` is
 * waiting, since the admin did not have it. (A phone that was behind may hold an edit the admin had counted and superseded as a winner of its own: harmless, the admin adds or drops it.)
 */
async function prune(db: MembersDatabase, list: MemberList, superseded: ReadonlySet<string> = new Set(), newlyRemoved: ReadonlySet<string> = new Set()): Promise<void> {
  const [kept, dropped, listed, removed] = [new Set(list.kept), new Set(list.dropped), new Set(list.phones.map(({ id }) => id)), new Set(list.removed.map(({ id }) => id))]
  const [remove, change]: [string[], EditRow[]] = [[], []]
  for (const row of await db.edits.toArray()) {
    if (kept.has(row.id)) {
      if (row.signature !== undefined) change.push(row)
    } else if (dropped.has(row.id) || row.signature === undefined || (list.cutoff !== undefined && row.time < list.cutoff)) remove.push(row.id)
    else if (!listed.has(row.signer) && (!removed.has(row.signer) || (newlyRemoved.has(row.signer) && superseded.has(row.id)))) remove.push(row.id)
  }
  await db.edits.bulkDelete(remove)
  // The signatures of vouched edits are not kept (section 5).
  await db.edits.bulkPut(change.map(({ signature: _, ...row }) => row))
}

/** The records again from the edits and the list, in the open transaction. `now` decides which edits are too far ahead to count yet. */
async function rebuild(db: MembersDatabase, list: MemberList, now: number): Promise<void> {
  const { records } = replay(await replayEdits(db), replayListOf(list), now)
  await db.records.clear()
  await db.records.bulkPut(Object.values(records).map(record => ({ ...record, kind: kindOf(record.id as string)! }) as RecordRow))
}

const TABLES = (db: MembersDatabase) => [db.edits, db.list, db.records, db.chain]

/** Works the records out again, as time goes by: an edit dated ahead counts once the time has come. False if there is no list. */
export async function refresh(db: MembersDatabase, now = Date.now()): Promise<boolean> {
  const list = await currentList(db)
  if (!list) return false
  await db.transaction('rw', TABLES(db), () => rebuild(db, list, now))
  return true
}

/**
 * The first list of a group: of a new group, whose admin made it, or one that a joining phone checked out of band (the list's hash it was
 * shown). Refused when this database has a list already, which only `takeList` may replace.
 */
export async function firstList(db: MembersDatabase, raw: unknown, now = Date.now()): Promise<MemberList | null> {
  try {
    const list = await acceptList(null, raw, now + MAX_AHEAD)
    if (!list) return null
    const row: ListRow = { id: 'current', hash: await listHash(bodyOf(list)), list }
    const stored = await db.transaction('rw', TABLES(db), async () => {
      if (await db.list.get('current')) return false
      await db.list.put(row)
      await noteChain(db, null, list, row.hash)
      await prune(db, list)
      await rebuild(db, list, now)
      return true
    })
    return stored ? list : null
  } catch {
    return null
  }
}

/**
 * A later list: taken only if `acceptList` takes it against the one stored (signed as the admin or the recovery key of that list, ranking
 * higher, never lowering the suite, never taking a removed phone back). It then drops what it no longer needs: the edits those it dropped, what a newly removed
 * phone made that the old list counted and the new one doesn't keep, and the signatures of those it keeps. The other edits of a removed phone wait (`prune`). A Fresh start and a removal both end here.
 */
export async function takeList(db: MembersDatabase, raw: unknown, now = Date.now()): Promise<MemberList | null> {
  try {
    // Another window may take a list while this one checks signatures; then the check is done again against the newer one.
    for (let tries = 0; tries < 3; tries++) {
      const row = await db.list.get('current')
      const current = row ? await readList(row.list) : null
      if (!row || !current) return null
      const list = await acceptList(current, raw, now + MAX_AHEAD)
      if (!list) return null
      const next: ListRow = { id: 'current', hash: await listHash(bodyOf(list)), list }
      const stored = await db.transaction('rw', TABLES(db), async () => {
        if ((await db.list.get('current'))?.hash !== row.hash) return false
        await db.list.put(next)
        await noteChain(db, current, list, next.hash)
        const already = new Set(current.removed.map(({ id }) => id))
        const newly = new Set(list.removed.filter(({ id }) => !already.has(id)).map(({ id }) => id))
        const earlier = newly.size > 0 ? replay(await replayEdits(db), replayListOf(current), now) : null
        await prune(db, list, earlier ? new Set(earlier.counted.map(({ id }) => id).filter(id => !earlier.winners.has(id))) : undefined, newly)
        await rebuild(db, list, now)
        return true
      })
      if (stored) return list
    }
  } catch {
    // Storage that fails or holds nonsense is no list.
  }
  return null
}

/**
 * The most signed edits (not vouched for by `kept`) stored for one phone. A listed phone that is turned against the group can sign as many edits as it
 * likes; without a limit it fills the storage of every phone. The largest real use is far below: 10 years of a whole group is about 5,000 edits (findings
 * section 1), so one phone's share is a few thousand, and this is about ten times a heavy phone's. A Fresh start turns what counts into `kept`, which has no limit
 * (the admin vouched for it), so a phone at the limit is helped by one.
 */
export const MAX_EDITS_PER_PHONE = 20_000

/** What `takeEditsChecked` did with a batch. */
export interface Taken {
  /** How many were stored (new or again). */
  stored: number
  /** How many carried a wrong signature from a phone on the list: the sender is passing on forgeries (A10). */
  forged: number
  /** How many were left out because their signer had reached `MAX_EDITS_PER_PHONE`. */
  capped: number
  /** The ids of those that are stored now, new or again: what the sender is known to hold. */
  ids: string[]
  /** The ids of those that were new here: what to pass on to other phones. */
  fresh: string[]
}

/**
 * Stores the edits that `openEdit` believes under the stored list and that are well formed, however many a sender made up; the rest is skipped
 * (not stored, not passed on). One in `kept` is stored without its signature; one dated before the list's cutoff that isn't kept can never count
 * and is skipped. A phone gets at most `cap` (`MAX_EDITS_PER_PHONE`; a test passes a small one) signed edits. Records are worked out once, after the whole batch.
 */
export async function takeEditsChecked(db: MembersDatabase, raws: unknown[], now = Date.now(), cap = MAX_EDITS_PER_PHONE): Promise<Taken> {
  const none: Taken = { stored: 0, forged: 0, capped: 0, ids: [], fresh: [] }
  try {
    for (let tries = 0; tries < 3; tries++) {
      const row = await db.list.get('current')
      const list = row ? await readList(row.list) : null
      if (!row || !list) return none
      const [check, dropped, kept] = [editCheckOf(list), new Set(list.dropped), new Set(list.kept)]
      const rows: EditRow[] = []
      let forged = 0
      for (const raw of raws) {
        const { edit, forged: bad } = await checkEdit(raw, check)
        if (bad) forged++
        if (!edit || dropped.has(edit.id) || !wellFormed(edit)) continue
        if (list.cutoff !== undefined && edit.time < list.cutoff && !kept.has(edit.id)) continue
        const { suite, signature } = raw as StoredEdit
        const { group, record, signer, time, create, fields } = edit
        rows.push({ id: edit.id, suite, group, record, signer, time, ...(create && { create }), fields, ...(!kept.has(edit.id) && { signature }) })
      }
      if (rows.length === 0) return { ...none, forged }
      const result = await db.transaction('rw', TABLES(db), async (): Promise<Taken | null> => {
        // Another window may take a list while the signatures are checked; then they are checked again against the newer one.
        if ((await db.list.get('current'))?.hash !== row.hash) return null
        const [allowed, capped, have] = await withinCap(db, rows, cap)
        await db.edits.bulkPut(allowed)
        await rebuild(db, list, now)
        return { stored: allowed.length, forged, capped, ids: allowed.map(({ id }) => id), fresh: allowed.filter(({ id }) => !have.has(id)).map(({ id }) => id) }
      })
      if (result) return result
    }
  } catch {
    // Storage that fails or holds nonsense takes nothing.
  }
  return none
}

/** The rows a phone may still add: each signer's new signed edits up to the limit, in the order they came; edits that are stored already, and vouched ones, always. */
async function withinCap(db: MembersDatabase, rows: EditRow[], cap: number): Promise<[EditRow[], number, Set<string>]> {
  const unique = [...new Map(rows.map(row => [row.id, row])).values()]
  const have = new Set((await db.edits.bulkGet(unique.map(({ id }) => id))).flatMap(row => row ? [row.id] : []))
  const room = new Map<string, number>()
  const allowed: EditRow[] = []
  for (const row of unique) {
    if (row.signature === undefined || have.has(row.id)) {
      allowed.push(row)
      continue
    }
    if (!room.has(row.signer)) room.set(row.signer, cap - await db.edits.where('signer').equals(row.signer).filter(({ signature }) => signature !== undefined).count())
    if (room.get(row.signer)! <= 0) continue
    room.set(row.signer, room.get(row.signer)! - 1)
    allowed.push(row)
  }
  return [allowed, unique.length - allowed.length, have]
}

/** `takeEditsChecked`, for the number stored. */
export async function takeEdits(db: MembersDatabase, raws: unknown[], now = Date.now()): Promise<number> {
  return (await takeEditsChecked(db, raws, now)).stored
}
