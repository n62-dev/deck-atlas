import { playerPage, type PlayerPage } from '../core/player-page'
import { gamesOf, type Games } from '../core/standings'
import type { Database } from './database'

/** Chronicle's games, as seen by whoever this phone belongs to. */
export async function readGames(db: Database): Promise<Games> {
  const own = await db.getOwn()
  const players = await db.players.toArray()
  const decks = await db.decks.toArray()
  const games = await db.games.toArray()
  return gamesOf(own?.me ?? null, players, decks, games)
}

/** A player's page; null if this phone doesn't have the player. */
export async function readPlayerPage(db: Database, id: string): Promise<PlayerPage | null> {
  const players = await db.players.toArray()
  const decks = await db.decks.toArray()
  const games = await db.games.toArray()
  return playerPage(id, players, decks, games)
}
