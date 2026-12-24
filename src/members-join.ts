import { openWelcome, type PairCode, type Welcome } from './crypto/joining'
import { membersDatabaseName, MembersDatabase, currentList } from './db/members-database'
import { firstList, takeList } from './db/members-store'
import { ownRank, putSecret } from './db/members-sync'
import { groupStore, type MemberPhone } from './members-link'
import { joinAsNew, type Intro, type JoinOptions } from './sync/joining-room'
import { kindOf, note } from './sync/log'

/**
 * A device that scans in (docs/members-design.md section 4): either a new one, which gets the list and the secret, or one that is already listed and was away during a
 * removal, which gets the lists it lacks and the newest secret. Both by the same two scans; the admin's device tells the room which it is (`startAdminJoining`).
 * The device types nothing: the admin picks its player, name, kind and label.
 */

export interface Joined {
  /** The group's database, with its list and secret now. Start the connection with `linkGroup`. */
  db: MembersDatabase
  group: string
  /** True for a device that was listed already: it only caught up. */
  caughtUp: boolean
  /** The number of the secret it got, or null if it already had the newest. */
  secret: number | null
}

export interface Joining {
  /** The check code of both codes and both nonces, once the admin's device has answered. */
  check: Promise<string>
  /** Either side got the other's code as text: the check codes are compared, and `intro` comes only once the admin's person said they match. */
  compare: Promise<boolean>
  /** The group and the admin, to show before the user goes on. Nothing of the members' names. */
  intro: Promise<Intro>
  /** The admin's device refused this device: it was removed from the group and has to join with new keys. `intro` doesn't come then. */
  refused: Promise<void>
  /** The admin's person stopped (the check codes differ): nothing will come. */
  stopped: Promise<void>
  /** The joining's time is up before the group came: nothing will come. */
  expired: Promise<void>
  /** The admin's device runs another protocol version: nothing will come. Which of the two is the older one: this device or the other. */
  outdated: Promise<'this' | 'other'>
  /** Stops here (the check codes differ): the admin is told, and the room is left. */
  stop: () => Promise<void>
  /** The user confirmed ("Join Friday table"). */
  confirm: () => Promise<void>
  /** null if the welcome wasn't the one this device scanned for (not the scanned admin's, not for this device, or damaged), or none came in time, or `giveUp` was called. */
  done: Promise<Joined | null>
  /** The user cancelled: stops waiting for the welcome, so `done` resolves null at once. */
  giveUp: () => void
  close: () => Promise<void>
}

export async function startJoining(phone: MemberPhone, options: Omit<JoinOptions, 'keys'>, openDb = (group: string) => new MembersDatabase(membersDatabaseName(group))): Promise<Joining> {
  const side = await joinAsNew({ ...options, keys: phone.keys, confirms: true })
  let opened: { db: MembersDatabase; group: string } | null = null
  const database = async () => opened ??= { group: (await side.intro).group, db: openDb((await side.intro).group) }
  const scanned: PairCode = options.scanned

  const refuse = (why: string): null => (note('joining', `welcome refused: ${why}`), null)
  const take = async (welcome: Welcome): Promise<Joined | null> => {
    const { db, group } = await database()
    if (!(await currentList(db))) {
      const joined = await openWelcome(phone.keys, phone.id, scanned, welcome)
      if (!joined) return refuse('open')
      if (joined.list.group !== group) return refuse('group')
      if (!(await firstList(db, joined.list))) return refuse('firstList')
      try {
        await putSecret(db, joined.secret, joined.gift)
      } catch (error) {
        note('joining', `welcome refused: putSecret ${kindOf(error)}`)
        throw error
      }
      note('joining', 'welcome opened, joined')
      return { db, group, caughtUp: false, secret: joined.secret.number }
    }
    for (const raw of welcome.lists) await takeList(db, raw)
    const list = await currentList(db)
    const taken = await groupStore(db, phone).takeGift(welcome.gift)
    if (!list?.phones.some(listed => listed.id === phone.id)) return refuse('not listed')
    note('joining', 'welcome opened, caught up')
    return { db, group, caughtUp: true, secret: taken }
  }
  const done = side.welcome.then(async welcome => {
    if (!welcome) return null
    const joined = await take(welcome).catch(async (error: unknown) => {
      await side.stop()
      throw error
    })
    // The admin's side counts this device as added only once it says so; a welcome that was no good ends its wait too.
    await (joined ? side.got() : side.stop())
    return joined
  }).finally(() => void side.close())

  return {
    check: side.check,
    compare: side.compare,
    intro: side.intro,
    refused: side.refused,
    stopped: side.stopped,
    expired: side.expired,
    outdated: side.outdated,
    stop: side.stop,
    confirm: async () => side.go(await ownRank((await database()).db)),
    done, giveUp: side.giveUp, close: side.close,
  }
}
