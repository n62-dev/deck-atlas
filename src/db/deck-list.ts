import { listDecks, type ListedDeck } from '../core/deck-list'
import type { Database } from './database'

/** Atlas's list: every deck with its owner and record. */
export async function readDeckList(db: Database): Promise<ListedDeck[]> {
  const players = await db.players.toArray()
  const decks = await db.decks.toArray()
  const games = await db.games.toArray()
  return listDecks(players, decks, games)
}
