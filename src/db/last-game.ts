import { lastGame, type LastGame } from '../core/last-game'
import type { Database } from './database'

/** The latest game for the home screen; null while this phone is in no group or has no games. */
export async function readLastGame(db: Database): Promise<LastGame | null> {
  if (!(await db.getOwn())) return null
  return lastGame(await db.games.toArray(), await db.players.toArray(), await db.decks.toArray())
}
