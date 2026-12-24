import { toBase64Url } from './crypto/bytes'
import { giftIsFromAdmin, openGift } from './crypto/gift'
import { bodyOf } from './crypto/list'
import { roomOf } from './crypto/secret'
import { listedUsers, removedUsers } from './crypto/identity'
import { currentList, type MembersDatabase } from './db/members-database'
import { currentDoor, doorIsOpen, markSeen, openDoorRecord } from './db/members-doors'
import { phoneOf, type Phone } from './db/own-phone'
import { isForgedList, refresh, takeEditsChecked, takeList } from './db/members-store'
import { allLists, editIds, editsById, listsAbove, newestSecret, noteHeard, noteRefused, putSecret, replaceSecret, secretNumbered } from './db/members-sync'
import { takeSnapshot } from './db/snapshots'
import { clearWithoutGroup } from './db/without-group'
import { openDoor, type Door } from './sync/door'
import { connectGroup, type GroupConnection, type GroupEvents, type GroupOptions, type GroupStore } from './sync/members-connection'

/**
 * Puts the group's connection together with the database (docs/members-design.md section 4): sync/ knows nothing of storage, db/ nothing of the line, and this file
 * hands the one the functions of the other. Nothing here decides what is true: `takeList`, `takeEditsChecked` and `openGift` check everything that comes in.
 * Screens (M6) use `linkGroup` and the admin and joining functions next to this file; this phone's keys in a group come from `loadGroupPhone` / `newPhone` (`db/own-phone.ts`).
 */

/** This phone: its keys, and its id on the member list (a hash of its public keys). */
export type MemberPhone = Phone
export const memberPhone = phoneOf

/** What the connection reads and writes, from this group's database. */
export function groupStore(db: MembersDatabase, phone: MemberPhone, now: () => number = Date.now): GroupStore {
  return {
    list: () => currentList(db),
    listsAbove: rank => listsAbove(db, rank),
    async takeList(raw) {
      const list = await takeList(db, raw, now())
      // A list from another phone that is taken: this phone has met the group. One that is refused though it ranks higher: counted (`noteRefused`).
      if (list) await noteHeard(db, now())
      else await noteRefused(db, raw, now(), phone.id)
      return list
    },
    forgedList: raw => isForgedList(db, raw),
    editIds: () => editIds(db),
    editsById: ids => editsById(db, ids),
    takeEdits: raws => takeEditsChecked(db, raws, now()),
    secretNumber: async () => (await newestSecret(db))?.secret.number ?? 0,
    gift: async () => (await newestSecret(db))?.gift ?? null,
    async takeGift(raw) {
      const list = await currentList(db)
      const opened = list && await openGift(phone.keys, phone.id, bodyOf(list), raw)
      const have = await newestSecret(db)
      if (!opened) return null
      // Only a newer secret than the one held: an old gift passed on again changes nothing. The same number with another secret (a removal racing a recovery made two, review F14):
      // the one in a gift of the current list's admin wins over one that isn't, which is what a phone that took the winning list holds.
      if (have && have.secret.number === opened.secret.number && toBase64Url(have.secret.bytes) !== toBase64Url(opened.secret.bytes) && !(have.gift && await giftIsFromAdmin(bodyOf(list), have.gift))) {
        await replaceSecret(db, opened.secret, opened.gift)
        return opened.secret.number
      }
      if (have && have.secret.number >= opened.secret.number) return null
      await putSecret(db, opened.secret, opened.gift)
      return opened.secret.number
    },
  }
}

/** The open group's connection, once the app has made it (`src/nearby.svelte.ts`); the admin's functions tell it what they changed. */
export const session: { link: Link | null } = { link: null }

export interface Link {
  connection: () => GroupConnection
  /** The admin changed the list or made a new secret: tell the others. */
  refresh: () => Promise<void>
  share: (ids: string[]) => Promise<void>
  idle: () => Promise<void>
  /**
   * Waits until the lists and the gift have gone out in the room of the old secret, then moves to the room of the newest one. A phone that is given a gift
   * does this by itself (`onSecret`); the admin, who made the secret, calls it after `adminRemove`. It also opens the door to the old room (`members-doors.ts`).
   */
  moveToNewestSecret: () => Promise<void>
  leave: () => Promise<void>
}

type LinkOptions = Pick<GroupOptions, 'join' | 'protocol' | 'batchWait' | 'limits'> & { events?: Partial<GroupEvents>; now?: () => number }

