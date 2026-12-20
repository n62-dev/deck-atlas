import type { StoredEdit } from '../crypto/edit'
import type { SecretGift } from '../crypto/gift'
import type { MemberList } from '../crypto/list'
import { lock, unlock, type GroupSecret } from '../crypto/secret'
import { gunzip, gzip } from './bytes'
import { FILE, FileProblem } from './limits'
import { parse } from './members-wire'

/**
 * The file of the members version: the backup, and what goes through a messenger (docs/members-design.md sections 4 and 5). Its header is plain: the group's id,
 * the number of the secret that locks the body, and the admin's gift of that secret when there was a removal (the secret sealed for each phone that was on the list
 * then, and for the recovery key): so a phone that was away opens a file made after a removal with its own keys, and one that was removed can't, which is how
 * "a file made after the removal" reaches the phones that remain. The body is gzip, locked with the secret: the lists a phone that is behind needs, in order,
 * and every edit held. What comes out is opened again like anything from a phone (`takeList`, `takeEdits`), so the file is trusted no more than a message.
 */

export const MEMBERS_FORMAT = 'members/1'

export interface FileContent {
  suite: number
  group: string
  secret: GroupSecret
  /** The admin's gift of this secret, if it has one (a new group's first secret has none: every phone made or got it directly). */
  gift: SecretGift | null
  /** Oldest first, the current one last: `listsAbove(db, null)` is only the current one, so a phone that is behind needs the handovers too (`listsAbove(db, rank)`). */
  lists: MemberList[]
  edits: StoredEdit[]
}

export async function makeMembersFile({ suite, group, secret, gift, lists, edits }: FileContent): Promise<string> {
  const packed = new Uint8Array(await gzip(JSON.stringify({ lists, edits })))
  return JSON.stringify({ app: 'deck-atlas', format: MEMBERS_FORMAT, group, number: secret.number, ...(gift && { gift }), body: await lock(suite, secret, group, 'file', packed) })
}

export interface MembersHeader {
  group: string
  number: number
  gift: unknown
  body: string
}

/** The header of a members file; throws `FileProblem` for anything else (an old file, damaged, another app's). */
export function readMembersHeader(text: string, limit = FILE): MembersHeader {
  if (text.length > limit.packed) throw new FileProblem('This file is too large to be a Deck Atlas file.')
  const file = parse(text)
  if (!file || file.app !== 'deck-atlas') throw new FileProblem('This isn’t a Deck Atlas file.')
  if (file.format !== MEMBERS_FORMAT) throw new FileProblem(typeof file.format === 'number' ? 'This file is from the old version of the app. It has to be moved first.' : 'This file is from a newer version. Update the app first, then open it again.')
  const { group, number, gift, body } = file
  if (typeof group !== 'string' || !Number.isSafeInteger(number) || (number as number) < 1 || typeof body !== 'string') throw new FileProblem('This file is damaged or incomplete. Ask for it again.')
  return { group, number: number as number, gift: gift ?? null, body }
}

/** The lists and edits in the body, not yet checked. Throws `FileProblem` if the secret is not the one that locked it or the body is damaged. */
export async function openMembersBody(header: MembersHeader, secret: GroupSecret, limit = FILE): Promise<{ lists: unknown[]; edits: unknown[] }> {
  try {
    const plain = await unlock(secret, header.group, 'file', header.body)
    if (plain) {
      const content = parse(await gunzip(plain.buffer.slice(plain.byteOffset, plain.byteOffset + plain.byteLength) as ArrayBuffer, limit.unpacked))
      if (content && Array.isArray(content.lists) && Array.isArray(content.edits)) return { lists: content.lists, edits: content.edits }
    }
  } catch {
    // Told below: whatever went wrong, the file can't be used.
  }
  throw new FileProblem('This file is damaged, or from a time after this phone was taken off the list.')
}

