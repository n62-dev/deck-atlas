import { Dexie, type EntityTable } from 'dexie'
import { SCHEMA, type Change } from '../core/changes'
import type { DeckRecord, GameRecord, PlayerRecord } from '../core/records'
import { newDevice } from '../core/signing'
import { workOutAll } from './work-out'

/** What belongs to this installation alone. It is never shared or backed up. */
interface Own {
  id: 'own'
  device: string
  privateKey: CryptoKey
  /** The data format the records were worked out with. */
  schema: number
}

/** All of the group's data on this phone. `changes` is the truth; the records are worked out from it. */
export class Database extends Dexie {
  players!: EntityTable<PlayerRecord, 'id'>
  decks!: EntityTable<DeckRecord, 'id'>
  games!: EntityTable<GameRecord, 'id'>
  changes!: EntityTable<Change, 'id'>
  own!: EntityTable<Own, 'id'>

  constructor(name: string, readonly group: string, readonly schema: number) {
    super(name)
    this.version(1).stores({
      players: 'id',
      decks: 'id',
      games: 'id',
      changes: 'id, record, time, [device+seq]',
      own: 'id',
    })
  }
}

/** Changes are signed for `group`. Name and schema are only given by tests, which need several phones and versions. */
export async function openDatabase(group: string, name = 'commander-group', schema = SCHEMA): Promise<Database> {
  const db = new Database(name, group, schema)
  const fresh = (await db.own.get('own')) ? null : await newDevice()
  await db.transaction('rw', db.tables, async () => {
    const own = await db.own.get('own')
    if (!own && fresh) await db.own.add({ id: 'own', ...fresh, schema })
    // After an update, this version may be able to show changes that the last one only kept.
    if (own && own.schema !== schema) {
      await workOutAll(db)
      await db.own.update('own', { schema })
    }
  })
  return db
}
