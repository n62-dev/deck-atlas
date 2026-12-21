import { Dexie } from 'dexie'
import { Database, isGroupDatabase, NO_GROUP, OPEN_GROUP_KEY, openGroup } from './database'
import { leaveGroup, readGroup } from './group'
import { groupOfDatabase, MembersDatabase, membersDatabaseName } from './members-database'
import { forgetGroupPhone } from './own-phone'

/**
 * Several groups on one phone (et-28, docs/groups-design.md): a database per group, `deck-atlas-members-<group id>`. The list of groups is the list of those
 * databases that hold a list, read from the browser, so there is no second list to keep right. Which one is open is kept in `localStorage`; the app opens
 * it at its start (`db`), and switching starts the app anew.
 */

/** A group on this phone, for the list in Settings. */
export interface PhoneGroup {
  /** Its database's name. */
  database: string
  /** null until its data has arrived on a phone that joined. */
  name: string | null
  /** Your player's name in it; null if this phone isn't on its list. */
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
      if (group) groups.push({ database, name: group.name, alias: group.me?.name ?? null, open: other === open })
    } finally {
      if (other !== open) other.close()
    }
  }
  groups.sort((a, b) => (a.name === null) !== (b.name === null) ? (a.name === null ? 1 : -1) : (a.name ?? '').localeCompare(b.name ?? ''))
  keepListed(groups)
  return groups
}

/** Whether this phone holds this group (its database has a list): a device joining from "+" is told so rather than made a second copy. */
export const holdsGroup = (group: string): Promise<boolean> => inTurn(async () => {
  const name = membersDatabaseName(group)
  if (!(await Dexie.exists(name))) return false
  const other = new MembersDatabase(name)
  try {
    return (await other.list.count()) > 0
  } finally {
    other.close()
  }
})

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
    // As with the preferences: without storage no group opens.
  }
}

/**
 * At the app's start: whether the open group is gone (left in another window, or storage cleared), while the phone has others. Then the first
 * of those is chosen, the empty database goes unless it is `NO_GROUP`, and the app must start anew.
 */
export async function settleOpenGroup(open: Database, storage: Pick<Storage, 'setItem'> = localStorage): Promise<boolean> {
  if (await open.getOwn()) return false
  const [first] = await listGroups(open)
  if (!first) return false
  chooseGroup(first.database, storage)
  if (open.name !== NO_GROUP) await open.delete()
  return true
}

/**
 * Another window of the app opened another group, or left this one: this window starts anew with the group now open, as a switch does; a game can't be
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
 * At the app's start: databases of groups that hold no list, which a start that didn't finish leaves (E4-1). Never the open one, never one with a list.
 */
export const removeEmpty = (open: Database): Promise<void> => inTurn(() => removeEmptyNow(open))

async function removeEmptyNow(open: Database): Promise<void> {
  for (const name of (await Dexie.getDatabaseNames()).filter(isGroupDatabase)) {
    if (name === open.name) continue
    const other = new Database(name)
    let empty = false
    try {
      empty = (await other.list.count()) === 0
    } catch {
      // One that can't be read stays.
    } finally {
      other.close()
    }
    if (empty) await Dexie.delete(name)
  }
}

/**
 * Leaves the open group: its database goes, with its running game, last table and this phone's keys in it. Another group opens at the app's next start, or none.
 * Settings offers it only while no game runs.
 */
export async function leaveOpenGroup(open: Database, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage): Promise<void> {
  const others = (await listGroups(open)).filter(group => group.database !== open.name)
  // The keys go first: a crash after it leaves a database without keys, which shows the removed card and joins again; the other way round leaves keys that make the next join fail (re-review N6).
  const group = groupOfDatabase(open.name)
  if (group !== null) await forgetGroupPhone(group)
  await leaveGroup(open, storage)
  await open.delete()
  keepListed(others)
  chooseGroup(others[0]?.database ?? NO_GROUP, storage)
}

/**
 * Whether this phone holds a group of the old format (the shared key): `deck-atlas` or `deck-atlas-<16 hex>` with an `own` row. The new version never opens or
 * changes it; it only says the group has moved (docs/members-design.md section 7). The old databases are deleted in a later version.
 */
export async function hasOldGroup(): Promise<boolean> {
  try {
    for (const name of (await Dexie.getDatabaseNames()).filter(name => /^deck-atlas(-[0-9a-f]{16})?$/.test(name))) {
      const old = new Dexie(name)
      try {
        // No schema given: opens what is there, and creates nothing.
        await old.open()
        if (old.tables.some(table => table.name === 'own') && (await old.table('own').count()) > 0) return true
      } finally {
        old.close()
      }
    }
  } catch {
    // Not readable: no notice.
  }
  return false
}
