import { phoneId, publicKeysOf, type PhoneKeys, type PublicKeys } from './crypto/keys'
import { openGift } from './crypto/gift'
import { bodyOf } from './crypto/list'
import { roomOf } from './crypto/secret'
import { currentList, type MembersDatabase } from './db/members-database'
import { takeEditsChecked, takeList } from './db/members-store'
import { editIds, editsById, listsAbove, newestSecret, putSecret } from './db/members-sync'
import { connectGroup, type GroupConnection, type GroupEvents, type GroupOptions, type GroupStore } from './sync/members-connection'

/**
 * Puts the group's connection together with the database (docs/members-design.md section 4): sync/ knows nothing of storage, db/ nothing of the line, and this file
 * hands the one the functions of the other. Nothing here decides what is true: `takeList`, `takeEditsChecked` and `openGift` check everything that comes in.
 * Screens (M6) use `linkGroup` and the admin and joining functions next to this file; this phone's keys come from `loadPhoneKeys` / `makePhoneKeys`.
 */

export interface MemberPhone {
  keys: PhoneKeys
  publicKeys: PublicKeys
  /** The phone's id on the member list: a hash of its public keys. */
  id: string
}

export async function memberPhone(keys: PhoneKeys): Promise<MemberPhone> {
  const publicKeys = await publicKeysOf(keys)
  return { keys, publicKeys, id: await phoneId(publicKeys) }
}

/** What the connection reads and writes, from this group's database. */
export function groupStore(db: MembersDatabase, phone: MemberPhone, now: () => number = Date.now): GroupStore {
  return {
    list: () => currentList(db),
    listsAbove: rank => listsAbove(db, rank),
    takeList: raw => takeList(db, raw, now()),
    editIds: () => editIds(db),
    editsById: ids => editsById(db, ids),
    takeEdits: raws => takeEditsChecked(db, raws, now()),
    secretNumber: async () => (await newestSecret(db))?.secret.number ?? 0,
    gift: async () => (await newestSecret(db))?.gift ?? null,
    async takeGift(raw) {
      const list = await currentList(db)
      const opened = list && await openGift(phone.keys, phone.id, bodyOf(list), raw)
      const have = await newestSecret(db)
      // Only a newer secret than the one held: an old gift passed on again changes nothing.
      if (!opened || (have && have.secret.number >= opened.secret.number)) return null
      await putSecret(db, opened.secret, opened.gift)
      return opened.secret.number
    },
  }
}

export interface Link {
  connection: () => GroupConnection
  /** The admin changed the list or made a new secret: tell the others. */
  refresh: () => Promise<void>
  share: (ids: string[]) => Promise<void>
  idle: () => Promise<void>
  /**
   * Waits until the lists and the gift have gone out in the room of the old secret, then moves to the room of the newest one. A phone that is given a gift
   * does this by itself (`onSecret`); the admin, who made the secret, calls it after `adminRemove`.
   */
  moveToNewestSecret: () => Promise<void>
  leave: () => Promise<void>
}

type LinkOptions = Pick<GroupOptions, 'join' | 'batchWait' | 'limits'> & { events?: Partial<GroupEvents>; now?: () => number }

/** Joins the room of this group's newest secret. Throws if there is no list or secret yet (the phone isn't in a group). */
export async function linkGroup(db: MembersDatabase, phone: MemberPhone, { events = {}, now, ...options }: LinkOptions = {}): Promise<Link> {
  const store = groupStore(db, phone, now)
  let connection: GroupConnection | null = null
  let number = 0
  let queue: Promise<unknown> = Promise.resolve()

  const noop = () => {}
  const open = async () => {
    const [list, have] = [await currentList(db), await newestSecret(db)]
    if (!list || !have) throw new RangeError('This phone has no group yet')
    number = have.secret.number
    connection = await connectGroup({
      keys: phone.keys, room: await roomOf(list.suite, have.secret, list.group), store, ...options,
      events: {
        onProblem: events.onProblem ?? noop, onChanged: events.onChanged ?? noop, onOnline: events.onOnline ?? noop, onRemoved: events.onRemoved ?? noop,
        onSecret: secret => {
          events.onSecret?.(secret)
          void link.moveToNewestSecret()
        },
      },
    })
  }
  await open()

  const link: Link = {
    connection: () => connection!,
    refresh: () => connection!.refresh(),
    share: ids => connection!.share(ids),
    idle: () => connection!.idle(),
    moveToNewestSecret: () => {
      const moved = queue.then(async () => {
        await connection!.refresh()
        await connection!.idle()
        if ((await newestSecret(db))?.secret.number === number) return
        await connection!.leave()
        await open()
      })
      queue = moved.catch(() => {})
      return moved
    },
    leave: () => connection!.leave(),
  }
  return link
}
