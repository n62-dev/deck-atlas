import { lastGame, type LastGame } from '../core/last-game'
import type { Database } from './database'
import { readGroup } from './group'

/** The latest game for the home screen; null while this phone is in no group, was removed from it (its data is hidden), or has no games. */
export async function readLastGame(db: Database): Promise<LastGame | null> {
  if (!(await db.getOwn()) || (await readGroup(db))?.removed) return null
  return lastGame(await db.games.toArray(), await db.players.toArray(), await db.decks.toArray())
}
