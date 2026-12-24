import type { MemberList, Rank } from '../crypto/list'
import type { StoredEdit } from '../crypto/edit'

/** What the group's connection (`members-connection.ts`) needs from the outside, and what it tells it. */

export interface EditsTaken {
  stored: number
  forged: number
  /** The ids that are stored now, and those that were new here. */
  ids: string[]
  fresh: string[]
}

/** What the connection needs from storage; src/members-link.ts makes it from the database (sync doesn't touch it). */
export interface GroupStore {
  list: () => Promise<MemberList | null>
  /** Lists ranking above `rank`, in the order they can be taken, the newest last. */
  listsAbove: (rank: Rank | null) => Promise<MemberList[]>
  takeList: (raw: unknown) => Promise<MemberList | null>
  /** Asked of a list that was not taken: does its signature not fit (a sender passing on forgeries)? */
  forgedList: (raw: unknown) => Promise<boolean>
  editIds: () => Promise<string[]>
  editsById: (ids: string[]) => Promise<StoredEdit[]>
  takeEdits: (raws: unknown[]) => Promise<EditsTaken>
  /** The number of the newest secret held, 0 if none. */
  secretNumber: () => Promise<number>
  /** The admin's gift for the newest secret, to pass on. */
  gift: () => Promise<unknown | null>
  /** Opens a gift for this phone and keeps the secret; the number of the secret it brought, or null. */
  takeGift: (raw: unknown) => Promise<number | null>
}

export interface GroupEvents {
  /** A message that can't be read, most likely from a newer version. */
  onProblem: () => void
  /** Lists or edits were taken in: the screens read again. */
  onChanged: () => void
  /** The phones on the list that are connected now (their ids), not this one. */
  onOnline: (phones: string[]) => void
  /** A phone was found, but no connection to it came about. */
  onUnreachable?: () => void
  /** This phone isn't on the list any more. The connection has left the room. */
  onRemoved: () => void
  /** A gift brought this secret: the room of the old one is no use, join the new one (`roomOf`). */
  onSecret: (number: number) => void
}
