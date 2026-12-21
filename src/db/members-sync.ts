import { MAX_AHEAD } from '../core/replay'
import type { StoredEdit } from '../crypto/edit'
import { fromBase64Url, toBase64Url } from '../crypto/bytes'
import type { SecretGift } from '../crypto/gift'
import { bodyOf, compareRank, rankOf, readList, type MemberList, type Rank } from '../crypto/list'
import { signedByAdmin, signedByRecovery } from '../crypto/list-accept'
import { SECRET_BYTES, type GroupSecret } from '../crypto/secret'
import { currentList, type ChainRow, type MembersDatabase, type SecretRow } from './members-database'
import { asEdit } from './members-store'

/**
 * What the connection and the file need from storage (src/sync/ and src/members-link.ts take these as handlers; sync doesn't touch the database): the lists
 * a phone that is behind can take, the edits by id in pieces, and the group secrets.
 */

/** This phone's list's rank; null without a list. */
export async function ownRank(db: MembersDatabase): Promise<Rank | null> {
  const list = await currentList(db)
  return list ? rankOf(bodyOf(list)) : null
}

/**
 * The lists a phone with this rank can take, oldest first, the newest (the current one) last: the handover lists that rank above it, then the current one. Empty
 * if this phone's list doesn't rank above `rank`. For a phone with no list (`rank` null): only the current one.
 */
export async function listsAbove(db: MembersDatabase, rank: Rank | null): Promise<MemberList[]> {
  const current = await currentList(db)
  if (!current) return []
  const currentRank = await rankOf(bodyOf(current))
  if (rank && compareRank(currentRank, rank) <= 0) return []
  if (!rank) return [current]
  return [...await chainBelowCurrent(db, currentRank.hash, row => compareRank(row, rank) > 0), current]
}

/** The handover lists, oldest first, which `keep` accepts, without the current one. */
async function chainBelowCurrent(db: MembersDatabase, currentHash: string, keep: (row: ChainRow) => boolean): Promise<MemberList[]> {
  const rows = (await db.chain.toArray()).filter(row => keep(row) && row.hash !== currentHash).sort(compareRank)
  return (await Promise.all(rows.map(row => readList(row.list)))).flatMap(list => list ?? [])
}

/**
 * Every list a phone could need to get from any older one to the current: the handover lists in order, then the current one; empty without a list. For a phone whose rank
 * isn't known, the removed one the door sends them to (`sync/door.ts`): a list it already holds or outranks is refused by it (`acceptList`).
 */
export async function allLists(db: MembersDatabase): Promise<MemberList[]> {
  const current = await currentList(db)
  return current ? [...await chainBelowCurrent(db, (await rankOf(bodyOf(current))).hash, () => true), current] : []
}

/** How many refused lists make a device out of step with the group (it then offers to join again). */
export const REFUSALS = 3

/** A listed phone was seen online, or a list came from one: this phone has met the group since its newest list. */
export async function noteHeard(db: MembersDatabase, now: number): Promise<void> {
  await db.list.update('current', { heard: now })
}

/** Whether this phone has met the group since its newest list was taken (the recovery screen warns if not: a recovery from a device that is behind splits the group, review F5). */
export async function hasHeard(db: MembersDatabase): Promise<boolean> {
  return (await db.list.get('current'))?.heard !== undefined
}

/**
 * A list was refused: it counts only if it is of this group, ranks above the one held, and is signed validly by a former authority of this phone: an admin phone's key, or a recovery key
 * that is not the held list's, from the held list or the chain (a phone holding a list that names it, but refusing the group's lists, was taken over by an older authority, review F6).
 * A list held back for its cutoff, one that ranks lower, one signed by a member's own key (any member can make those), and anything at all on the held list's own admin device don't
 * (re-review N2). `own`: this phone's id.
 */
