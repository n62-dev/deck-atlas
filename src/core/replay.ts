import { allows, fieldsOf, kindOf, type Kind } from './fields'
import { onlyDecksDiffer } from './game-decks'
import { followMerges } from './merged-into'
import { makerOf } from './record-ids'
import type { GameResult } from './records'
import type { Fields } from './values'

/**
 * What counts: every kept edit of every record, in the order of their times, each checked against what came before it. Docs: section 3 of
 * docs/members-design.md, and section 2 of docs/members-findings.md for why it is a replay and not a judgement when an edit arrives (judged on
 * arrival, phones ended with different data in 231 of 300 random histories; replayed, in none of 2000). Nothing here is decided by when or in
 * what order edits arrived, so the same edits and the same list give the same records on every phone.
 *
 * A pure function. Signatures are checked before (`openEdit` in `src/crypto/edit.ts`); this decides who may change what.
 */

/** An edit that was checked and is believed to come from `signer`. */
export interface Edit {
  /** The hash of what was signed (not of the signature). */
  id: string
  group: string
  record: string
  signer: string
  time: number
  /** The first edit of a record: it has to set every field that has no default. */
  create?: true
  fields: Fields
}

/** What the replay needs from the newest member list. */
export interface ReplayList {
  /** The id of the admin's phone (`admin.phone` in the member list), which is on `phones`. */
  admin: string
  phones: readonly { id: string; player: string; /** When the phone was added. */ added: number }[]
  /** Edit ids the admin vouched for: they count, signed by anyone, and need no check. Adding a player's first device puts the current winners of their records here. */
  kept: readonly string[]
  /** Edit ids that were undone, though their signer stays on the list. */
  dropped: readonly string[]
  /** From a restored snapshot: an edit dated before it that isn't in `kept` doesn't count. Absent when no snapshot was ever restored. */
  cutoff?: number
}

export interface Replayed {
  /** Every record with all its fields (defaults filled in), by id, in id order. Players have no `phones`: the list says who uses the app. */
  records: Record<string, Fields>
  /** The edits that counted, in order. */
  counted: Edit[]
  /** The edits that still decide something: the last of each field, and each record's first. What a removal or Fresh start puts in `kept`. */
  winners: Set<string>
}

/**
 * An edit dated further ahead than this, by the phone's own clock, is left out until the time has come (A4). A member who dates every edit a day ahead would win
 * every last-writer conflict on what anyone may edit (a game's note), so it is an hour (review F15). Making a record is the same hour: a record made a day ahead would count at
 * once, and every later edit of it, dated after it, would then be too far ahead to count (re-review N4). A phone more than an hour ahead is wrong anyway.
 */
export const MAX_AHEAD = 60 * 60 * 1000
export const MAX_AHEAD_CREATE = MAX_AHEAD

/** Of a game, only these can change once it is saved. */
const EDITABLE_IN_GAMES = ['winningMove', 'winningMoveType', 'note']
/** And these, only by the admin's device (Norman, 2026-12-20): to the bin, back out of it, and for good. */
const ADMIN_IN_GAMES = ['deletedAt', 'goneAt']
/** The admin's device may also put the decks right (Norman, 2026-12-24), and nothing else of the result. A phone from before that stores such an edit and counts it once it is updated. */
const decksOnly = (record: Fields, edit: Edit) => onlyDecksDiffer(record.result as unknown as GameResult, edit.fields.result as unknown as GameResult)
/** A player's phones are in the member list now. */
const NOT_IN_EDITS = ['phones']

const byName = ([a]: [string, unknown], [b]: [string, unknown]) => (a < b ? -1 : 1)
export const inOrder = (a: Edit, b: Edit) => a.time - b.time || (a.id < b.id ? -1 : 1)

/** Does the edit set only fields the kind has, with values it allows, and all that have no default if it makes the record? */
export function wellFormed(edit: Pick<Edit, 'record' | 'fields' | 'create'>): boolean {
  const kind = kindOf(edit.record)
  if (!kind) return false
  const names = Object.keys(edit.fields)
  if (names.length === 0 || !names.every(name => !NOT_IN_EDITS.includes(name) && allows(kind, name, edit.fields[name]))) return false
  return !edit.create || fieldsOf(kind).every(([name, { empty }]) => empty !== undefined || name in edit.fields)
}

