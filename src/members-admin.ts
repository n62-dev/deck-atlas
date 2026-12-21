import { makeGift } from './crypto/gift'
import { addPhone, bodyOf, nextList, serverPlayer, wireKeys, type AdminPasskey, type ListPhone, type MemberList, type PhoneKind } from './crypto/list'
import { signList, type PasskeySigner } from './crypto/list-accept'
import { newGroupSecret } from './crypto/secret'
import { freshStart, type FreshStartOptions } from './db/fresh-start'
import { currentList, type MembersDatabase } from './db/members-database'
import { takeList } from './db/members-store'
import { listsAbove, newestSecret, putSecret } from './db/members-sync'
import type { Link, MemberPhone } from './members-link'
import { joinAsAdmin, type Candidate, type Intro, type JoinOptions } from './sync/joining-room'

/**
 * What the admin's device does that needs the list signed or the secret handed on (docs/members-design.md section 4). Each takes the passkey as a function (it
 * asks for the lock: `navigator.credentials.get`), so screens and tests supply their own. The admin's phone key signs with it: `signList` refuses what another phone makes.
 */

/** Removing devices: a Fresh start of today's data without them (so their games and decks stay), signed and taken, then a new secret with the next number sealed for every phone left and the recovery key. */
export async function adminRemove(db: MembersDatabase, phone: MemberPhone, ids: string[], passkey: PasskeySigner | null, now = Date.now()): Promise<MemberList | null> {
  const start = await freshStart(db, { remove: ids }, now)
  if (!start) return null
  const list = await takeList(db, await signList(start.body, phone.keys, passkey), now)
  if (!list) return null
  const secret = newGroupSecret(((await newestSecret(db))?.secret.number ?? 0) + 1)
  const gift = await makeGift({ keys: phone.keys, list: bodyOf(list), secret, to: list.phones.map(({ id }) => id), forRecovery: true })
  await putSecret(db, secret, gift)
  return list
}

/** Signs a list change and takes it in; the passkeys that count are the list's now, never the new one's. Throws if the list was not taken. */
async function signAndTake(db: MembersDatabase, phone: MemberPhone, body: Parameters<typeof signList>[0], passkey: PasskeySigner | null, now: number): Promise<MemberList> {
  const list = await takeList(db, await signList(body, phone.keys, passkey), now)
  if (!list) throw new RangeError('The list was not taken')
  return list
}

/**
 * Changes the admin's passkeys (docs/members-design.md section 1): adding the first needs the phone's signature alone, removing needs one of those listed, the last too. The
 * signer is for the list the phone holds. At most two, and names that differ (`readList` refuses the others); the screens keep to that and this throws if not.
 */
export async function adminSetPasskeys(db: MembersDatabase, phone: MemberPhone, passkeys: AdminPasskey[], passkey: PasskeySigner | null, now = Date.now()): Promise<MemberList> {
  const list = await currentList(db)
  if (!list) throw new RangeError('This phone is not the admin of a group yet')
  return signAndTake(db, phone, nextList(bodyOf(list), { admin: { ...list.admin, passkeys } }), passkey, now)
}

/** Waiting edits (those of a removed device that the admin did not have): all of them kept, or all dropped, as a list change that asks for the passkey if there is one. */
export async function adminSettleEdits(db: MembersDatabase, phone: MemberPhone, ids: string[], keep: boolean, passkey: PasskeySigner | null, now = Date.now()): Promise<MemberList> {
  const list = await currentList(db)
  if (!list) throw new RangeError('This phone is not the admin of a group yet')
  return signAndTake(db, phone, nextList(bodyOf(list), keep ? { kept: [...list.kept, ...ids] } : { dropped: [...list.dropped, ...ids] }), passkey, now)
}

/** A Fresh start from today's data or a snapshot (no phone removed; that is `adminRemove`), signed and taken. Null if there is nothing to start from. */
export async function adminFreshStart(db: MembersDatabase, phone: MemberPhone, options: Omit<FreshStartOptions, 'remove'>, passkey: PasskeySigner | null, now = Date.now()): Promise<MemberList | null> {
  const start = await freshStart(db, options, now)
  return start && signAndTake(db, phone, start.body, passkey, now)
}

