import { kindOf, type Kind } from '../core/fields'
import { MAX_AHEAD, replay, wellFormed, type Edit } from '../core/replay'
import { isFields } from '../core/values'
import { checkEdit, type StoredEdit } from '../crypto/edit'
import { bodyOf, compareRank, listHash, rankOf, readList, type MemberList } from '../crypto/list'
import { editCheckOf, replayListOf } from '../crypto/list-views'
import { acceptList, signedByAdmin, signedByRecovery } from '../crypto/list-accept'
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
 * What to keep of the stored edits under this list: in `kept` (and then without a signature), or signed by a listed phone; not dropped, and not dated before the cutoff.
 * What a removed phone signed that the admin did not keep goes, and later ones are not taken (review F1: no waiting edits).
 */
async function prune(db: MembersDatabase, list: MemberList): Promise<void> {
  const [kept, dropped, listed] = [new Set(list.kept), new Set(list.dropped), new Set(list.phones.map(({ id }) => id))]
  const [remove, change]: [string[], EditRow[]] = [[], []]
  for (const row of await db.edits.toArray()) {
    if (kept.has(row.id)) {
      if (row.signature !== undefined) change.push(row)
    } else if (dropped.has(row.id) || row.signature === undefined || (list.cutoff !== undefined && row.time < list.cutoff) || !listed.has(row.signer)) remove.push(row.id)
  }
  await db.edits.bulkDelete(remove)
  // The signatures of vouched edits are not kept (section 5).
  await db.edits.bulkPut(change.map(({ signature: _, ...row }) => row))
}

/** The records again from the edits and the list, in the open transaction; the ids of the edits that count. `now` decides which edits are too far ahead to count yet. */
async function rebuild(db: MembersDatabase, list: MemberList, now: number): Promise<Set<string>> {
  const { records, counted } = replay(await replayEdits(db), replayListOf(list), now)
  await db.records.clear()
  await db.records.bulkPut(Object.values(records).map(record => ({ ...record, kind: kindOf(record.id as string)! }) as RecordRow))
  return new Set(counted.map(({ id }) => id))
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
 * higher, never lowering the suite, never taking a removed phone back). It then drops what it no longer needs (`prune`): the edits it dropped, what a removed phone signed
 * that the list doesn't keep, and the signatures of those it keeps. A Fresh start and a removal both end here.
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
        await prune(db, list)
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
 * Is this a list whose signature doesn't fit: well formed, of this group, ranking above the stored one, and not signed as the stored list asks (review F17)? A sender passing
 * on such lists is blocked like one passing on forged edits. A stale list, one for another group or a malformed one is not this.
 */
export async function isForgedList(db: MembersDatabase, raw: unknown): Promise<boolean> {
  try {
    const row = await db.list.get('current')
    const [current, list] = [row ? await readList(row.list) : null, await readList(raw)]
    if (!current || !list || list.group !== current.group || list.term < current.term) return false
    const body = bodyOf(list)
    if (compareRank(await rankOf(body), await rankOf(bodyOf(current))) <= 0) return false
    return !(list.term > current.term ? await signedByRecovery(current, list, body) : await signedByAdmin(current, list, body))
  } catch {
    return false
  }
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
  /** Of `ids`, those that count now (the replay's answer, asked only when something new was stored): one that doesn't was stored but left out by its rules, or is dated too far ahead. */
  counted: string[]
}

/** An edit dated further ahead than this, by this phone's clock, is not stored at all (review F3); between this and `MAX_AHEAD` it is stored and counts once the time has come. */
export const MAX_STORED_AHEAD = 7 * 24 * 60 * 60 * 1000

/**
 * Stores the edits that `openEdit` believes under the stored list and that are well formed, however many a sender made up; the rest is skipped
 * (not stored, not passed on). One in `kept` is stored without its signature; one dated before the list's cutoff that isn't kept can never count
 * and is skipped. A phone gets at most `cap` (`MAX_EDITS_PER_PHONE`; a test passes a small one) signed edits. Records are worked out once, after the whole batch.
 */
export async function takeEditsChecked(db: MembersDatabase, raws: unknown[], now = Date.now(), cap = MAX_EDITS_PER_PHONE): Promise<Taken> {
  const none: Taken = { stored: 0, forged: 0, capped: 0, ids: [], fresh: [], counted: [] }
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
        if (edit.time > now + MAX_STORED_AHEAD && !kept.has(edit.id)) continue
        const { suite, signature } = raw as StoredEdit
        const { group, record, signer, time, create, fields } = edit
        rows.push({ id: edit.id, suite, group, record, signer, time, ...(create && { create }), fields, ...(!kept.has(edit.id) && { signature }) })
      }
      if (rows.length === 0) return { ...none, forged }
      const result = await db.transaction('rw', TABLES(db), async (): Promise<Taken | null> => {
        // Another window may take a list while the signatures are checked; then they are checked again against the newer one.
        if ((await db.list.get('current'))?.hash !== row.hash) return null
        const [allowed, capped, have] = await withinCap(db, rows, cap)
        const fresh = allowed.filter(({ id }) => !have.has(id)).map(({ id }) => id)
        // Edits we hold already change nothing: no new write and no replay (review F10), whoever sends them again.
        if (fresh.length > 0) await db.edits.bulkPut(allowed)
        const counted = fresh.length > 0 ? await rebuild(db, list, now) : new Set<string>()
        const ids = allowed.map(({ id }) => id)
        return { stored: allowed.length, forged, capped, ids, fresh, counted: ids.filter(id => counted.has(id)) }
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
