import { Dexie } from 'dexie'
import { Database, FIRST_GROUP, isGroupDatabase, OPEN_GROUP_KEY } from './database'
import { leaveGroup, readGroup } from './group'

/**
 * Several groups on one phone (et-28, docs/groups-design.md): a database per group, the first group's `deck-atlas` as it always was, another's
 * `deck-atlas-<group id>`. The list of groups is the list of those databases that hold a group, read from the browser, so there is no second
 * list to keep right. Which one is open is kept in `localStorage`; the app opens it at its start (`db`), and switching starts the app anew.
 */

/** A group on this phone, for the list in Settings. */
export interface PhoneGroup {
  /** Its database's name. */
  database: string
  key: string
  /** null until its data has arrived on a phone that joined. */
  name: string | null
  /** Your alias in it; null until one is picked. */
  alias: string | null
  /** Whether it is the open group. */
  open: boolean
}

/** Every group on this phone, by name; one without a name yet (joined, its data not here yet) at the end. */
export async function listGroups(open: Database): Promise<PhoneGroup[]> {
  const groups: PhoneGroup[] = []
  for (const database of (await Dexie.getDatabaseNames()).filter(isGroupDatabase)) {
    const other = database === open.name ? open : new Database(database)
    try {
      const group = await readGroup(other)
      if (group) groups.push({ database, key: group.own.key, name: group.name, alias: group.me?.name ?? null, open: other === open })
    } finally {
      if (other !== open) other.close()
    }
  }
  return groups.sort((a, b) => (a.name === null) !== (b.name === null) ? (a.name === null ? 1 : -1) : (a.name ?? '').localeCompare(b.name ?? ''))
}

/** Opens this group at the app's next start. */
export function chooseGroup(database: string, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(OPEN_GROUP_KEY, database)
  } catch {
    // As with the preferences: without storage the first group opens.
  }
}

/**
 * Where a group's key belongs: the group this phone has already (same key, so the same group id), or the database to join or start it in.
 * That is the open one (`here`) while it holds no group, as on a phone in none; otherwise one of its own, by the group's id.
 */
export async function placeFor(open: Database, key: string, groupId: string): Promise<{ have: PhoneGroup } | { database: string; here: boolean }> {
  const have = (await listGroups(open)).find(group => group.key === key)
  if (have) return { have }
  return (await open.getOwn()) ? { database: `${FIRST_GROUP}-${groupId}`, here: false } : { database: open.name, here: true }
}

/** Joins or starts a group in that database (`fill`, with `joinGroup` or `startGroup`); the open one, or another that is closed again. */
export async function addGroup(open: Database, database: string, fill: (into: Database) => Promise<void>): Promise<void> {
  const into = database === open.name ? open : new Database(database)
  try {
    await fill(into)
  } finally {
    if (into !== open) into.close()
  }
}

/**
 * At the app's start: whether the open group is gone (left in another window, or storage cleared), while the phone has others. Then the first
 * of those is chosen, the empty database goes unless it is the first group's, and the app must start anew.
 */
export async function settleOpenGroup(open: Database, storage: Pick<Storage, 'setItem'> = localStorage): Promise<boolean> {
  if (await open.getOwn()) return false
  const [first] = await listGroups(open)
  if (!first) return false
  chooseGroup(first.database, storage)
  if (open.name !== FIRST_GROUP) await open.delete()
  return true
}

/**
 * Leaves the open group: its database goes, with its running game and last table. Another group opens at the app's next start, or none.
 * Settings offers it only while no game runs.
 */
export async function leaveOpenGroup(open: Database, storage: Pick<Storage, 'setItem' | 'removeItem'> = localStorage): Promise<void> {
  const next = (await listGroups(open)).find(group => group.database !== open.name)
  await leaveGroup(open, storage)
  await open.delete()
  chooseGroup(next?.database ?? FIRST_GROUP, storage)
}
