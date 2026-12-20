import { canonical } from '../core/values'
import { compareRank, type MemberList } from '../crypto/list'
import type { MembersDatabase } from './members-database'

/** The chain of handover lists (see `listsAbove` in members-sync.ts): the lists a phone that is behind needs, in order, because they change who may sign the next. */

/** The most handover lists kept. A phone more than this many handovers behind has to join again (docs/members-design.md section 9). */
export const MAX_CHAIN = 50

/** Does `next` change who may sign the list after it: the term, the admin (phone, passkeys) or the recovery key? Then a phone that is behind needs it, in order. */
export const changesSigner = (prev: MemberList, next: MemberList): boolean =>
  prev.term !== next.term || canonical(prev.admin) !== canonical(next.admin) || canonical(prev.recovery.keys) !== canonical(next.recovery.keys)

/** Notes a list taken after `prev` (null: the first one; `hash` is its `listHash`, worked out before the transaction) in the chain, if it changes the signer, and keeps the newest `MAX_CHAIN`. In the transaction that stores the list. */
export async function noteChain(db: MembersDatabase, prev: MemberList | null, list: MemberList, hash: string): Promise<void> {
  if (prev && !changesSigner(prev, list)) return
  const { term, version } = list
  await db.chain.put({ hash, term, version, list })
  const rows = (await db.chain.toArray()).sort(compareRank)
  await db.chain.bulkDelete(rows.slice(0, Math.max(0, rows.length - MAX_CHAIN)).map(({ hash }) => hash))
}
