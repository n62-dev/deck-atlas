import { mergeFinder } from './core/merged-into'
import { makeGift } from './crypto/gift'
import { addPhone, bodyOf, nextList, serverPlayer, wireKeys, type AdminPasskey, type ListPhone, type MemberList, type PhoneKind } from './crypto/list'
import { provePossession, signList, type PasskeySigner } from './crypto/list-accept'
import { newGroupSecret } from './crypto/secret'
import { DEVICE_STOPPED, NOT_DELIVERED, REMOVAL_LEFT, takeFrom, underAdminLock } from './db/admin-lock'
import { freshStart, keptForNewDevice, type FreshStartOptions } from './db/fresh-start'
import { currentList, type MembersDatabase } from './db/members-database'
import { listsAbove, newestSecret, putSecret } from './db/members-sync'
import { clearWithoutGroup, markWithoutGroup } from './db/without-group'
import type { Link, MemberPhone } from './members-link'
import { joinAsAdmin, type Candidate, type Intro, type JoinOptions } from './sync/joining-room'
import { kindOf, note } from './sync/log'

/**
 * What the admin's device does that needs the list signed or the secret handed on (docs/members-design.md section 4). Each takes the passkey as a function (it
 * asks for the lock: `navigator.credentials.get`), so screens and tests supply their own. The admin's phone key signs with it: `signList` refuses what another phone makes.
 */

/**
 * Removing devices: a Fresh start of today's data without them (so their games and decks stay), signed and taken, then a new secret with the next number sealed for every phone left and the recovery key.
 * Every list change here runs alone and from the list it started from (`underAdminLock`, review F5).
 */
export async function adminRemove(db: MembersDatabase, phone: MemberPhone, ids: string[], passkey: PasskeySigner | null, now = Date.now()): Promise<MemberList | null> {
  return underAdminLock(db, async from => {
    const start = await freshStart(db, { remove: ids }, now)
    if (!start) return null
    const list = await takeFrom(db, from, await signList(start.body, phone.keys, passkey), now)
    clearWithoutGroup(list.group, ids)
    await makeNextSecret(db, phone, list, now)
    return list
  })
}

/**
 * The next group secret (number + 1), sealed for every phone of `list` and the recovery key, and kept. After a removal; and again by `settleAdmin` if the app stopped between
 * the list and this (review F11): a removal without a new secret leaves the removed phone in the room.
 */
export async function makeNextSecret(db: MembersDatabase, phone: MemberPhone, list: MemberList, now = Date.now()): Promise<void> {
  const secret = newGroupSecret(((await newestSecret(db))?.secret.number ?? 0) + 1)
  const gift = await makeGift({ keys: phone.keys, list: bodyOf(list), secret, to: list.phones.map(({ id }) => id), forRecovery: true })
  await putSecret(db, secret, gift, now)
}

/** Signs a list change that was built from `from` and takes it in; the passkeys that count are the list's now, never the new one's. Throws if the list changed meanwhile or was not taken. */
async function signAndTake(db: MembersDatabase, from: MemberList, phone: MemberPhone, body: Parameters<typeof signList>[0], passkey: PasskeySigner | null, now: number): Promise<MemberList> {
  return takeFrom(db, from, await signList(body, phone.keys, passkey), now)
}

/**
 * Changes the admin's passkeys (docs/members-design.md section 1): adding the first needs the phone's signature alone, removing needs one of those listed, the last too. The
 * signer is for the list the phone holds. At most two, and names that differ (`readList` refuses the others); the screens keep to that and this throws if not. A passkey that
 * is new has to answer the new list's challenge too (`prove`, asks that key; review F13) before it is listed.
 */
export async function adminSetPasskeys(db: MembersDatabase, phone: MemberPhone, passkeys: AdminPasskey[], passkey: PasskeySigner | null, now = Date.now(), prove?: (key: AdminPasskey) => PasskeySigner): Promise<MemberList> {
  return underAdminLock(db, async list => {
    const body = nextList(bodyOf(list), { admin: { ...list.admin, passkeys } })
    await provePossession(passkeys.filter(({ key }) => !list.admin.passkeys.some(listed => listed.key === key)), prove, body)
    return signAndTake(db, list, phone, body, passkey, now)
  })
}

/** A Fresh start from today's data or a snapshot (no phone removed; that is `adminRemove`), signed and taken. Null if there is nothing to start from. */
export async function adminFreshStart(db: MembersDatabase, phone: MemberPhone, options: Omit<FreshStartOptions, 'remove'>, passkey: PasskeySigner | null, now = Date.now()): Promise<MemberList | null> {
  return underAdminLock(db, async from => {
    const start = await freshStart(db, options, now)
    return start && signAndTake(db, from, phone, start.body, passkey, now)
  })
}

/** Who the admin says a new device belongs to (the admin types or picks; the new device types nothing). A server has no player. */
export interface Pick {
  player: string
  name: string
  kind: PhoneKind
  label: string
  /** An earlier device of the same player that gets a label in the same list: "when a second device is added, both get labelled" (Norman, 2026-12-20). */
  relabel?: { id: string; label: string }
  /** Old devices of the same player to remove in the same step ("Remove the old device"): after the new one is added, the normal removal runs (a Fresh start of today without them, a new secret). Devices only, listed, not this phone, not the new one. */
  remove?: string[]
}

/** `new`: not on the list; `listed`: on it (it was away, or lost the secret); `removed`: it was removed, and has to join with new keys. */
export type Status = 'new' | 'listed' | 'removed'

