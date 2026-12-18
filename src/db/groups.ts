import { Dexie } from 'dexie'
import { Database, FIRST_GROUP, isGroupDatabase, OPEN_GROUP_KEY, openGroup } from './database'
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

/**
 * Reading the groups' databases and removing empty ones, one after the other in this window: a database read while it is removed would be
 * made anew, empty.
 */
let queue: Promise<unknown> = Promise.resolve()
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const turn = queue.then(work)
  queue = turn.catch(() => {})
  return turn
}

/** Every group on this phone, by name; one without a name yet (joined, its data not here yet) at the end. */
export const listGroups = (open: Database): Promise<PhoneGroup[]> => inTurn(() => readGroups(open))

async function readGroups(open: Database): Promise<PhoneGroup[]> {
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
  groups.sort((a, b) => (a.name === null) !== (b.name === null) ? (a.name === null ? 1 : -1) : (a.name ?? '').localeCompare(b.name ?? ''))
  keepListed(groups)
  return groups
}

/** The list as last read in this window, kept for the app's next start (switching starts it anew), only to show until it is read again. */
const LISTED = 'deck-atlas-listed-groups'

function keepListed(groups: PhoneGroup[]): void {
  try {
    sessionStorage.setItem(LISTED, JSON.stringify(groups))
  } catch {
    // Without it the list is empty for a moment after a new start.
  }
}

/**
 * The groups as last listed in this window, the open one as it is now, so their rows don't vanish for a moment after a switch, a start or
 * a join (E4-6); nothing if that list doesn't know the open group.
 */
export function lastListed(open: Database): PhoneGroup[] {
  try {
    const groups = (JSON.parse(sessionStorage.getItem(LISTED) ?? '[]') as PhoneGroup[]).map(group => ({ ...group, open: group.database === open.name }))
    return groups.some(group => group.open) ? groups : []
  } catch {
    return []
  }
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
  // A new start with it open follows: the list as it is now, for that start (`lastListed`).
  if (into !== open) await listGroups(open).catch(() => {})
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
 * Another window of the app opened another group, or left this one: a join link from the phone's camera opens a new tab, and the old one
 * would go on sharing the old group unseen (E4-3). Then this window starts anew with the group now open, as a switch does; a game can't be
 * running, as groups switch only between games, and a running game is kept anyway.
 */
export function followOtherWindows(open: Database, startAnew = () => location.reload()): void {
  addEventListener('storage', () => {
    if (openGroup() !== open.name) startAnew()
  })
  // Left there: its database is being deleted.
  open.on('versionchange', event => {
    if (event.newVersion === null) startAnew()
  })
}

/**
 * At the app's start: databases of groups that hold nothing at all, not even an `own` row, go. A start that didn't finish leaves one (the app
 * started anew while a second tap's group was being written, E4-1), and so does a window that still had a left group open. Never the first
 * group's `deck-atlas`, never the open one, never one with anything in it; none of them is listed (`listGroups`).
 */
export const removeEmpty = (open: Database): Promise<void> => inTurn(() => removeEmptyNow(open))

async function removeEmptyNow(open: Database): Promise<void> {
  for (const name of (await Dexie.getDatabaseNames()).filter(isGroupDatabase)) {
    if (name === FIRST_GROUP || name === open.name) continue
    const other = new Database(name)
    let empty = false
    try {
      empty = (await Promise.all(other.tables.map(table => table.count()))).every(count => count === 0)
    } catch {
      // One that can't be read stays.
    } finally {
      other.close()
    }
    if (empty) await Dexie.delete(name)
  }
}

/**
 * Leaves the open group: its database goes, with its running game and last table. Another group opens at the app's next start, or none.
 * Settings offers it only while no game runs.
 */
export async function leaveOpenGroup(open: Database, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage): Promise<void> {
  const others = (await listGroups(open)).filter(group => group.database !== open.name)
  await leaveGroup(open, storage)
  await open.delete()
  keepListed(others)
  chooseGroup(others[0]?.database ?? FIRST_GROUP, storage)
}