export function replay(edits: Iterable<Edit>, list: ReplayList, now: number): Replayed {
  const [kept, dropped] = [new Set(list.kept), new Set(list.dropped)]
  const phones = new Map(list.phones.map(phone => [phone.id, phone]))
  const records = new Map<string, Fields>()
  const find = (player: unknown) => followMerges(id => records.get(id)?.mergedInto as string | null | undefined, player as string)
  const counted: Edit[] = []
  const last = new Map<string, string>()
  const makers = new Set<string>()

  /** The owner of a player or deck, after merges. */
  const ownerOf = (record: string, fields: Fields) => find(kindOf(record) === 'decks' ? fields.player : record)
  const isOwner = (owner: string, signer: string) => {
    const mine = phones.get(signer)
    return mine !== undefined && find(mine.player) === owner
  }
  /** Is this player (after merges) one who uses the app, by any phone on the newest list? */
  const hasPhone = (player: string) => list.phones.some(phone => find(phone.player) === player)
  /**
   * Anyone may change what belongs to a player who has no phone on the newest list; once one is added, only they (review F4: not by the edit's date, which the signer
   * chooses). What others did before is in `kept`, put there when the phone was added.
   */
  const mayChange = (owner: string, signer: string) => isOwner(owner, signer) || !hasPhone(owner)

  /** May this edit be made, by the list and what came before it? Not asked of an edit in `kept`. */
  function mayMake(edit: Edit, kind: Kind): boolean {
    const signer = phones.get(edit.signer)
    if (!signer || dropped.has(edit.id) || edit.time > now + (edit.create ? MAX_AHEAD_CREATE : MAX_AHEAD)) return false
    // Nothing honest is signed before the phone was added (review F4).
    if (edit.time < signer.added) return false
    // A late edit from a phone that was offline when a snapshot was restored (made before the restore, not vouched for) stays out.
    if (list.cutoff !== undefined && edit.time < list.cutoff) return false
    // Only guests are merged. A player with a phone merged into another would make that phone the other's owner, with all their decks.
    if (kind === 'players' && edit.fields.mergedInto && hasPhone(find(edit.record))) return false
    const record = records.get(edit.record)
    if (edit.create) {
      if (record) return false
      // The group record too is the admin's (else a member could backdate its making and name the group).
      if (kind === 'group') return edit.signer === list.admin
      // The record's id names its maker (H10); a deck is made for its player, who may be one who uses the app only if they make it themselves.
      return makerOf(edit.record) === edit.signer && (kind !== 'decks' || mayChange(find(edit.fields.player), edit.signer))
    }
    if (!record) return false
    if (kind === 'games') {
      // After "delete for good" nothing counts on a game either.
      if (typeof record.goneAt === 'number') return false
      const byAdmin = edit.signer === list.admin
      return Object.keys(edit.fields).every(name => EDITABLE_IN_GAMES.includes(name) || (byAdmin && (ADMIN_IN_GAMES.includes(name) || (name === 'result' && decksOnly(record, edit)))))
    }
    // The group's name and the like: the admin's device only, once the group is made (Norman, 2026-12-20).
    if (kind === 'group') return edit.signer === list.admin
    // After "delete for good" nothing counts, and only the owner deletes for good.
    if (typeof record.goneAt === 'number') return false
    const owner = ownerOf(edit.record, record)
    // Only the owner deletes for good; for a record whose owner has no phone on the newest list (a removed friend's decks), only the admin (Norman, 2026-12-20).
    if ('goneAt' in edit.fields) return isOwner(owner, edit.signer) || (edit.signer === list.admin && !hasPhone(owner))
    // A deck goes only to a player one may change, as when it is made: else a deck could be pushed into someone's account by moving it.
    if (kind === 'decks' && 'player' in edit.fields && !mayChange(find(edit.fields.player), edit.signer)) return false
    return mayChange(owner, edit.signer)
  }

  const all = new Map<string, Edit>()
  for (const edit of edits) all.set(edit.id, edit)
  for (const edit of [...all.values()].sort(inOrder)) {
    const kind = kindOf(edit.record)
    if (!kind || !wellFormed(edit)) continue
    if (!kept.has(edit.id) && !mayMake(edit, kind)) continue
    const record = records.get(edit.record)
    if (!edit.create && !record) continue
    if (edit.create && record) continue
    records.set(edit.record, { ...record, ...edit.fields })
    for (const name of Object.keys(edit.fields)) last.set(`${edit.record} ${name}`, edit.id)
    if (edit.create) makers.add(edit.id)
    counted.push(edit)
  }

  return { records: Object.fromEntries([...records].sort(byName).map(([id, fields]) => [id, withDefaults(id, fields)])), counted, winners: new Set([...last.values(), ...makers]) }
}

function withDefaults(id: string, fields: Fields): Fields {
  const kind = kindOf(id)!
  const complete: Fields = { id }
  for (const [name, { empty }] of fieldsOf(kind)) if (!NOT_IN_EDITS.includes(name)) complete[name] = name in fields ? fields[name] : empty
  return complete
}

/**
 * The winners among the records that belong to a player (after merges): the player's own record and their decks. When the player's first device is added these go into `kept`
 * (a small Fresh start for that player), so that what others did for them before stays, and nothing others sign afterwards counts (review F4).
 */
export function winnersOfPlayer(result: Replayed, player: string): string[] {
  const find = (id: string) => followMerges(other => result.records[other]?.mergedInto as string | null | undefined, id)
  const mine = (record: string) => {
    const kind = kindOf(record)
    return kind === 'players' ? find(record) === player : kind === 'decks' && typeof result.records[record]?.player === 'string' && find(result.records[record].player as string) === player
  }
  return result.counted.filter(edit => result.winners.has(edit.id) && mine(edit.record)).map(edit => edit.id)
}
