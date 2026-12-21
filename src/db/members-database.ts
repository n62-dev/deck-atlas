import { Dexie, type EntityTable } from 'dexie'
import type { Kind } from '../core/fields'
import type { Fields } from '../core/values'
import type { StoredEdit } from '../crypto/edit'
import type { SecretGift } from '../crypto/gift'
import { readList, type MemberList } from '../crypto/list'

/**
 * The members version's storage for one group (docs/members-design.md, sections 3 and 5). It is a database of its own: the old format is
 * never opened, moved or deleted here (the moving script, M7, makes the starting file from an old backup). What is kept:
 * - `edits`: every signed edit that is kept (section 3), by id, with an index on its record. After a Fresh start an edit that is in the list's
 *   `kept` has no signature any more.
 * - `list`: the newest member list, in one row. Older ones are never needed: a phone only takes a list that ranks higher.
 * - `records`: what the replay works out from the edits and the list, for the screens. Written whenever an edit or list is taken; never by anything else.
 * - `snapshots`: the sets of edit ids that counted, one a week (`snapshots.ts`).
 * - `chain`: the lists that changed who may sign the next one (the admin, the recovery key, the term), so a phone that is behind a handover can be
 *   sent the lists in the order it can take them (`members-sync.ts`). `secrets`: each group secret this phone holds, with the gift it came in (to pass on). `doors`: the one door to an old room that is open or was (`members-doors.ts`).
 * A phone's own state (who it is, its keys) is not here; the keys have a database of their own (`src/crypto/keys.ts`).
 */

/** A stored edit: `StoredEdit` and its id, which is the key. The signature is gone once the admin has vouched for the edit. */
export interface EditRow extends StoredEdit {
  id: string
}

export interface ListRow {
  id: 'current'
  /** The list's hash (`listHash`), so that two writers can tell whether the list changed under them. */
  hash: string
  list: MemberList
  /** When a listed phone was last seen online while this list was the newest, or it was taken from one; gone with the next list (`noteHeard`). The recovery screen warns without it (review F5). */
  heard?: number
  /** How many times a list that ranks above this one, of the same group, was refused (`noteRefused`); gone with the next list. Three or more: this device is out of step (review F6). */
  refused?: number
}

/** A record as the replay worked it out, with all its fields, and its kind for the index. */
export type RecordRow = Fields & { id: string; kind: Kind }

export interface Snapshot {
  /** When it was taken (milliseconds since 1970 on this phone's clock). */
  at: number
  /** The edits that counted then (`winners` of the replay), in order. */
  ids: string[]
}

/** A list in the chain of handovers, with the rank it has (see `listsAbove`). */
export interface ChainRow {
  /** The list's hash. */
  hash: string
  term: number
  version: number
  list: MemberList
}

/** A group secret: its number, and 256 bits as base64url. The gift is the admin's signed one it came in, to pass on to phones that were away. */
export interface SecretRow {
  number: number
  secret: string
  gift?: SecretGift
  /** When this device (the admin's) made the secret; absent from one that came in a gift. A removal later than this, with no secret after it, is one that was left half done (review F11). */
  madeAt?: number
}

/** The door to the old room (docs/members-design.md section 1): the secret whose room it is, when this phone moved on from it, and the phones of the list seen in the new room since. */
export interface DoorRow {
  number: number
  openedAt: number
  seen: string[]
}

export class MembersDatabase extends Dexie {
  edits!: EntityTable<EditRow, 'id'>
  list!: EntityTable<ListRow, 'id'>
  records!: EntityTable<RecordRow, 'id'>
  snapshots!: EntityTable<Snapshot, 'at'>
  chain!: EntityTable<ChainRow, 'hash'>
  secrets!: EntityTable<SecretRow, 'number'>
  doors!: EntityTable<DoorRow, 'number'>

  constructor(name: string) {
    super(name)
    this.version(1).stores({ edits: 'id, record, signer, time', list: 'id', records: 'id, kind', snapshots: 'at' })
    this.version(2).stores({ chain: 'hash', secrets: 'number' })
    this.version(3).stores({ doors: 'number' })
  }
}

/** One database for each group, named by the group's id (a random id that never changes, so the name stays when secrets change). Never matches an old group's database (`isGroupDatabase`). */
export const membersDatabaseName = (group: string): string => `deck-atlas-members-${group}`

/** The group a database is for; null for one that is not a group's (`NO_GROUP`, the tests' own names). */
export const groupOfDatabase = (name: string): string | null => (name.startsWith('deck-atlas-members-') ? name.slice('deck-atlas-members-'.length) : null)

/** The newest list, read again as a sender's list would be (storage may hold anything); null if there is none or it isn't one. */
export async function currentList(db: MembersDatabase): Promise<MemberList | null> {
  try {
    const row = await db.list.get('current')
    return row ? await readList(row.list) : null
  } catch {
    return null
  }
}
