import { Dexie, liveQuery, type EntityTable } from 'dexie'
import type { Kind } from '../core/fields'
import type { Stored } from '../core/merge'

/** What belongs to this phone alone. It is never shared or backed up. */
export interface Own {
  id: 'own'
  /** The group key as it is shown. */
  key: string
  /** The player whose phone this is; null until "Who are you?" is answered. */
  me: string | null
  /** This phone's entry in `phones` of that player, so that "That's not me" takes back only this phone's answer. */
  answer: string | null
}

/** All of the group's data on this phone. See docs/data-and-sync.md. */
export class Database extends Dexie {
  players!: EntityTable<Stored<'players'>, 'id'>
  decks!: EntityTable<Stored<'decks'>, 'id'>
  games!: EntityTable<Stored<'games'>, 'id'>
  /** Only the record `group/this`, with the group's name. */
  group!: EntityTable<Stored<'group'>, 'id'>
  own!: EntityTable<Own, 'id'>

  constructor(name: string) {
    super(name)
    this.version(1).stores({ players: 'id', decks: 'id', games: 'id', own: 'id' })
    // The group's name (2026-12-17). Only adds the table.
    this.version(2).stores({ group: 'id' })
    // Deleting a deck for good (2026-12-17): every deck gets `goneAt`, as one from another phone does (`readStored`). No edit, as that
    // field was never edited, so its fingerprint stays the same.
    this.version(3).upgrade(tx => tx.table('decks').toCollection().modify(deck => { deck.goneAt ??= null }))
  }

  /** This phone's group and owner; undefined while it is in no group. */
  getOwn(): Promise<Own | undefined> {
    return this.own.get('own')
  }

  records(kind: Kind): EntityTable<Stored, 'id'> {
    return this.table(kind)
  }
}

/** The first group's database, as it always was; another group's is `deck-atlas-<group id>` (et-28, docs/groups-design.md). */
export const FIRST_GROUP = 'deck-atlas'

/** Which group is open, by its database's name; kept on this phone next to the preferences. Missing: the first group. */
export const OPEN_GROUP_KEY = 'deck-atlas-open-group'

/** Whether a database is one of this app's groups: Trystero's `trystero_identity_v1` and the tests' phones aren't. */
export const isGroupDatabase = (name: string): boolean => /^deck-atlas(-[0-9a-f]{16})?$/.test(name)

/** The group chosen to open: read at the start, and again when another window may have chosen another (`followOtherWindows`). */
export function openGroup(): string {
  try {
    const name = localStorage.getItem(OPEN_GROUP_KEY)
    return name !== null && isGroupDatabase(name) ? name : FIRST_GROUP
  } catch {
    // No storage (private or restricted browser contexts, and the tests): the first group.
    return FIRST_GROUP
  }
}

/**
 * The open group's database, chosen once at the start; switching groups starts the app anew (`src/db/groups.ts`). Functions take the database
 * as a parameter, because tests need several phones.
 */
export const db = new Database(openGroup())

/** A store for screens: the answer to this query, again after every change of what it read. undefined until the first one. */
export function live<T>(query: () => Promise<T>): { subscribe: (run: (value: T | undefined) => void) => { unsubscribe: () => void } } {
  return liveQuery(query)
}
