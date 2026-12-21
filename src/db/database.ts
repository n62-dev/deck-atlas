import { Dexie, liveQuery } from 'dexie'
import type { Kind, Records } from '../core/fields'
import type { PlayerRecord } from '../core/records'
import type { MemberList } from '../crypto/list'
import { groupOfDatabase, MembersDatabase } from './members-database'
import { loadGroupPhone, type Phone } from './own-phone'

/**
 * The open group's data on this phone: the members database (`members-database.ts`) with the records the replay worked out, read like the old tables were, so
 * that every reader (`readGroup`, `readDeckList` …) stays as it was. Writing is `create` and `edit`, which sign (docs/members-design.md section 3).
 * `phones` of a player isn't stored any more: the member list says who uses the app, so it is made up from the list here, one entry for each device.
 */

/** What belongs to this phone alone, read from the list: whose phone it is. */
export interface Own {
  /** The player this phone is listed for; null if it is not on the list (removed, or the group is not here yet). */
  me: string | null
}

/** The records of one kind, as the replay worked them out. */
class View<K extends Kind> {
  constructor(private readonly db: Database, private readonly kind: K) {}

  async toArray(): Promise<Records[K][]> {
    const rows = await this.db.records.where('kind').equals(this.kind).toArray()
    if (this.kind !== 'players') return rows.map(({ kind: _, ...record }) => record as unknown as Records[K])
    const list = (await this.db.list.get('current'))?.list
    return rows.map(({ kind: _, ...record }) => ({ ...record, phones: phonesOf(list, record.id) }) as unknown as Records[K])
  }

  async get(id: string): Promise<Records[K] | undefined> {
    const row = await this.db.records.get(id)
    if (!row || row.kind !== this.kind) return undefined
    return (await this.toArray()).find(record => record.id === id)
  }

  async count(): Promise<number> {
    return this.db.records.where('kind').equals(this.kind).count()
  }
}

/** One entry for each device of the player on the list (a server is nobody's). */
function phonesOf(list: MemberList | undefined, player: string): PlayerRecord['phones'] {
  return Object.fromEntries((list?.phones ?? []).filter(phone => phone.player === player && phone.kind === 'device').map(phone => [phone.id, true]))
}

export class Database extends MembersDatabase {
  readonly players = new View<'players'>(this, 'players')
  readonly decks = new View<'decks'>(this, 'decks')
  readonly games = new View<'games'>(this, 'games')
  readonly group = new View<'group'>(this, 'group')
  /** Told the ids of the edits this phone just made: the connection passes them on (`src/nearby.svelte.ts`). */
  readonly saved = new Set<(ids: string[]) => void>()

  /** This phone's keys in this group, loaded from the keys' database unless given (tests): null if it has none here, as in no group. */
  constructor(name: string, readonly phone: Promise<Phone | null> = loadGroupPhone(groupOfDatabase(name))) {
    super(name)
  }

  /**
   * This phone, for the queries a screen follows (`live`). Plain `await this.phone` would end Dexie's following of the reads after it, so the screen would never be
   * told of a change.
   */
  thisPhone(): Promise<Phone | null> {
    return Dexie.waitFor(this.phone)
  }

  /** This phone's player; undefined while the phone is in no group. null `me` if it is not on the list, or has no keys here. */
  async getOwn(): Promise<Own | undefined> {
    const list = (await this.list.get('current'))?.list
    if (!list) return undefined
    const id = (await this.thisPhone())?.id
    return { me: list.phones.find(phone => phone.id === id)?.player ?? null }
  }
}

/** Not a group: the open group before there is one, so that every screen has a database to ask. It never holds a list. */
export const NO_GROUP = 'deck-atlas-members'

/** The prefix of the keys that the running game and the last table are kept under; another group's has its database's name in it (`src/db/running-game.ts`). */
export const FIRST_GROUP = 'deck-atlas'

/** Which group is open, by its database's name; kept on this phone next to the preferences. Missing: none. */
export const OPEN_GROUP_KEY = 'deck-atlas-open-group'

/** A group's database: `deck-atlas-members-<group id>`. The old format's `deck-atlas` and `deck-atlas-<16 hex>` don't match, nor do Trystero's or the keys'. */
export const isGroupDatabase = (name: string): boolean => /^deck-atlas-members-[A-Za-z0-9_-]{1,100}$/.test(name)

/** The group chosen to open: read at the start, and again when another window may have chosen another (`followOtherWindows`). */
export function openGroup(): string {
  try {
    const name = localStorage.getItem(OPEN_GROUP_KEY)
    return name !== null && isGroupDatabase(name) ? name : NO_GROUP
  } catch {
    // No storage (private or restricted browser contexts, and the tests): no group.
    return NO_GROUP
  }
}

/**
 * The open group's database, chosen once at the start; switching groups starts the app anew (`src/db/groups.ts`). Functions take the database
 * as a parameter, because tests need several phones.
 */
export const db = new Database(openGroup())

/** This phone in the open group, for what the app does for it; throws if it has no keys there (it can't be in a group then, so no screen gets this far). */
export async function openPhone(): Promise<Phone> {
  const phone = await db.phone
  if (!phone) throw new Error('This phone has no keys in this group')
  return phone
}

/** A store for screens: the answer to this query, again after every change of what it read. undefined until the first one. */
export function live<T>(query: () => Promise<T>): { subscribe: (run: (value: T | undefined) => void) => { unsubscribe: () => void } } {
  return liveQuery(query)
}
