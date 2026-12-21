import type { SecretGift } from './crypto/gift'
import { FileProblem } from './sync/limits'
import { currentList, type MembersDatabase } from './db/members-database'
import { takeEditsChecked, takeList, storedEdits } from './db/members-store'
import { listsAbove, newestSecret, secretNumbered } from './db/members-sync'
import { groupStore, type MemberPhone } from './members-link'
import { makeMembersFile, openMembersBody, readMembersHeader } from './sync/members-file'

/** The file of a group, made from and read into its database (docs/members-design.md sections 4 and 5; the format is in sync/members-file.ts). */

/** The backup, and what goes through a messenger: every list a phone behind a handover needs, every edit held, locked with the newest secret, whose gift is in the header. */
export async function exportMembersFile(db: MembersDatabase): Promise<string> {
  const [list, have] = [await currentList(db), await newestSecret(db)]
  if (!list || !have) throw new FileProblem('This phone has no group yet.')
  const lists = await listsAbove(db, { term: -1, version: 0, hash: '' })
  return makeMembersFile({ suite: list.suite, group: list.group, secret: have.secret, gift: have.gift as SecretGift | null, lists, edits: await storedEdits(db) })
}

export interface Imported {
  lists: number
  /** How many edits were new to this phone. */
  edits: number
  /** Their ids, to pass on to the phones that are online (`Link.share`). */
  fresh: string[]
  /** Edits with a wrong signature from a phone on the list (the file's maker passed on forgeries): none is stored. */
  forged: number
  /** The number of the secret the file's gift brought, if this phone didn't have it. The connection moves to its room (`Link.moveToNewestSecret`). */
  secret: number | null
}

/**
 * Reads a file into this phone's database. A file made after a removal brings the new secret in its header, sealed for this phone if it is still on the list;
 * a phone that was removed has no box and can't open the body. Everything in the body is checked like a message (`takeList`, `takeEditsChecked`).
 * Throws `FileProblem` in words for the person. A phone with no group yet joins by the two scans instead.
 */
export async function importMembersFile(db: MembersDatabase, phone: MemberPhone, text: string, now = Date.now()): Promise<Imported> {
  const header = readMembersHeader(text)
  const list = await currentList(db)
  if (!list || list.group !== header.group) throw new FileProblem('This file is from another group.')
  let secret = await secretNumbered(db, header.number)
  let brought: number | null = null
  if (!secret && header.gift) {
    brought = await groupStore(db, phone, () => now).takeGift(header.gift)
    secret = await secretNumbered(db, header.number)
  }
  if (!secret) throw new FileProblem('This file can’t be opened by this phone: it is from after the phone was taken off the list, or its key never reached it.')
  const body = await openMembersBody(header, secret)
  let lists = 0
  for (const raw of body.lists) if (await takeList(db, raw, now)) lists++
  const taken = await takeEditsChecked(db, body.edits, now)
  return { lists, edits: taken.fresh.length, fresh: taken.fresh, forged: taken.forged, secret: brought }
}
