import { listed, mergeFinder } from '../core/merged-into'
import { forgetAdminWelcome } from './admin-welcome'
import { GROUP_ID, type PlayerRecord } from '../core/records'
import type { Database } from './database'
import { edit } from './edit'
import { REFUSALS } from './members-sync'
import { clearLastTable, clearRunningGame } from './running-game'
import { forgetCopy } from './table-copy'
import { forgetWithoutGroup } from './without-group'

/** Which group this phone is in, and whose phone it is. See "Group" in docs/data-and-sync.md and section 3 of docs/members-design.md. */

export interface Group {
  /** The group's id, which names its database. */
  id: string
  /** The group's name; null until its data has arrived on a phone that joined. */
  name: string | null
  /** Whose phone it is, also after they were merged into another player; null if this phone isn't on the list. */
  me: PlayerRecord | null
  /** Everyone to choose from, by name. */
  players: PlayerRecord[]
  /** This phone is the admin's: the group's name, adding and removing devices are for it alone. */
  admin: boolean
  /** This phone is not on the list any more: its data is hidden and it can join again or leave. */
  removed: boolean
  /** This phone holds no keys for the group (a crash while leaving or joining): it is not on the list for that reason, which is not a removal. It can join again. */
  lostKeys: boolean
  /** This phone is on the list but keeps refusing the group's newer lists (an older authority took it over while it was away): it offers to join again (review F6). */
  outOfStep: boolean
}

/** The group for the screens; null while this phone is in none. */
export async function readGroup(db: Database): Promise<Group | null> {
  const list = (await db.list.get('current'))?.list
  if (!list) return null
  const [phone, all] = [await db.thisPhone(), await db.players.toArray()]
  const [own, refused] = [await db.getOwn(), (await db.list.get('current'))?.refused ?? 0]
  const me = own?.me ? mergeFinder(all)(own.me) : null
  return {
    id: list.group,
    name: await readGroupName(db),
    me: all.find(player => player.id === me) ?? null,
    players: listed(all).sort((a, b) => a.name.localeCompare(b.name)),
    admin: list.admin.phone === phone?.id,
    removed: !list.phones.some(({ id }) => id === phone?.id),
    lostKeys: !phone,
    outOfStep: refused >= REFUSALS && list.phones.some(({ id }) => id === phone?.id),
  }
}

/** Whether this is the admin's device. */
export async function isAdmin(db: Database): Promise<boolean> {
  return (await db.list.get('current'))?.list.admin.phone === (await db.thisPhone())?.id
}

/** The group's name, for home and Settings; null in no group, or until the group's data has arrived. */
export async function readGroupName(db: Database): Promise<string | null> {
  return (await db.group.get(GROUP_ID))?.name ?? null
}

/** The admin's device renames the group; the others' edits don't count (the replay), so `edit` refuses them. */
export async function renameGroup(db: Database, name: string): Promise<void> {
  await edit(db, GROUP_ID, { name })
}

/**
 * Removes the group's data from this phone: every table, with the running game and the last table, which point at its players and decks.
 * Other phones keep theirs. Settings offers it only while no game runs.
 */
export async function leaveGroup(db: Database, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage): Promise<void> {
  const group = (await db.list.get('current'))?.list.group
  await forgetCopy(db.name)
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
  })
  clearRunningGame(storage, db.name)
  clearLastTable(storage, db.name)
  if (!group) return
  forgetAdminWelcome(group, storage)
  forgetWithoutGroup(group, storage)
}

/** Whether this phone holds any of the group's decks or games, which leaving would delete. */
export async function holdsDecksOrGames(db: Database): Promise<boolean> {
  return (await db.decks.count()) + (await db.games.count()) > 0
}
