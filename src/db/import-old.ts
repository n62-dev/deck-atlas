import { readOldBackup } from '../core/old-backup'
import { replacedBy } from '../core/merge'
import type { Database } from './database'
import { signAll, type Draft } from './edit'
import { ONE_DAY } from './receive'
import { save, usableChanges, type Saved } from './work-out'

export interface ImportedOld extends Saved {
  /** For people: what couldn't be read, and what the old page said was missing. */
  skipped: string[]
  incomplete: string[]
}

/**
 * Puts the players and decks of an old Deck Atlas backup into the database. Games follow once their stored form is
 * settled. A value is only added if there is none from this or a newer backup yet, so importing twice changes nothing.
 */
export async function importOldBackup(db: Database, json: string): Promise<ImportedOld> {
  const { exported, players, decks, skipped, incomplete } = readOldBackup(json)
  // Other phones wouldn't accept these changes.
  if (exported > Date.now() + ONE_DAY) throw new Error('This backup is from the future. Check the date on this phone.')

  const saved = await db.transaction('rw', db.tables, async () => {
    const known = await usableChanges(db, [...players, ...decks].map(record => record.id))
    const drafts = [...players, ...decks].flatMap(({ id, ...values }) => {
      const before = known.get(id)!
      return Object.entries(values)
        .filter(([field]) => !before.some(change => change.field === field && change.imported && change.time >= exported))
        .map(([field, value]): Draft => ({ record: id, field, value, replaces: replacedBy(before, field, true) }))
    })
    return save(db, await signAll(db, drafts, exported, true))
  })
  return { ...saved, skipped, incomplete }
}