/** Who the admin says a new device belongs to (the admin types or picks; the new device types nothing). A server has no player. */
export interface Pick {
  player: string
  name: string
  kind: PhoneKind
  label: string
  /** An earlier device of the same player that gets a label in the same list: "when a second device is added, both get labelled" (Norman, 2026-12-20). */
  relabel?: { id: string; label: string }
}

/** `new`: not on the list; `listed`: on it (it was away, or lost the secret); `removed`: it was removed, and has to join with new keys. */
export type Status = 'new' | 'listed' | 'removed'

export interface AdminJoining {
  /** The device in the room, its keys checked, with its check code and what the list says about it. */
  candidate: Promise<Candidate & { status: Status }>
  /** The device's user confirmed. */
  went: Promise<unknown>
  /** The device's person stopped: the check codes differ. */
  stopped: Promise<void>
  /** Stops here (the check codes differ): the device is told, and the room is left. */
  stop: () => Promise<void>
  /** For a `new` device: adds it to the list (the admin's passkey, or null in a group that has none), takes the list, and sends it the list and the secret sealed for it. */
  add: (pick: Pick, passkey: PasskeySigner | null) => Promise<MemberList>
  /** For a `listed` device that was away: sends the lists it lacks, in order, and the newest secret sealed for it. No passkey: the list doesn't change. */
  catchUp: () => Promise<void>
  close: () => Promise<void>
}

export async function startAdminJoining(db: MembersDatabase, phone: MemberPhone, link: Link | null, options: JoinOptions & { intro: Intro }, now = () => Date.now()): Promise<AdminJoining> {
  const statusOf = async (id: string): Promise<Status> => {
    const list = await currentList(db)
    return list?.removed.some(gone => gone.id === id) ? 'removed' : list?.phones.some(listed => listed.id === id) ? 'listed' : 'new'
  }
  // A removed device is told it is refused, and gets nothing of the group.
  const side = await joinAsAdmin({ ...options, refuses: async id => (await statusOf(id)) === 'removed' })
  const candidate = side.candidate.then(async found => ({ ...found, status: await statusOf(found.id) }))
  const who = async (wanted: Status) => {
    const found = await candidate
    if (found.status !== wanted) throw new RangeError(`This device is ${found.status}, not ${wanted}`)
    return found
  }

  return {
    candidate, went: side.went, stopped: side.stopped, stop: side.stop, close: side.close,
    async add({ player, name, kind, label, relabel }, passkey) {
      const found = await who('new')
      const [list, have] = [await currentList(db), await newestSecret(db)]
      if (!list || !have) throw new RangeError('This phone is not the admin of a group yet')
      const entry: ListPhone = { id: found.id, keys: wireKeys(found.keys), player: kind === 'server' ? serverPlayer(found.id) : player, name, kind, label, added: now() }
      const added = addPhone(bodyOf(list), entry)
      const body = relabel ? { ...added, phones: added.phones.map(listed => (listed.id === relabel.id ? { ...listed, label: relabel.label } : listed)) } : added
      const taken = await takeList(db, await signList(body, phone.keys, passkey), now())
      if (!taken) throw new RangeError('The list was not taken')
      const gift = await makeGift({ keys: phone.keys, list: bodyOf(taken), secret: have.secret, to: [found.id] })
      await side.welcome({ lists: [taken], gift })
      await link?.refresh()
      return taken
    },
    async catchUp() {
      const found = await who('listed')
      const [{ rank }, list, have] = [await side.went, await currentList(db), await newestSecret(db)]
      if (!list || !have) throw new RangeError('This phone is not the admin of a group yet')
      const lists = await listsAbove(db, rank)
      const gift = await makeGift({ keys: phone.keys, list: bodyOf(list), secret: have.secret, to: [found.id] })
      await side.welcome({ lists: lists.length > 0 ? lists : [list], gift })
    },
  }
}