/** Joins the room of this group's newest secret. Throws if there is no list or secret yet (the phone isn't in a group). */
export async function linkGroup(db: MembersDatabase, phone: MemberPhone, { events = {}, now, ...options }: LinkOptions = {}): Promise<Link> {
  const clock = now ?? Date.now
  const store = groupStore(db, phone, now)
  let connection: GroupConnection | null = null
  let number = 0
  let roomSecret = ''
  let queue: Promise<unknown> = Promise.resolve()

  // The door to the old room (docs/members-design.md section 1): at most one, kept by the record in the database, which says whether it is still to be open.
  let door: { number: number; removed: number; door: Door } | null = null
  let doorWork: Promise<unknown> = Promise.resolve()
  const inDoorQueue = <T>(work: () => Promise<T>): Promise<T> => {
    const done = doorWork.then(work)
    doorWork = done.catch(() => {})
    return done
  }
  async function stillOpen(wanted: number): Promise<boolean> {
    const [record, list] = [await currentDoor(db), await currentList(db)]
    return record?.number === wanted && list !== null && doorIsOpen(record, list, phone.id, clock())
  }
  async function syncDoor() {
    const record = await currentDoor(db)
    const [list, secret] = [await currentList(db), record && await secretNumbered(db, record.number)]
    const wanted = record && list && secret && await stillOpen(record.number) ? { number: record.number, list, secret } : null
    // Opened again also when a recovery brought a removed phone back: it gets the gift now, not the word that it was removed.
    if (door && (door.number !== wanted?.number || door.removed !== wanted.list.removed.length)) {
      const closing = door
      door = null
      await closing.door.leave()
    }
    if (!wanted || door) return
    door = {
      number: wanted.number,
      removed: wanted.list.removed.length,
      door: await openDoor({
        keys: phone.keys, room: await roomOf(wanted.list.suite, wanted.secret, wanted.list.group), listed: await listedUsers(wanted.list),
        removed: await removedUsers(wanted.list), lists: () => allLists(db), secretNumber: store.secretNumber, gift: store.gift, join: options.join, protocol: options.protocol, limits: options.limits,
        isOpen: async () => {
          const open = await stillOpen(wanted.number)
          if (!open) void inDoorQueue(syncDoor).catch(() => {})
          return open
        },
      }),
    }
  }

  // The weekly snapshot (docs/members-design.md section 5): checked when the link starts and whenever the data changes; `takeSnapshot` does nothing until the newest is a week old.
  let snapshotting: Promise<unknown> | null = null
  const snapshot = () => (snapshotting ??= takeSnapshot(db, clock()).finally(() => (snapshotting = null)))

  const noop = () => {}
  // An app that was just updated may count an edit that the one before stored and left out (a game's decks, 2026-12-24).
  await refresh(db, clock()).catch(noop)
  const open = async () => {
    const [list, have] = [await currentList(db), await newestSecret(db)]
    if (!list || !have) throw new RangeError('This phone has no group yet')
    const room = number = have.secret.number
    roomSecret = toBase64Url(have.secret.bytes)
    connection = await connectGroup({
      keys: phone.keys, room: await roomOf(list.suite, have.secret, list.group), store, ...options,
      events: {
        onProblem: events.onProblem ?? noop, onChanged: () => (events.onChanged?.(), void snapshot()), onRemoved: () => {
          events.onRemoved?.()
          void inDoorQueue(syncDoor).catch(() => {})
        },
        // Whoever is seen in this (new) room is not away.
        onOnline: phones => {
          events.onOnline?.(phones)
          // Whoever is in this room holds the group. Before `noteHeard`, whose write has the admin panel read again.
          clearWithoutGroup(list.group, phones)
          if (phones.some(id => id !== phone.id)) void noteHeard(db, clock()).catch(noop)
          void inDoorQueue(async () => {
            await markSeen(db, phones.filter(id => id !== phone.id), room)
            await syncDoor()
          }).catch(() => {})
        },
        onUnreachable: events.onUnreachable,
        onSecret: secret => {
          events.onSecret?.(secret)
          void link.moveToNewestSecret()
        },
      },
    })
    await inDoorQueue(syncDoor)
  }
  await open()
  void snapshot()

  const link: Link = {
    connection: () => connection!,
    refresh: () => connection!.refresh(),
    share: ids => connection!.share(ids),
    idle: async () => {
      await queue
      await snapshotting
      await connection!.idle()
      await doorWork
      await door?.door.idle()
    },
    moveToNewestSecret: () => {
      const moved = queue.then(async () => {
        await connection!.refresh()
        await connection!.idle()
        const newest = await newestSecret(db)
        if (newest?.secret.number === number && toBase64Url(newest.secret.bytes) === roomSecret) return
        const left = number
        await connection!.leave()
        // The record first: whoever is seen in the new room from now on counts. (Not for a replaced secret of the same number: there is no old room to keep a door to.)
        if (newest?.secret.number !== left) await inDoorQueue(() => openDoorRecord(db, left, clock()))
        await open()
      })
      queue = moved.catch(() => {})
      return moved
    },
    leave: async () => {
      await inDoorQueue(async () => {
        const closing = door
        door = null
        await closing?.door.leave()
      })
      await connection!.leave()
    },
  }
  return link
}