export async function noteRefused(db: MembersDatabase, raw: unknown, now: number, own?: string): Promise<void> {
  const [row, list] = [await db.list.get('current'), await readList(raw)]
  const current = row && await readList(row.list)
  if (!row || !current || !list || list.group !== current.group || (list.cutoff ?? 0) > now + MAX_AHEAD || current.admin.phone === own) return
  const [body, held] = [bodyOf(list), bodyOf(current)]
  if (compareRank(await rankOf(body), await rankOf(held)) <= 0) return
  const chain = (await Promise.all((await db.chain.toArray()).map(link => readList(link.list)))).flatMap(link => link ?? [])
  const keys = (anchor: MemberList) => JSON.stringify(anchor.recovery.keys)
  let former = false
  for (const anchor of [current, ...chain]) {
    former ||= await signedByAdmin(bodyOf(anchor), list, body) || (keys(anchor) !== keys(current) && await signedByRecovery(bodyOf(anchor), list, body))
  }
  if (former) await db.list.update('current', { refused: (row.refused ?? 0) + 1 })
}

/** Whether this phone is on the list but keeps refusing the group's newer lists. */
export async function outOfStep(db: MembersDatabase): Promise<boolean> {
  return ((await db.list.get('current'))?.refused ?? 0) >= REFUSALS
}

/** The ids of every stored edit, to tell another phone what is held. */
export async function editIds(db: MembersDatabase): Promise<string[]> {
  return (await db.edits.toCollection().primaryKeys()) as string[]
}

/** The edits with these ids as they are sent on (with the signatures that are left); the ones that are not held, or not edits, are left out. */
export async function editsById(db: MembersDatabase, ids: string[]): Promise<StoredEdit[]> {
  const rows = await db.edits.bulkGet(ids)
  return rows.flatMap(row => (row && asEdit(row) ? [(({ id: _, ...edit }) => edit)(row)] : []))
}

// --- Secrets ---

const asSecret = (row: SecretRow): GroupSecret | null => {
  const bytes = typeof row.secret === 'string' ? fromBase64Url(row.secret) : null
  return bytes?.length === SECRET_BYTES && Number.isSafeInteger(row.number) && row.number >= 1 ? { number: row.number, bytes } : null
}

/** Keeps a secret, and the gift it came in (to pass on), unless this phone holds one of that number already. */
export async function putSecret(db: MembersDatabase, secret: GroupSecret, gift?: SecretGift, madeAt?: number): Promise<void> {
  if (await db.secrets.get(secret.number)) return
  await db.secrets.put({ number: secret.number, secret: toBase64Url(secret.bytes), ...(gift && { gift }), ...(madeAt !== undefined && { madeAt }) })
}

/** Replaces the secret of this number, and its gift (`takeGift` decides when: review F14). */
export async function replaceSecret(db: MembersDatabase, secret: GroupSecret, gift?: SecretGift): Promise<void> {
  await db.secrets.put({ number: secret.number, secret: toBase64Url(secret.bytes), ...(gift && { gift }) })
}

/** Puts a new gift on the secret this phone holds with that number (a new admin's, or one for a new recovery key); the secret is the same. */
export async function replaceGift(db: MembersDatabase, number: number, gift: SecretGift): Promise<void> {
  await db.secrets.update(number, { gift })
}

/** The secret with the highest number this phone holds, and its gift; null if there is none. */
export async function newestSecret(db: MembersDatabase): Promise<{ secret: GroupSecret; gift: SecretGift | null; madeAt: number | null } | null> {
  for (const row of (await db.secrets.orderBy('number').reverse().toArray())) {
    const secret = asSecret(row)
    if (secret) return { secret, gift: row.gift ?? null, madeAt: row.madeAt ?? null }
  }
  return null
}

/** The secret with this number, to open an old file. */
export async function secretNumbered(db: MembersDatabase, number: number): Promise<GroupSecret | null> {
  const row = await db.secrets.get(number)
  return row ? asSecret(row) : null
}