export interface AdminJoining {
  /** The device in the room, its keys checked and its nonce revealed (a removed device comes at once), with its check code, whether to compare it, and what the list says about it. */
  candidate: Promise<Candidate & { status: Status }>
  /** The two people said the check codes match: sends the new device the group's name and the admin's (once). Done by itself when there is nothing to compare. */
  introduce: () => Promise<void>
  /** The device's user confirmed (it can only after `introduce`). */
  went: Promise<unknown>
  /** The device's person stopped: the check codes differ, or its nonce was not the one it committed to. */
  stopped: Promise<void>
  /** The room's time is up before the add: nothing is signed any more. Not the device's doing. */
  expired: Promise<void>
  /** The device runs another protocol version: it is not gone on with. Which of the two is the older one: this device or the other. */
  outdated: Promise<'this' | 'other'>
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

  /** The list that has the new device, once it was signed and taken, and the secret to seal for it: asking again only sends the welcome again if that failed. */
  let added: { list: MemberList; have: NonNullable<Awaited<ReturnType<typeof newestSecret>>>; pick: { player: string; kind: PhoneKind } } | null = null
  let delivered = false
  /** The old devices are off the list (the removal went through): asking again only moves to the new secret, for the ids are no longer there to check. */
  let removal: { list: MemberList | null } | null = null
  /** The new device stopped (or the room's time is up): nothing is signed for it any more. A mere leave is not this: it may come back. */
  let gone = false
  void Promise.race([side.stopped, side.expired]).then(() => (gone = true))
  return {
    candidate, introduce: side.introduce, went: side.went, stopped: side.stopped, expired: side.expired, outdated: side.outdated, stop: side.stop, close: side.close,
    async add({ player, name, kind, label, relabel, remove }, passkey) {
      // Asked again after the welcome or the removal failed: the device is in already (signed once), only what is left is done (re-review N11). For the same pick: the device is
      // listed for that player, so another one would remove the old device of someone else (bug hunt J3).
      if (added && (added.pick.player !== player || added.pick.kind !== kind)) throw new RangeError('The device was added for another player')
      if (!added && gone) throw new Error(DEVICE_STOPPED)
      const found = await who('new')
      // Checked first: nothing is added if the removal can't follow. Again on every call, for the removal that is left.
      if (remove?.length && !removal) {
        const list = await currentList(db)
        const find = mergeFinder((await db.records.where('kind').equals('players').toArray()).map(({ id, mergedInto }) => ({ id, mergedInto: (mergedInto as string | null) ?? null })))
        // Devices of the picked player only (after merges), so a late or wrong pick on the screen can't remove another player's device (re-review N3).
        const bad = remove.find(id => id === phone.id || id === found.id || kind === 'server' || !list?.phones.some(listed => listed.id === id && listed.kind === 'device' && find(listed.player) === find(player)))
        if (bad !== undefined) throw new RangeError('Only another device of the player can be removed here')
      }
      if (!added) {
        const { taken, have } = await underAdminLock(db, async list => {
          const have = await newestSecret(db)
          if (!have) throw new RangeError('This phone is not the admin of a group yet')
          const entry: ListPhone = { id: found.id, keys: wireKeys(found.keys), player: kind === 'server' ? serverPlayer(found.id) : player, name, kind, label, added: now() }
          // The player's first device locks their records: the current winners are kept, so that what others sign about them later counts only if it is kept too (review F4).
          const body = addPhone(bodyOf(list), entry, kind === 'server' ? [] : await keptForNewDevice(db, player, now()))
          const relabelled = relabel ? { ...body, phones: body.phones.map(listed => (listed.id === relabel.id ? { ...listed, label: relabel.label } : listed)) } : body
          const signed = await signList(relabelled, phone.keys, passkey)
          // The passkey may take a while: not taken if the device stopped meanwhile.
          if (gone) throw new Error(DEVICE_STOPPED)
          // Before the list, so that it is marked also if this app is closed right after.
          markWithoutGroup(list.group, found.id)
          return { taken: await takeFrom(db, list, signed, now()), have }
        })
        added = { list: taken, have, pick: { player, kind } }
      }
      if (!delivered) {
        const gift = await makeGift({ keys: phone.keys, list: bodyOf(added.list), secret: added.have.secret, to: [found.id] })
        // Before the welcome, and not waited for: the group's own room then knows the device, and shows it there even if its word that it got the group is lost.
        const told = link?.refresh().catch(error => note('send failed', kindOf(error)))
        const isIn = () => link?.connection().online().includes(found.id) === true
        if (!isIn()) await side.welcome({ lists: [added.list], gift }).catch(error => {
          note('send failed', kindOf(error))
          if (!isIn()) throw new Error(NOT_DELIVERED)
        })
        delivered = true
        clearWithoutGroup(added.list.group, [found.id])
        await told
      }
      // The old device goes after the new one is in, so that the player is never without one if this fails: the normal removal, which also makes the new secret (sealed for the new device too).
      if (remove?.length) {
        removal ??= { list: await adminRemove(db, phone, remove, passkey, now()).catch(() => { throw new Error(REMOVAL_LEFT) }) }
        await link?.moveToNewestSecret()
        return removal.list ?? added.list
      }
      return added.list
    },
    async catchUp() {
      const found = await who('listed')
      const [{ rank }, list, have] = [await side.went, await currentList(db), await newestSecret(db)]
      if (!list || !have) throw new RangeError('This phone is not the admin of a group yet')
      const lists = await listsAbove(db, rank)
      const gift = await makeGift({ keys: phone.keys, list: bodyOf(list), secret: have.secret, to: [found.id] })
      await side.welcome({ lists: lists.length > 0 ? lists : [list], gift })
      clearWithoutGroup(list.group, [found.id])
    },
  }
}

